require("dotenv").config();
const crypto = require("node:crypto");
const { getPool } = require("./db");
const authService = require("./src/auth/auth.service");

const BASE_URL = "http://127.0.0.1:8080/api";

function sortAndEncodeParams(obj) {
    const sorted = {};
    Object.keys(obj)
        .filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== "")
        .sort()
        .forEach((k) => {
            sorted[k] = encodeURIComponent(String(obj[k])).replace(/%20/g, "+");
        });
    return sorted;
}

function signVnpay(params, secret) {
    const sorted = sortAndEncodeParams(params);
    const signData = Object.keys(sorted)
        .map((k) => `${k}=${sorted[k]}`)
        .join("&");
    return crypto.createHmac("sha512", secret).update(Buffer.from(signData, "utf-8")).digest("hex");
}

async function req(path, options = {}) {
    const res = await fetch(`${BASE_URL}${path}`, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {}),
        },
    });
    let body = null;
    try {
        body = await res.json();
    } catch {
        body = await res.text();
    }
    return { status: res.status, body };
}

async function createCustomerSession(label, ts) {
    const email = `cus_${label}_${ts}@test.com`;
    const password = "Test123456@2026";
    await authService.register({ fullName: `Customer ${label.toUpperCase()}`, email, password });
    const res = await authService.login({ email, password });
    return { email, user: res.user, cookie: `saptet_session=${res.sessionToken}`, csrfToken: res.csrfToken };
}

