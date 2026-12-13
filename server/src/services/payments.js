// server/src/services/payments.js
const crypto = require("node:crypto");
const { getPool } = require("../../db");
const { OrderError, transitionOrderStatus } = require("./order-status");

function getVnpConfig() {
    const tmnCode = (process.env.VNP_TMN_CODE || "").trim();
    const secretKey = (process.env.VNP_HASH_SECRET || "").trim();
    const vnpUrl = (process.env.VNP_URL || "https://sandbox.vnpayment.vn/paymentv2/vpcpay.html").trim();
    const returnUrl = (process.env.VNP_RETURN_URL || "http://127.0.0.1:8080/api/payments/vnpay-return").trim();

    if (!tmnCode || !secretKey) {
        throw new OrderError(500, "VNPAY_NOT_CONFIGURED", "Chưa cấu hình VNP_TMN_CODE hoặc VNP_HASH_SECRET trên server.");
    }
    return { tmnCode, secretKey, vnpUrl, returnUrl };
}

function sortAndEncodeParams(obj) {
    const sorted = {};
    const keys = Object.keys(obj)
        .filter((k) => obj[k] !== undefined && obj[k] !== null && obj[k] !== "")
        .sort();

    for (const key of keys) {
        sorted[key] = encodeURIComponent(String(obj[key])).replace(/%20/g, "+");
    }
    return sorted;
}

function buildQueryString(sortedEncodedObj) {
    return Object.keys(sortedEncodedObj)
        .map((k) => `${k}=${sortedEncodedObj[k]}`)
        .join("&");
}

function signHmacSha512(secretKey, signData) {
    return crypto.createHmac("sha512", secretKey).update(Buffer.from(signData, "utf-8")).digest("hex");
}

function formatVnpDate(date = new Date()) {
    const vnTime = new Date(date.getTime() + 7 * 60 * 60 * 1000);
    const pad = (n) => String(n).padStart(2, "0");
    return (
        vnTime.getUTCFullYear() +
        pad(vnTime.getUTCMonth() + 1) +
        pad(vnTime.getUTCDate()) +
        pad(vnTime.getUTCHours()) +
        pad(vnTime.getUTCMinutes()) +
        pad(vnTime.getUTCSeconds())
    );
}

/**
 * Tạo URL thanh toán từ đơn hàng thật trong MySQL
 */
async function createVnpayPaymentUrl({ orderId, clientIp = "127.0.0.1", guestToken = "", user = null }) {
    const { tmnCode, secretKey, vnpUrl, returnUrl } = getVnpConfig();
    const pool = getPool();

    const [rows] = await pool.query(
        `SELECT o.order_id, o.user_id, o.total_amount, o.status AS order_status,
                p.payment_id, p.method, p.amount, p.status AS payment_status
           FROM Orders o
           JOIN Payments p ON p.order_id = o.order_id
          WHERE o.order_id = ?
          LIMIT 1`,
        [orderId]
    );

    if (!rows.length) {
        throw new OrderError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    }

    const row = rows[0];
    const isAdmin = user && (user.role === "Admin" || user.role === "Quản trị viên");
    const isOwner = user && user.user_id && Number(row.user_id) === Number(user.user_id);

    if (!isAdmin && !isOwner) {
        if (!guestToken) {
            throw new OrderError(401, "TOKEN_REQUIRED", "Cần mã tra cứu đơn hàng để khởi tạo thanh toán.");
        }
        const tokenHash = crypto.createHash("sha256").update(String(guestToken)).digest("hex");
        const [tokens] = await pool.query(
            "SELECT token_id FROM GuestOrderTokens WHERE order_id = ? AND token_hash = ? AND expires_at > NOW()",
            [orderId, tokenHash]
        );
        if (!tokens.length) {
            throw new OrderError(403, "INVALID_GUEST_TOKEN", "Mã tra cứu đơn hàng không hợp lệ.");
        }
    }

    if (row.method !== "VNPAY") {
        throw new OrderError(400, "INVALID_PAYMENT_METHOD", "Đơn hàng này không chọn phương thức thanh toán VNPay.");
    }
    if (row.payment_status === "Đã thanh toán") {
        throw new OrderError(409, "ALREADY_PAID", "Đơn hàng này đã được thanh toán trước đó.");
    }
    if (row.order_status === "Đã hủy") {
        throw new OrderError(409, "ORDER_CANCELLED", "Đơn hàng đã bị hủy, không thể thanh toán.");
    }

    const amountVnd = Math.round(Number(row.total_amount));
    if (!Number.isFinite(amountVnd) || amountVnd <= 0) {
        throw new OrderError(400, "INVALID_AMOUNT", "Số tiền đơn hàng không hợp lệ.");
    }

    const txnRef = `${orderId}_${Date.now()}`;
    const createDate = formatVnpDate(new Date());
    const ip = String(clientIp || "127.0.0.1").replace("::ffff:", "") || "127.0.0.1";

    const rawParams = {
        vnp_Version: "2.1.0",
        vnp_Command: "pay",
        vnp_TmnCode: tmnCode,
        vnp_Locale: "vn",
        vnp_CurrCode: "VND",
        vnp_TxnRef: txnRef,
        vnp_OrderInfo: `Thanh toan don hang ST-${String(orderId).padStart(6, "0")}`,
        vnp_OrderType: "other",
        vnp_Amount: amountVnd * 100,
        vnp_ReturnUrl: returnUrl,
        vnp_IpAddr: ip,
        vnp_CreateDate: createDate
    };

    const sortedEncoded = sortAndEncodeParams(rawParams);
    const signData = buildQueryString(sortedEncoded);
    const vnp_SecureHash = signHmacSha512(secretKey, signData);

    const useMock = String(process.env.VNP_MOCK_MODE || "").toLowerCase() === "true";
    const gatewayBase = useMock ? "http://127.0.0.1:8080/api/payments/vnpay-mock" : vnpUrl;
    const paymentUrl = `${gatewayBase}?${signData}&vnp_SecureHash=${vnp_SecureHash}`;

    return {
        orderId: Number(orderId),
        orderCode: `ST-${String(orderId).padStart(6, "0")}`,
        txnRef,
        amount: amountVnd,
        paymentUrl
    };
}

