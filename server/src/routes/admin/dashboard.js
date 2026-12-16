const express = require("express");
const router = express.Router();
const { getPool } = require("../../../db");
const { requireAuth } = require("../../middleware/auth.middleware");
const { requireAdmin } = require("../../middleware/admin.middleware");
const {
    PAID_ORDERS_FILTER, DAY_RANGES, isDateKey, getSalesSeries, getSalesDay
} = require("../../services/admin-sales");

const { getAnalytics } = require("../../services/admin-analytics");

router.use(requireAuth, requireAdmin);

router.get("/", async (req, res, next) => {
    try {
        const pool = getPool();

        // KPI 1: Tổng doanh thu thực thu (thanh toán thành công, đơn không bị hủy).
        const [[revenueRow]] = await pool.query(`
            SELECT COALESCE(SUM(p.amount), 0) AS total_revenue
            FROM Payments p
            JOIN Orders o ON o.order_id = p.order_id
            WHERE ${PAID_ORDERS_FILTER}
        `);

        // KPI 2: Tổng số đơn hàng hợp lệ (không tính đơn đã hủy) & tổng tất cả đơn
        const [[ordersRow]] = await pool.query(`
            SELECT
                COUNT(*) AS total_orders,
                SUM(CASE WHEN status <> 'Đã hủy' THEN 1 ELSE 0 END) AS active_orders,
                SUM(CASE WHEN status = 'Hoàn tất' THEN 1 ELSE 0 END) AS completed_orders
            FROM Orders
        `);

        // KPI 3: Sản phẩm / Combo / Hộp bán chạy nhất (từ đơn không bị hủy)
        const [topSellingRows] = await pool.query(`
            SELECT
                CASE
                    WHEN oi.product_id IS NOT NULL THEN 'product'
                    WHEN oi.combo_id IS NOT NULL THEN 'combo'
                    ELSE 'custom_box'
                END AS item_type,
                COALESCE(p.name, c.name, g.name, 'Sản phẩm') AS item_name,
                SUM(oi.quantity) AS total_sold,
                SUM(oi.quantity * oi.unit_price) AS total_sales
            FROM Order_Items oi
            JOIN Orders o ON o.order_id = oi.order_id
            LEFT JOIN Products p ON oi.product_id = p.product_id
            LEFT JOIN Combos c ON oi.combo_id = c.combo_id
            LEFT JOIN GiftBoxes g ON oi.giftbox_id = g.giftbox_id
            WHERE o.status <> 'Đã hủy'
            GROUP BY item_type, oi.product_id, oi.combo_id, oi.giftbox_id, item_name
            ORDER BY total_sold DESC, total_sales DESC
            LIMIT 5
        `);

        // KPI 4: Số đơn đang chờ xử lý (trạng thái 'Chờ xác nhận') + danh sách đơn cần xử lý ngay
        const [[pendingCountRow]] = await pool.query(`
            SELECT COUNT(*) AS pending_orders
            FROM Orders
            WHERE status = 'Chờ xác nhận'
        `);

        const [pendingOrdersList] = await pool.query(`
            SELECT
                o.order_id,
                CONCAT('DH-', LPAD(o.order_id, 4, '0')) AS order_code,
                COALESCE(s.receiver_name, u.full_name) AS recipient_name,
                COALESCE(s.phone, u.phone, '') AS recipient_phone,
                o.total_amount,
                o.order_date,
                COALESCE(p.status, 'Chờ thanh toán') AS payment_status
            FROM Orders o
            JOIN Users u ON u.user_id = o.user_id
            LEFT JOIN Shipping s ON s.order_id = o.order_id
            LEFT JOIN Payments p ON p.order_id = o.order_id
            WHERE o.status = 'Chờ xác nhận'
            ORDER BY o.order_date ASC
            LIMIT 10
        `);

        // KPI 5: Tổng số khách hàng (role = 'Khách hàng')
        const [[customersRow]] = await pool.query(`
            SELECT COUNT(*) AS total_customers
            FROM Users
            WHERE role = 'Khách hàng'
        `);

        res.json({
            success: true,
            data: {
                kpis: {
                    total_revenue: Number(revenueRow.total_revenue || 0),
                    active_orders: Number(ordersRow.active_orders || 0),
                    total_orders: Number(ordersRow.total_orders || 0),
                    completed_orders: Number(ordersRow.completed_orders || 0),
                    best_seller: topSellingRows[0]
                        ? {
                              name: topSellingRows[0].item_name,
                              item_type: topSellingRows[0].item_type,
                              total_sold: Number(topSellingRows[0].total_sold || 0),
                              total_sales: Number(topSellingRows[0].total_sales || 0)
                          }
                        : null,
                    pending_orders: Number(pendingCountRow.pending_orders || 0),
                    total_customers: Number(customersRow.total_customers || 0)
                },
                top_selling: topSellingRows.map((r) => ({
                    item_type: r.item_type,
                    item_name: r.item_name,
                    total_sold: Number(r.total_sold || 0),
                    total_sales: Number(r.total_sales || 0)
                })),
                pending_list: pendingOrdersList
            }
        });
    } catch (err) {
        next(err);
    }
});

// GET /api/admin/dashboard/sales?days=30
router.get("/sales", async (req, res, next) => {
    const rawDays = req.query.days ?? "30";
    const days = typeof rawDays === "string" ? Number(rawDays) : NaN;
    if (!DAY_RANGES.includes(days)) {
        return res.status(400).json({ success: false, message: "Khoảng thời gian phải là 7, 30 hoặc 90 ngày." });
    }
    try {
        const series = await getSalesSeries(getPool(), days);
        res.json({ success: true, data: { series } });
    } catch (err) {
        next(err);
    }
});

// GET /api/admin/dashboard/sales/day?date=2026-12-15&page=1
router.get("/sales/day", async (req, res, next) => {
    const date = req.query.date;
    const rawPage = req.query.page ?? "1";
    const page = typeof rawPage === "string" ? Number(rawPage) : NaN;
    if (!isDateKey(date) || !Number.isSafeInteger(page) || page < 1) {
        return res.status(400).json({ success: false, message: "Ngày hoặc số trang không hợp lệ." });
    }
    try {
        const detail = await getSalesDay(getPool(), date, page);
        res.json({ success: true, data: detail });
    } catch (err) {
        next(err);
    }
});

// GET /api/admin/dashboard/analytics?days=30
router.get("/analytics", async (req, res, next) => {
    const rawDays = req.query.days ?? "30";
    const days = typeof rawDays === "string" ? Number(rawDays) : NaN;
    if (!DAY_RANGES.includes(days)) {
        return res.status(400).json({ success: false, message: "Khoảng thời gian phải là 7, 30 hoặc 90 ngày." });
    }
    try {
        res.json({ success: true, data: await getAnalytics(getPool(), days) });
    } catch (err) {
        next(err);
    }
});

module.exports = router;