(async () => {
    const pool = getPool();
    const results = [];
    const ts = Date.now();

    console.log("=== BẮT ĐẦU KIỂM THỬ BẢO MẬT TASK #64 (NHÁNH MAIN) ===\n");

    // 1. Tạo 2 phiên đăng nhập Customer A và Customer B (Cookie + X-CSRF-Token)
    const cusA = await createCustomerSession("a", ts);
    const cusB = await createCustomerSession("b", ts);

    const authHeadersA = { Cookie: cusA.cookie, "X-CSRF-Token": cusA.csrfToken };
    const authHeadersB = { Cookie: cusB.cookie, "X-CSRF-Token": cusB.csrfToken };

    // 2. Lấy 1 sản phẩm còn hàng từ DB
    const [prods] = await pool.query("SELECT product_id, price FROM Products WHERE stock > 5 LIMIT 1");
    const prod = prods[0];

    // Customer A thêm sản phẩm vào giỏ hàng
    await req("/cart/items", {
        method: "POST",
        headers: authHeadersA,
        body: JSON.stringify({ productId: prod.product_id, quantity: 1 }),
    });

    // 3. Customer A tạo đơn hàng thật qua POST /api/orders
    const orderARes = await req("/orders", {
        method: "POST",
        headers: authHeadersA,
        body: JSON.stringify({
            recipient: { name: "Customer Test A", phone: "0912345678", email: cusA.email },
            shipping: { province: "TP. Hồ Chí Minh", district: "Quận 1", ward: "Bến Nghé", address: "123 Lê Lợi" },
            paymentMethod: "COD",
            items: [{ type: "product", id: prod.product_id, quantity: 1 }],
        }),
    });
    const orderAId = orderARes.body?.data?.orderId || orderARes.body?.orderId;

    // 4. Guest tạo đơn hàng VNPAY qua POST /api/orders (sinh token trong bảng GuestOrderTokens)
    const guestOrderRes = await req("/orders", {
        method: "POST",
        body: JSON.stringify({
            recipient: { name: "Guest Test User", phone: "0987654321", email: `guest_${ts}@test.com` },
            shipping: { province: "TP. Hồ Chí Minh", district: "Quận 1", ward: "Bến Thành", address: "456 Nguyễn Huệ" },
            paymentMethod: "VNPAY",
            items: [{ type: "product", id: prod.product_id, quantity: 1 }],
        }),
    });
    const guestOrderId = guestOrderRes.body?.data?.orderId || guestOrderRes.body?.orderId;
    const guestToken = guestOrderRes.body?.data?.guestLookupToken || guestOrderRes.body?.guestLookupToken;

    if (!orderAId || !guestOrderId || !guestToken) {
        console.log("DEBUG orderARes:", orderARes);
        console.log("DEBUG guestOrderRes:", guestOrderRes);
        process.exit(1);
    }

    // ==================== NHÓM 1: IDOR CUSTOMER & GUEST ====================

    // IDOR-01: Customer B đọc chi tiết đơn của Customer A
    const t1 = await req(`/orders/${orderAId}`, { headers: authHeadersB });
    results.push({
        TC: "IDOR-01: Customer B đọc đơn của Customer A",
        HTTP: t1.status,
        Pass: ([401, 403, 404].includes(t1.status) && !t1.body?.data) ? "PASS" : "FAIL (LỖ HỔNG!)",
        Detail: JSON.stringify(t1.body).slice(0, 62),
    });

    // IDOR-02: Guest đọc đơn Guest không kèm X-Order-Token
    const t2 = await req(`/orders/${guestOrderId}`);
    results.push({
        TC: "IDOR-02: Guest đọc đơn không kèm X-Order-Token",
        HTTP: t2.status,
        Pass: [401, 403, 404].includes(t2.status) ? "PASS" : "FAIL (LỖ HỔNG!)",
        Detail: JSON.stringify(t2.body).slice(0, 62),
    });

    // IDOR-03: Guest đọc đơn Guest với token sai
    const t3 = await req(`/orders/${guestOrderId}`, {
        headers: { "X-Order-Token": "invalid_fake_token_123456" },
    });
    results.push({
        TC: "IDOR-03: Guest đọc đơn với token sai",
        HTTP: t3.status,
        Pass: [401, 403, 404].includes(t3.status) ? "PASS" : "FAIL (LỖ HỔNG!)",
        Detail: JSON.stringify(t3.body).slice(0, 62),
    });

    // IDOR-04: Guest đọc đơn đúng X-Order-Token (khớp GuestOrderTokens)
    const t4 = await req(`/orders/${guestOrderId}`, {
        headers: { "X-Order-Token": guestToken },
    });
    results.push({
        TC: "IDOR-04: Guest đọc đơn đúng X-Order-Token",
        HTTP: t4.status,
        Pass: t4.status === 200 ? "PASS" : "FAIL",
        Detail: `orderId=${t4.body?.data?.orderId || guestOrderId}`,
    });

    // IDOR-05: Đọc /api/cart khi chưa đăng nhập
    const t5 = await req("/cart");
    results.push({
        TC: "IDOR-05: Đọc /api/cart khi chưa đăng nhập",
        HTTP: t5.status,
        Pass: t5.status === 401 ? "PASS" : "FAIL (LỖ HỔNG!)",
        Detail: JSON.stringify(t5.body).slice(0, 62),
    });

    // IDOR-06: Customer B sửa cart_item_id của Customer A
    const userAId = cusA.user?.id || cusA.user?.user_id;
    const [cartAItems] = await pool.query(
        "SELECT ci.cart_item_id FROM Cart_Items ci JOIN Carts c ON c.cart_id = ci.cart_id WHERE c.user_id = ? LIMIT 1",
        [userAId]
    );
    const cartItemAId = cartAItems[0]?.cart_item_id || 999999;
    const t6 = await req(`/cart/items/${cartItemAId}`, {
        method: "PATCH",
        headers: authHeadersB,
        body: JSON.stringify({ quantity: 99 }),
    });
    results.push({
        TC: "IDOR-06: Customer B sửa cart_item_id của Customer A",
        HTTP: t6.status,
        Pass: [403, 404].includes(t6.status) ? "PASS" : "FAIL (LỖ HỔNG!)",
        Detail: JSON.stringify(t6.body).slice(0, 62),
    });

    // ==================== NHÓM 2: BẢO MẬT CALLBACK VNPAY ====================

    const vnpCreate = await req("/payments/vnpay-create", {
        method: "POST",
        headers: { "X-Order-Token": guestToken },
        body: JSON.stringify({ orderId: guestOrderId }),
    });
    const rawPayUrl =
        vnpCreate.body?.data?.paymentUrl ||
        vnpCreate.body?.paymentUrl ||
        vnpCreate.body?.url;

    if (!rawPayUrl) {
        console.log("DEBUG vnpCreate:", vnpCreate);
        console.table(results);
        process.exit(1);
    }

    const payUrl = new URL(rawPayUrl);
    const txnRef = payUrl.searchParams.get("vnp_TxnRef");
    const validAmount = payUrl.searchParams.get("vnp_Amount");
    const secret = (process.env.VNP_HASH_SECRET || "").trim();

    // VNPAY-01: Callback sai chữ ký vnp_SecureHash
    const fakeSigParams = {
        vnp_TmnCode: process.env.VNP_TMN_CODE,
        vnp_Amount: validAmount,
        vnp_BankCode: "NCB",
        vnp_OrderInfo: `Thanh toan don ${guestOrderId}`,
        vnp_TransactionNo: "99999999",
        vnp_ResponseCode: "00",
        vnp_TxnRef: txnRef,
        vnp_SecureHash: "0000000000000000000000000000000000000000000000000000000000000000",
    };
    const t7 = await req(`/payments/vnpay-ipn?${new URLSearchParams(fakeSigParams).toString()}`);
    results.push({
        TC: "VNPAY-01: Callback sai chữ ký vnp_SecureHash",
        HTTP: t7.status,
        Pass: t7.body?.RspCode === "97" ? "PASS" : "FAIL (LỖ HỔNG!)",
        Detail: JSON.stringify(t7.body),
    });

    // VNPAY-02: Callback đúng chữ ký nhưng sai lệch số tiền vnp_Amount
    const tamperedAmountParams = {
        vnp_TmnCode: process.env.VNP_TMN_CODE,
        vnp_Amount: "100000",
        vnp_BankCode: "NCB",
        vnp_OrderInfo: `Thanh toan don ${guestOrderId}`,
        vnp_TransactionNo: "88888888",
        vnp_ResponseCode: "00",
        vnp_TxnRef: txnRef,
    };
    tamperedAmountParams.vnp_SecureHash = signVnpay(tamperedAmountParams, secret);
    const t8 = await req(`/payments/vnpay-ipn?${new URLSearchParams(tamperedAmountParams).toString()}`);
    results.push({
        TC: "VNPAY-02: Callback sai lệch số tiền vnp_Amount",
        HTTP: t8.status,
        Pass: t8.body?.RspCode === "04" ? "PASS" : "FAIL (LỖ HỔNG!)",
        Detail: JSON.stringify(t8.body),
    });

    // VNPAY-03: Callback hợp lệ lần 1 (xác nhận đơn)
    const validParams = {
        vnp_TmnCode: process.env.VNP_TMN_CODE,
        vnp_Amount: validAmount,
        vnp_BankCode: "NCB",
        vnp_OrderInfo: `Thanh toan don ${guestOrderId}`,
        vnp_TransactionNo: "77777777",
        vnp_ResponseCode: "00",
        vnp_TxnRef: txnRef,
    };
    validParams.vnp_SecureHash = signVnpay(validParams, secret);
    const validQuery = new URLSearchParams(validParams).toString();

    const t9 = await req(`/payments/vnpay-ipn?${validQuery}`);
    results.push({
        TC: "VNPAY-03: Callback hợp lệ lần 1 (xác nhận đơn)",
        HTTP: t9.status,
        Pass: t9.body?.RspCode === "00" ? "PASS" : "FAIL",
        Detail: JSON.stringify(t9.body),
    });

    // VNPAY-04: Bắn lặp lại callback lần 2 (Idempotent)
    const t10 = await req(`/payments/vnpay-ipn?${validQuery}`);
    results.push({
        TC: "VNPAY-04: Bắn lặp lại callback lần 2 (Idempotent)",
        HTTP: t10.status,
        Pass: t10.body?.RspCode === "02" ? "PASS" : "FAIL (LỖ HỔNG!)",
        Detail: JSON.stringify(t10.body),
    });

    console.table(results);
    process.exit(0);
})();