/**
 * Xác minh chữ ký HMAC-SHA512, đối chiếu số tiền và cập nhật trạng thái đúng 1 lần
 */
async function verifyAndProcessVnpayCallback(queryParams) {
    const { secretKey } = getVnpConfig();
    const input = { ...queryParams };
    const receivedHash = String(input.vnp_SecureHash || "");
    delete input.vnp_SecureHash;
    delete input.vnp_SecureHashType;

    const sortedEncoded = sortAndEncodeParams(input);
    const signData = buildQueryString(sortedEncoded);
    const expectedHash = signHmacSha512(secretKey, signData);

    if (!receivedHash || receivedHash.toLowerCase() !== expectedHash.toLowerCase()) {
        return {
            validSignature: false,
            rspCode: "97",
            message: "Chữ ký giao dịch không hợp lệ (Invalid Signature)."
        };
    }

    const txnRef = String(input.vnp_TxnRef || "");
    const orderId = Number(txnRef.split("_")[0]);
    if (!Number.isInteger(orderId) || orderId < 1) {
        return {
            validSignature: true,
            rspCode: "01",
            message: "Không xác định được mã đơn hàng từ vnp_TxnRef."
        };
    }

    const vnpAmount = Number(input.vnp_Amount || 0) / 100;
    const responseCode = String(input.vnp_ResponseCode || "");
    const transactionStatus = String(input.vnp_TransactionStatus || responseCode);
    const transactionNo = String(input.vnp_TransactionNo || "");

    const conn = await getPool().getConnection();
    let shouldCancelOrder = false;

    try {
        await conn.beginTransaction();

        const [rows] = await conn.query(
            `SELECT o.order_id, o.total_amount, o.status AS order_status,
                    p.payment_id, p.amount, p.status AS payment_status
               FROM Orders o
               JOIN Payments p ON p.order_id = o.order_id
              WHERE o.order_id = ?
              FOR UPDATE`,
            [orderId]
        );

        if (!rows.length) {
            await conn.rollback();
            return { validSignature: true, rspCode: "01", message: "Không tìm thấy đơn hàng." };
        }

        const row = rows[0];
        const expectedAmount = Math.round(Number(row.total_amount));

        if (Math.round(vnpAmount) !== expectedAmount) {
            await conn.rollback();
            return {
                validSignature: true,
                orderId,
                rspCode: "04",
                message: `Sai lệch số tiền thanh toán (Callback: ${vnpAmount}, Đơn hàng: ${expectedAmount}).`
            };
        }

        if (row.payment_status === "Đã thanh toán" || row.payment_status === "Thất bại" || row.payment_status === "Đã hủy") {
            await conn.commit();
            return {
                validSignature: true,
                alreadyProcessed: true,
                orderId,
                orderCode: `ST-${String(orderId).padStart(6, "0")}`,
                success: row.payment_status === "Đã thanh toán",
                rspCode: "02",
                message: row.payment_status === "Đã thanh toán"
                    ? "Đơn hàng đã được xác nhận thanh toán trước đó."
                    : "Giao dịch đã được ghi nhận hủy/thất bại trước đó."
            };
        }

        const isSuccess = responseCode === "00" && transactionStatus === "00";

        if (isSuccess) {
            await conn.query(
                `UPDATE Payments
                    SET status = 'Đã thanh toán',
                        transaction_code = ?,
                        paid_at = NOW()
                  WHERE payment_id = ?`,
                [transactionNo || txnRef, row.payment_id]
            );
            await conn.query(
                "UPDATE Orders SET status = 'Đã xác nhận' WHERE order_id = ? AND status = 'Chờ xác nhận'",
                [orderId]
            );
        } else {
            await conn.query(
                `UPDATE Payments
                    SET status = 'Thất bại',
                        transaction_code = ?
                  WHERE payment_id = ?`,
                [transactionNo || txnRef, row.payment_id]
            );
            shouldCancelOrder = row.order_status === "Chờ xác nhận";
        }

        await conn.commit();
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }

    if (shouldCancelOrder) {
        await transitionOrderStatus(orderId, "Đã hủy", { role: "Admin" });
    }

    const isPaid = responseCode === "00" && transactionStatus === "00";
    return {
        validSignature: true,
        alreadyProcessed: false,
        orderId,
        orderCode: `ST-${String(orderId).padStart(6, "0")}`,
        success: isPaid,
        responseCode,
        rspCode: "00",
        message: isPaid
            ? `Thanh toán thành công cho đơn ST-${String(orderId).padStart(6, "0")}.`
            : `Thanh toán không thành công hoặc đã bị hủy (Mã lỗi: ${responseCode}).`
    };
}

module.exports = {
    createVnpayPaymentUrl,
    verifyAndProcessVnpayCallback
};