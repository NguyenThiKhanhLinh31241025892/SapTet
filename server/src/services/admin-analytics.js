// Dashboard Analytics — tổng hợp chỉ số quản trị; không truy xuất dữ liệu cá nhân.
const { PAID_ORDERS_FILTER, DAY_RANGES } = require("./admin-sales");
const KNOWN_STATUSES = ["Chờ xác nhận", "Đã xác nhận", "Đang chuẩn bị", "Đang giao", "Hoàn tất", "Đã hủy"];
const SALES_DATE = "COALESCE(p.paid_at, o.order_date)";

function shiftDay(date, offset) {
    const d = new Date(date + "T00:00:00Z");
    d.setUTCDate(d.getUTCDate() + offset);
    return d.toISOString().slice(0, 10);
}

function methodLabel(raw) {
    const name = String(raw || "").trim();
    const upper = name.toUpperCase();
    if (["COD", "TIỀN MẶT KHI NHẬN HÀNG", "THANH TOÁN KHI NHẬN HÀNG"].includes(upper)) return "COD";
    if (upper === "VNPAY") return "VNPay";
    return name || "Khác";
}

async function getAnalytics(pool, days) {
    if (!DAY_RANGES.includes(days)) throw new RangeError("Invalid analytics period");
    // Thống nhất với bộ lọc ngày của biểu đồ doanh thu đang hoạt động.
    const [[clock]] = await pool.query("SELECT DATE_FORMAT(CURRENT_DATE(), '%Y-%m-%d') AS today");
    const today = clock.today;
    const start = shiftDay(today, 1 - days);
    const end = shiftDay(today, 1);
    const params = [start, end];
    const [[orderRows], [paymentRows], [topRows]] = await Promise.all([
        pool.query(`
            SELECT DATE_FORMAT(o.order_date, '%Y-%m-%d') AS day_key, o.status, COUNT(*) AS order_count
            FROM Orders o
            WHERE o.order_date >= ? AND o.order_date < ?
            GROUP BY day_key, o.status ORDER BY day_key
        `, params),
        pool.query(`
            SELECT p.method, COALESCE(SUM(p.amount), 0) AS revenue, COUNT(*) AS payment_count
            FROM Payments p JOIN Orders o ON o.order_id = p.order_id
            WHERE ${PAID_ORDERS_FILTER} AND ${SALES_DATE} >= ? AND ${SALES_DATE} < ?
            GROUP BY p.method
        `, params),
        pool.query(`
            SELECT CASE WHEN oi.product_id IS NOT NULL THEN 'product'
                        WHEN oi.combo_id IS NOT NULL THEN 'combo' ELSE 'custom_box' END AS item_type,
                   COALESCE(p.name, c.name, g.name, 'Sản phẩm') AS item_name,
                   SUM(oi.quantity) AS total_sold,
                   SUM(oi.quantity * oi.unit_price) AS line_value
            FROM Order_Items oi JOIN Orders o ON o.order_id = oi.order_id
            LEFT JOIN Products p ON oi.product_id = p.product_id
            LEFT JOIN Combos c ON oi.combo_id = c.combo_id
            LEFT JOIN GiftBoxes g ON oi.giftbox_id = g.giftbox_id
            WHERE o.status <> 'Đã hủy' AND o.order_date >= ? AND o.order_date < ?
            GROUP BY item_type, oi.product_id, oi.combo_id, oi.giftbox_id, item_name
            ORDER BY total_sold DESC, line_value DESC, item_name ASC
            LIMIT 5
        `, params)
    ]);

    const daily = Array.from({ length: days }, (_, i) => ({
        date: shiftDay(start, i), total: 0, active: 0, cancelled: 0
    }));
    const dailyMap = new Map(daily.map(day => [day.date, day]));
    const statuses = new Map(KNOWN_STATUSES.map(status => [status, 0]));
    for (const row of orderRows) {
        const day = dailyMap.get(row.day_key);
        if (!day) continue;
        const status = row.status || "Khác";
        const count = Number(row.order_count || 0);
        statuses.set(status, (statuses.get(status) || 0) + count);
        day.total += count;
        if (status === "Đã hủy") day.cancelled += count;
        else day.active += count;
    }
    const methods = new Map();
    for (const row of paymentRows) {
        const method = methodLabel(row.method);
        const item = methods.get(method) || { method, revenue: 0, payment_count: 0 };
        item.revenue += Number(row.revenue || 0);
        item.payment_count += Number(row.payment_count || 0);
        methods.set(method, item);
    }
    return {
        start_date: start, end_date: today, daily_orders: daily,
        order_statuses: Array.from(statuses, ([status, order_count]) => ({ status, order_count }))
            .filter(row => row.order_count > 0),
        payment_methods: Array.from(methods.values()).sort((a, b) => b.revenue - a.revenue || b.payment_count - a.payment_count),
        top_items: topRows.map(row => ({
            item_type: row.item_type, item_name: row.item_name,
            total_sold: Number(row.total_sold || 0), line_value: Number(row.line_value || 0)
        }))
    };
}

module.exports = { getAnalytics };
