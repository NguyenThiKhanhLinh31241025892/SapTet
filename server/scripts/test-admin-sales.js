// Chạy: node server/scripts/test-admin-sales.js (không ghi dữ liệu DB)
const assert = require("node:assert/strict");
const { PAID_ORDERS_FILTER, isDateKey, getSalesSeries, getSalesDay } = require("../src/services/admin-sales");

async function main() {
    assert.equal(isDateKey("2026-12-16"), true);
    assert.equal(isDateKey("2024-02-29"), true);
    for (const invalid of ["2026-02-29", "2026-13-01", "2026-12-1", "2026-12-16' OR 1=1", ["2026-12-16"], null]) {
        assert.equal(isDateKey(invalid), false);
    }
    assert.match(PAID_ORDERS_FILTER, /Thành công/);
    assert.match(PAID_ORDERS_FILTER, /Đã thanh toán/);
    assert.match(PAID_ORDERS_FILTER, /o.status <> 'Đã hủy'/);
    let seriesQueries = 0;
    const series = await getSalesSeries({
        async query(sql, params) {
            if (++seriesQueries === 1) {
                assert.match(sql, /CURRENT_DATE/);
                return [[{ today: "2026-01-03" }]];
            }
            assert.deepEqual(params, ["2025-12-28", "2026-01-04"]);
            assert.ok(sql.includes(PAID_ORDERS_FILTER));
            assert.match(sql, /COALESCE\(p.paid_at, o.order_date\)/);
            return [[{ date: "2025-12-29", revenue: "1500000", order_count: "2" }]];
        }
    }, 7);
    assert.equal(series.length, 7);
    assert.deepEqual(series[0], { date: "2025-12-28", revenue: 0, order_count: 0 });
    assert.deepEqual(series[1], { date: "2025-12-29", revenue: 1500000, order_count: 2 });
    assert.equal(series[6].date, "2026-01-03");

    let dayQueries = 0;
    const detail = await getSalesDay({
        async query(sql, params) {
            assert.ok(sql.includes(PAID_ORDERS_FILTER));
            if (++dayQueries === 1) {
                assert.deepEqual(params, ["2026-12-15", "2026-12-16"]);
                return [[{ revenue: "6500000", order_count: "51", payment_count: "51" }]];
            }
            assert.deepEqual(params, ["2026-12-15", "2026-12-16", 50, 50]);
            return [[{ order_id: 42, sale_time: "09:10:00", payment_method: "COD", order_status: "Hoàn tất", revenue: "125000" }]];
        }
    }, "2026-12-15", 99);
    assert.equal(detail.revenue, 6500000);
    assert.equal(detail.order_count, 51);
    assert.equal(detail.total_pages, 2);
    assert.equal(detail.page, 2);
    assert.equal(detail.items[0].order_code, "ST-000042");
    assert.equal(detail.items[0].revenue, 125000);
    const empty = await getSalesDay({
        async query(sql) {
            if (sql.includes("COUNT(*)")) return [[{ revenue: 0, order_count: 0, payment_count: 0 }]];
            return [[]];
        }
    }, "2026-12-16", 1);
    assert.equal(empty.revenue, 0);
    assert.deepEqual(empty.items, []);
    assert.equal(empty.total_pages, 1);
    console.log("PASS: ngày hợp lệ, phạm vi qua năm mới, ngày không phát sinh, quy tắc thực thu, phân trang và chi tiết.");
}
main().catch(error => { console.error(error); process.exitCode = 1; });
