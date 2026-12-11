// server/src/routes/orders.js
const express = require("express");
const crypto = require("node:crypto");
const router = express.Router();
const { createOrder, getOrderDetail, listCustomerOrders } = require("../services/orders");
const { transitionOrderStatus } = require("../services/order-status");

// Giải mã Bearer JWT tùy chọn (Guest vẫn đi qua được với req.user = null)
function optionalAuth(req, res, next) {
    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (!token) {
        req.user = null;
        return next();
    }

    try {
        const parts = token.split(".");
        if (parts.length !== 3) throw new Error("INVALID_FORMAT");
        const [headerB64, payloadB64, signatureB64] = parts;
        const secret = process.env.JWT_SECRET || "sap_tet_secret_key";
        const expectedSig = crypto
            .createHmac("sha256", secret)
            .update(`${headerB64}.${payloadB64}`)
            .digest("base64url");

        if (signatureB64 !== expectedSig) {
            return res.status(401).json({ success: false, message: "Phiên đăng nhập không hợp lệ." });
        }
        const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
        if (payload.exp && Date.now() >= payload.exp * 1000) {
            return res.status(401).json({ success: false, message: "Phiên đăng nhập đã hết hạn." });
        }
        const uid = payload.user_id || payload.id || payload.sub;
        req.user = uid ? { ...payload, user_id: Number(uid) } : null;
        return next();
    } catch {
        return res.status(401).json({ success: false, message: "Xác thực đăng nhập thất bại." });
    }
}

function handleError(res, err) {
    const status = err.status || err.statusCode || 500;
    if (status >= 500) {
        console.error("Order API error:", err);
    }
    return res.status(status).json({
        success: false,
        code: err.code || "ORDER_ERROR",
        message: status >= 500 ? "Lỗi hệ thống khi xử lý đơn hàng." : err.message
    });
}

router.use(optionalAuth);

// POST /api/orders — Tạo đơn hàng (Guest hoặc Customer)
router.post("/", async (req, res) => {
    try {
        if (req.user && req.user.role && req.user.role !== "Customer" && req.user.role !== "Khách hàng") {
            return res.status(403).json({
                success: false,
                code: "ADMIN_CANNOT_ORDER",
                message: "Tài khoản quản trị không thể tạo đơn mua hàng."
            });
        }
        const data = await createOrder(req.body, req.user);
        return res.status(201).json({ success: true, data });
    } catch (err) {
        return handleError(res, err);
    }
});

// GET /api/orders/my — Danh sách đơn hàng của Customer đang đăng nhập
router.get("/my", async (req, res) => {
    try {
        if (!req.user || !req.user.user_id) {
            return res.status(401).json({ success: false, message: "Vui lòng đăng nhập để xem lịch sử đơn hàng." });
        }
        const orders = await listCustomerOrders(req.user.user_id);
        return res.json({ success: true, data: orders });
    } catch (err) {
        return handleError(res, err);
    }
});

// GET /api/orders/:id — Chi tiết đơn hàng (Customer sở hữu, Admin, hoặc Guest qua ?token=... / header x-order-token)
router.get("/:id", async (req, res) => {
    try {
        const orderId = Number(req.params.id);
        if (!Number.isInteger(orderId) || orderId < 1) {
            return res.status(400).json({ success: false, message: "Mã đơn hàng không hợp lệ." });
        }
        const guestToken = String(req.headers["x-order-token"] || req.query.token || "").trim();
        const data = await getOrderDetail(orderId, { user: req.user, guestToken });
        return res.json({ success: true, data });
    } catch (err) {
        return handleError(res, err);
    }
});

// PATCH /api/orders/:id/status — Đổi trạng thái đơn (hoàn kho & hoàn voucher đúng 1 lần khi hủy)
router.patch("/:id/status", async (req, res) => {
    try {
        const orderId = Number(req.params.id);
        if (!Number.isInteger(orderId) || orderId < 1) {
            return res.status(400).json({ success: false, message: "Mã đơn hàng không hợp lệ." });
        }

        const nextStatus = req.body?.status;
        const guestToken = String(req.headers["x-order-token"] || req.body?.token || "").trim();

        // Nếu là Guest hủy đơn, xác thực qua guestToken trước
        if (!req.user) {
            if (!guestToken) {
                return res.status(401).json({ success: false, message: "Cần cung cấp mã tra cứu để hủy đơn." });
            }
            await getOrderDetail(orderId, { guestToken });
        }

        const result = await transitionOrderStatus(orderId, nextStatus, {
            role: req.user?.role || "Guest",
            userId: req.user?.user_id || null
        });

        return res.json({ success: true, data: result });
    } catch (err) {
        return handleError(res, err);
    }
});

module.exports = router;