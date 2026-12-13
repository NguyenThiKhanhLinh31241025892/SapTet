// server/src/routes/payments.js
const express = require("express");
const crypto = require("node:crypto");
const router = express.Router();
const { createVnpayPaymentUrl, verifyAndProcessVnpayCallback } = require("../services/payments");

function optionalAuth(req, res, next) {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
        req.user = null;
        return next();
    }
    try {
        const parts = token.split(".");
        if (parts.length !== 3) return next();
        const [headerB64, payloadB64, signatureB64] = parts;
        const secret = process.env.JWT_SECRET || "sap_tet_secret_key";
        const expectedSig = crypto.createHmac("sha256", secret).update(`${headerB64}.${payloadB64}`).digest("base64url");
        if (signatureB64 !== expectedSig) return next();
        const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
        const uid = payload.user_id || payload.id || payload.sub;
        req.user = uid ? { ...payload, user_id: Number(uid) } : null;
    } catch {
        req.user = null;
    }
    return next();
}

// POST /api/payments/vnpay-create
router.post("/vnpay-create", optionalAuth, async (req, res) => {
    try {
        const orderId = Number(req.body?.orderId);
        if (!Number.isInteger(orderId) || orderId < 1) {
            return res.status(400).json({ success: false, message: "Mã đơn hàng không hợp lệ." });
        }
        const guestToken = String(req.headers["x-order-token"] || req.body?.guestToken || "").trim();
        const clientIp = req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "127.0.0.1";

        const data = await createVnpayPaymentUrl({
            orderId,
            clientIp,
            guestToken,
            user: req.user
        });
        return res.json({ success: true, data });
    } catch (err) {
        const status = err.status || err.statusCode || 500;
        if (status >= 500) console.error("VNPay create error:", err);
        return res.status(status).json({
            success: false,
            code: err.code || "VNPAY_CREATE_ERROR",
            message: status >= 500 ? "Không khởi tạo được giao dịch thanh toán." : err.message
        });
    }
});

// GET /api/payments/vnpay-return
router.get("/vnpay-return", async (req, res) => {
    try {
        const result = await verifyAndProcessVnpayCallback(req.query);
        const frontendBase = (process.env.FRONTEND_URL || "http://127.0.0.1:5500").replace(/\/+$/, "");
        const params = new URLSearchParams({
            vnpay: result.success ? "success" : "failed",
            orderId: String(result.orderId || ""),
            orderCode: String(result.orderCode || ""),
            message: result.message || ""
        });
        return res.redirect(`${frontendBase}/checkout.html?${params.toString()}`);
    } catch (err) {
        console.error("VNPay return error:", err);
        const frontendBase = (process.env.FRONTEND_URL || "http://127.0.0.1:5500").replace(/\/+$/, "");
        return res.redirect(`${frontendBase}/checkout.html?vnpay=failed&message=${encodeURIComponent("Lỗi xác minh kết quả thanh toán.")}`);
    }
});

// GET /api/payments/vnpay-ipn
router.get("/vnpay-ipn", async (req, res) => {
    try {
        const result = await verifyAndProcessVnpayCallback(req.query);
        return res.json({ RspCode: result.rspCode, Message: result.message });
    } catch (err) {
        console.error("VNPay IPN error:", err);
        return res.json({ RspCode: "99", Message: "Unknown error" });
    }
});

