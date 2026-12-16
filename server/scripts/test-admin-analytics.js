const assert = require("node:assert/strict");
const { getAnalytics } = require("../src/services/admin-analytics");

async function main() {
    const pool = {
        async query(sql, params) {
            if (sql.includes("CURRENT_DATE()")) return [[{today:"2026-01-03"}]];
            assert.deepEqual(params,["2025-12-28","2026-01-04"]);
            if (sql.includes("GROUP BY day_key")) return [[
                {day_key:"2025-12-29",status:"Đã xác nhận",order_count:"2"},
                {day_key:"2025-12-29",status:"Đã hủy",order_count:"1"},
                {day_key:"2026-01-03",status:"Hoàn tất",order_count:"3"},
                {day_key:"2026-01-03",status:"Trạng thái mới",order_count:"1"}
            ]];
            if (sql.includes("GROUP BY p.method")) {
                assert.match(sql,/p.status IN \('Thành công', 'Đã thanh toán'\)/);
                assert.match(sql,/o.status <> 'Đã hủy'/);
                assert.match(sql,/COALESCE\(p.paid_at, o.order_date\)/);
                return [[ {method:"VNPAY",revenue:"450000",payment_count:"1"},
                    {method:"VNPay",revenue:"550000",payment_count:"2"},
                    {method:"Tiền mặt khi nhận hàng",revenue:"750000",payment_count:"1"},
                    {method:"COD",revenue:"250000",payment_count:"1"} ]];
            }
            if (sql.includes("Order_Items")) {
                assert.match(sql,/o.status <> 'Đã hủy'/);
                assert.match(sql,/LIMIT 5/);
                return [[{item_type:"combo",item_name:"Combo Tết",total_sold:"5",line_value:"1000000"}]];
            }
            throw Error("unexpected query "+sql);
        }
    };
    const result = await getAnalytics(pool,7);
    assert.equal(result.start_date,"2025-12-28");
    assert.equal(result.end_date,"2026-01-03");
    assert.equal(result.daily_orders.length,7);
    assert.deepEqual(result.daily_orders[0],{date:"2025-12-28",total:0,active:0,cancelled:0});
    assert.deepEqual(result.daily_orders[1],{date:"2025-12-29",total:3,active:2,cancelled:1});
    assert.equal(result.order_statuses.reduce((sum,row)=>sum+row.order_count,0),7);
    assert.equal(result.order_statuses.find(row=>row.status==="Trạng thái mới").order_count,1);
    assert.equal(result.payment_methods.length,2);
    assert.equal(result.payment_methods.find(row=>row.method==="VNPay").revenue,1000000);
    assert.equal(result.payment_methods.find(row=>row.method==="COD").payment_count,2);
    assert.equal(result.top_items[0].total_sold,5);
    const empty = await getAnalytics({async query(sql){return sql.includes("CURRENT_DATE()")?[[{today:"2026-01-03"}]]:[[]];}},90);
    assert.equal(empty.daily_orders.length,90);
    assert.equal(empty.daily_orders.every(row=>row.total===0),true);
    assert.deepEqual(empty.order_statuses,[]);
    assert.deepEqual(empty.payment_methods,[]);
    assert.deepEqual(empty.top_items,[]);
    await assert.rejects(getAnalytics(pool,365),RangeError);
    console.log("PASS: phạm vi ngày, số đơn, hủy đơn, trạng thái mới, phương thức thanh toán, top mặt hàng, không có dữ liệu và phạm vi không hợp lệ.");
}
main().catch(error=>{console.error(error);process.exitCode=1;});
