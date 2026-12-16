// Thống kê thực thu theo ngày, cùng quy tắc với KPI Dashboard.
// Hỗ trợ cả trạng thái thanh toán hiện tại và dữ liệu mẫu/cũ.
const PAID_ORDERS_FILTER = "p.status IN ('Thành công', 'Đã thanh toán') AND o.status <> 'Đã hủy'";
const SALES_DATE = "COALESCE(p.paid_at, o.order_date)";
const PAGE_SIZE = 50;
const DAY_RANGES = [7, 30, 90];

function isDateKey(value) {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
    const date = new Date(value + "T00:00:00Z");
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

function shiftDay(value, offset) {
    const date = new Date(value + "T00:00:00Z");
    date.setUTCDate(date.getUTCDate() + offset);
    return date.toISOString().slice(0, 10);
}

const PAID_JOIN = `FROM Payments p JOIN Orders o ON o.order_id = p.order_id
    WHERE ${PAID_ORDERS_FILTER} AND ${SALES_DATE} >= ? AND ${SALES_DATE} < ?`;

async function getSalesSeries(pool, days) {
    // Lấy ngày hiện tại của MySQL để thống nhất với dữ liệu DATETIME / NOW() sẵn có.
    const [[clock]] = await pool.query("SELECT DATE_FORMAT(CURRENT_DATE(), '%Y-%m-%d') AS today");
    const today = clock.today;
    const start = shiftDay(today, 1 - days);
    const end = shiftDay(today, 1);
    const [rows] = await pool.query(`
        SELECT DATE_FORMAT(${SALES_DATE}, '%Y-%m-%d') AS date,
               COALESCE(SUM(p.amount), 0) AS revenue,
               COUNT(DISTINCT o.order_id) AS order_count
        ${PAID_JOIN}
        GROUP BY date
        ORDER BY date
    `, [start, end]);

    const byDay = new Map(rows.map(row => [row.date, row]));
    return Array.from({ length: days }, (_, index) => {
        const date = shiftDay(start, index);
        const row = byDay.get(date);
        return { date, revenue: Number(row?.revenue || 0), order_count: Number(row?.order_count || 0) };
    });
}

async function getSalesDay(pool, date, requestedPage) {
    const params = [date, shiftDay(date, 1)];
    const [[summary]] = await pool.query(`
        SELECT COALESCE(SUM(p.amount), 0) AS revenue,
               COUNT(DISTINCT o.order_id) AS order_count,
               COUNT(*) AS payment_count
        ${PAID_JOIN}
    `, params);
    const paymentCount = Number(summary.payment_count || 0);
    const totalPages = Math.max(1, Math.ceil(paymentCount / PAGE_SIZE));
    const page = Math.min(requestedPage, totalPages);
    const [rows] = await pool.query(`
        SELECT o.order_id,
               DATE_FORMAT(${SALES_DATE}, '%H:%i:%s') AS sale_time,
               p.method AS payment_method,
               o.status AS order_status,
               p.amount AS revenue
        ${PAID_JOIN}
        ORDER BY ${SALES_DATE} DESC, p.payment_id DESC
        LIMIT ? OFFSET ?
    `, [...params, PAGE_SIZE, (page - 1) * PAGE_SIZE]);

    return {
        date,
        revenue: Number(summary.revenue || 0),
        order_count: Number(summary.order_count || 0),
        payment_count: paymentCount,
        page,
        total_pages: totalPages,
        items: rows.map(row => ({
            order_code: "ST-" + String(row.order_id).padStart(6, "0"),
            sale_time: row.sale_time,
            payment_method: row.payment_method,
            order_status: row.order_status,
            revenue: Number(row.revenue || 0)
        }))
    };
}

module.exports = { PAID_ORDERS_FILTER, DAY_RANGES, isDateKey, getSalesSeries, getSalesDay };