// GET /api/payments/vnpay-mock — Cổng thanh toán VNPay Sandbox + VietQR động
router.get("/vnpay-mock", (req, res) => {
    const secretKey = (process.env.VNP_HASH_SECRET || "").trim();
    const amountVnd = Math.round(Number(req.query.vnp_Amount || 0) / 100);
    const txnRef = String(req.query.vnp_TxnRef || "");
    const orderInfo = String(req.query.vnp_OrderInfo || "");
    const returnUrl = String(req.query.vnp_ReturnUrl || "http://127.0.0.1:8080/api/payments/vnpay-return");
    const orderCode = `ST-${String(txnRef.split("_")[0]).padStart(6, "0")}`;

    // Ảnh mã QR VietQR động tự điền đúng số tiền & nội dung mã đơn từ MySQL
    const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=210x210&data=${encodeURIComponent(successUrl)}`;
    function buildCallbackUrl(responseCode) {
        const cbParams = {
            vnp_Amount: String(amountVnd * 100),
            vnp_BankCode: "NCB",
            vnp_CardType: "QRCODE",
            vnp_OrderInfo: orderInfo,
            vnp_PayDate: new Date().toISOString().replace(/[-:TZ.]/g, "").slice(0, 14),
            vnp_ResponseCode: responseCode,
            vnp_TmnCode: String(req.query.vnp_TmnCode || "SAPTET01"),
            vnp_TransactionNo: responseCode === "00" ? String(Date.now()).slice(-8) : "0",
            vnp_TransactionStatus: responseCode,
            vnp_TxnRef: txnRef
        };
        const sortedKeys = Object.keys(cbParams).sort();
        const signData = sortedKeys
            .map((k) => `${k}=${encodeURIComponent(cbParams[k]).replace(/%20/g, "+")}`)
            .join("&");
        const secureHash = crypto.createHmac("sha512", secretKey).update(Buffer.from(signData, "utf-8")).digest("hex");
        return `${returnUrl}?${signData}&vnp_SecureHash=${secureHash}`;
    }

    const successUrl = buildCallbackUrl("00");
    const cancelUrl = buildCallbackUrl("24");

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return res.send(`<!doctype html>
<html lang="vi">
<head><meta charset="utf-8"><title>Cổng thanh toán VNPay Sandbox - Sắp Tết</title>
<style>
  body{font-family:Arial,sans-serif;background:#f4f6f9;display:flex;justify-content:center;align-items:center;min-height:100vh;margin:0;padding:16px}
  .box{background:#fff;padding:24px 28px;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.08);max-width:440px;width:100%}
  .badge{background:#005baa;color:#fff;padding:4px 10px;border-radius:6px;font-size:12px;font-weight:bold}
  h2{margin:12px 0 4px;color:#111;font-size:20px}
  .sub{color:#666;font-size:13px;margin:0 0 12px}
  .qr-wrap{text-align:center;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;margin-bottom:14px}
  .qr-wrap img{width:210px;max-width:100%;border-radius:8px;display:block;margin:0 auto}
  .row{display:flex;justify-content:space-between;padding:9px 0;border-bottom:1px solid #eee;font-size:14px}
  .amount{font-size:19px;font-weight:bold;color:#005baa}
  .btns{display:flex;gap:10px;margin-top:18px}
  a{flex:1;text-align:center;padding:12px;border-radius:8px;text-decoration:none;font-weight:bold;font-size:14px}
  .ok{background:#005baa;color:#fff}
  .cancel{background:#f1f3f5;color:#495057}
</style>
</head>
<body>
  <div class="box">
    <span class="badge">VNPAY SANDBOX & VIETQR</span>
    <h2>Thanh toán đơn hàng ${orderCode}</h2>
    <p class="sub">Quét mã VietQR bằng app ngân hàng hoặc chọn trạng thái mô phỏng bên dưới</p>
    <div class="qr-wrap">
      <img src="${qrUrl}" alt="Mã QR thanh toán ${orderCode}" />
    </div>
    <div class="row"><span>Mã giao dịch:</span><strong>${txnRef}</strong></div>
    <div class="row"><span>Nội dung CK:</span><strong>${orderCode}</strong></div>
    <div class="row"><span>Tổng thanh toán:</span><span class="amount">${amountVnd.toLocaleString("vi-VN")} đ</span></div>
    <div class="btns">
      <a class="cancel" href="${cancelUrl}">Hủy giao dịch</a>
      <a class="ok" href="${successUrl}">Thanh toán thành công</a>
    </div>
  </div>
</body>
</html>`);
});

module.exports = router;