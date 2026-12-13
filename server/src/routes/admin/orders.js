// server/src/routes/admin/orders.js
const express = require("express");
const { getPool } = require("../../../db");
const { requireAuth, requireCsrf } = require("../../middleware/auth.middleware");
const { requireAdmin } = require("../../middleware/admin.middleware");
const {
    AdminOrderError,
    listOrders,
    getOrderDetail,
    updateOrderStatus
} = require("../../services/admin-orders");

const router = express.Router();

// Chặn toàn bộ người dùng chưa đăng nhập hoặc sai vai trò (không phải 'Quản trị viên')
router.use(requireAuth, requireAdmin);

function sendError(res, err) {
    if (err instanceof AdminOrderError) {
        return res.status(err.status).json({
            success: false,
            message: err.message,
            error: {
                code: err.code,
                detail: err.detail
            }
        });
    }
    console.error("[admin-orders]", err);
    return res.status(500).json({
        success: false,
        message: "Lỗi hệ thống khi xử lý đơn hàng.",
        error: { code: "INTERNAL_ERROR" }
    });
}

// GET /api/admin/orders
router.get("/", async (req, res) => {
    try {
        const pool = getPool();
        const items = await listOrders(pool, {
            q: req.query.q,
            status: req.query.status
        });
        return res.json({ success: true, data: { items } });
    } catch (err) {
        return sendError(res, err);
    }
});

// GET /api/admin/orders/:id
router.get("/:id", async (req, res) => {
    try {
        const pool = getPool();
        const order = await getOrderDetail(pool, req.params.id);
        return res.json({ success: true, data: { order } });
    } catch (err) {
        return sendError(res, err);
    }
});

// PATCH /api/admin/orders/:id/status
router.patch("/:id/status", requireCsrf, async (req, res) => {
    try {
        const pool = getPool();
        const order = await updateOrderStatus(pool, req.params.id, req.body || {});
        return res.json({
            success: true,
            message: order.restocked
                ? `Đã hủy đơn ${order.orderCode} và hoàn tồn kho thành công.`
                : `Đã cập nhật trạng thái đơn ${order.orderCode} sang "${order.status}".`,
            data: { order }
        });
    } catch (err) {
        return sendError(res, err);
    }
});

module.exports = router;