// Test API voucher: 5 trường hợp bắt buộc + kiểm tra cập nhật lượt dùng.
// Cách chạy (server đang chạy, đã chạy schema.sql, seed.sql, vouchers.sql):
//   node scripts/test-vouchers.js
const { getPool, closeDatabase } = require("../db");

const BASE_URL = process.env.API_URL || "http://127.0.0.1:3000";

let passed = 0;
let failed = 0;

async function post(path, body) {
    const response = await fetch(`${BASE_URL}${path}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
    });

    let json = null;

    try {
        json = await response.json();
    } catch (error) {
        json = null;
    }

    return { status: response.status, body: json };
}

function check(name, condition, actual) {
    if (condition) {
        passed += 1;
        console.log(`PASS  ${name}`);
    } else {
        failed += 1;
        console.log(`FAIL  ${name}`);
        console.log("      Kết quả nhận được:", JSON.stringify(actual));
    }
}

function expectError(name, result, status, code) {
    check(
        name,
        result.status === status &&
            result.body &&
            result.body.success === false &&
            result.body.error &&
            result.body.error.code === code,
        result
    );
}

async function usedCount(code) {
    const [[row]] = await getPool().query(
        "SELECT used_count FROM Vouchers WHERE code = ?",
        [code]
    );

    return Number(row.used_count);
}

// Tạo đơn DEMO có giá trị 500.000đ cho một người dùng
async function createDemoOrder(userId) {
    const pool = getPool();

    const [order] = await pool.query(
        `INSERT INTO Orders (user_id, total_amount, status, order_date, note)
         VALUES (?, 500000, 'Chờ xác nhận', NOW(), '[DEMO] test voucher')`,
        [userId]
    );

    await pool.query(
        `INSERT INTO Order_Items (order_id, product_id, quantity, unit_price)
         VALUES (?, 1, 5, 100000)`,
        [order.insertId]
    );

    return order.insertId;
}

async function main() {
    console.log(`Test API voucher tại ${BASE_URL}\n`);

    console.log("--- 5 trường hợp kiểm tra mã ---");

    // 1. Mã hợp lệ
    const valid = await post("/api/vouchers/validate", {
        code: "TET10",
        userId: 1,
        orderAmount: 500000
    });

    check(
        "1. Mã hợp lệ: TET10, đơn 500.000đ giảm 50.000đ, còn 450.000đ",
        valid.status === 200 &&
            valid.body.success === true &&
            valid.body.data.discountAmount === 50000 &&
            valid.body.data.finalAmount === 450000,
        valid
    );

    // 2. Hết hạn
    expectError(
        "2. Mã hết hạn: HETHAN10",
        await post("/api/vouchers/validate", {
            code: "HETHAN10",
            userId: 1,
            orderAmount: 500000
        }),
        422,
        "VOUCHER_EXPIRED"
    );

    // 3. Chưa đạt đơn tối thiểu
    expectError(
        "3. Chưa đạt đơn tối thiểu: TET10 với đơn 150.000đ",
        await post("/api/vouchers/validate", {
            code: "TET10",
            userId: 1,
            orderAmount: 150000
        }),
        422,
        "MIN_ORDER_NOT_MET"
    );

    // 4. Hết lượt sử dụng
    expectError(
        "4. Hết lượt sử dụng: HETLUOT",
        await post("/api/vouchers/validate", {
            code: "HETLUOT",
            userId: 1,
            orderAmount: 500000
        }),
        422,
        "USAGE_LIMIT_REACHED"
    );

    // 5. Sai đối tượng (mã khách mới, người dùng 3 đã có đơn)
    expectError(
        "5. Sai đối tượng: KHACHMOI50 với khách đã có đơn",
        await post("/api/vouchers/validate", {
            code: "KHACHMOI50",
            userId: 3,
            orderAmount: 200000
        }),
        422,
        "AUDIENCE_NOT_ELIGIBLE"
    );

    console.log("\n--- Kiểm tra thêm ---");

    const newCustomer = await post("/api/vouchers/validate", {
        code: "KHACHMOI50",
        userId: 6,
        orderAmount: 200000
    });

    check(
        "Khách mới (user 6) dùng KHACHMOI50 được, giảm 50.000đ",
        newCustomer.status === 200 &&
            newCustomer.body.data.discountAmount === 50000,
        newCustomer
    );

    expectError(
        "Mã không tồn tại",
        await post("/api/vouchers/validate", {
            code: "KHONGCO",
            orderAmount: 500000
        }),
        404,
        "VOUCHER_NOT_FOUND"
    );

    expectError(
        "Mã chưa đến ngày áp dụng: HOPQUA50",
        await post("/api/vouchers/validate", {
            code: "HOPQUA50",
            userId: 1,
            orderAmount: 900000
        }),
        422,
        "VOUCHER_NOT_STARTED"
    );

    expectError(
        "Người dùng 2 đã dùng TET10 (mỗi người 1 lượt)",
        await post("/api/vouchers/validate", {
            code: "TET10",
            userId: 2,
            orderAmount: 500000
        }),
        422,
        "USER_LIMIT_REACHED"
    );

    expectError(
        "Thiếu mã voucher",
        await post("/api/vouchers/validate", { orderAmount: 500000 }),
        400,
        "INVALID_INPUT"
    );

    console.log("\n--- Cập nhật lượt dùng (tạo đơn DEMO rồi dọn lại) ---");

    const pool = getPool();
    const createdOrders = [];

    try {
        const before = await usedCount("TET10");
        const order1 = await createDemoOrder(1);
        const order2 = await createDemoOrder(1);

        createdOrders.push(order1, order2);

        const redeem1 = await post("/api/vouchers/redeem", {
            code: "TET10",
            userId: 1,
            orderId: order1
        });

        check(
            "Áp mã vào đơn 1: thành công, giảm 50.000đ",
            redeem1.status === 200 &&
                redeem1.body.data.discountAmount === 50000,
            redeem1
        );

        check(
            "Lượt dùng TET10 tăng đúng 1",
            (await usedCount("TET10")) === before + 1,
            await usedCount("TET10")
        );

        const [[orderRow]] = await pool.query(
            "SELECT total_amount, discount_amount, voucher_id FROM Orders WHERE order_id = ?",
            [order1]
        );

        check(
            "Đơn 1 được cập nhật: tổng 450.000đ, giảm 50.000đ",
            Number(orderRow.total_amount) === 450000 &&
                Number(orderRow.discount_amount) === 50000 &&
                orderRow.voucher_id === 1,
            orderRow
        );

        expectError(
            "Áp mã lần 2 vào cùng đơn 1 bị từ chối",
            await post("/api/vouchers/redeem", {
                code: "TET10",
                userId: 1,
                orderId: order1
            }),
            409,
            "ORDER_ALREADY_HAS_VOUCHER"
        );

        expectError(
            "Cùng người dùng áp mã vào đơn 2 bị từ chối (hết lượt cá nhân)",
            await post("/api/vouchers/redeem", {
                code: "TET10",
                userId: 1,
                orderId: order2
            }),
            422,
            "USER_LIMIT_REACHED"
        );

        check(
            "Lượt dùng không đổi sau lần bị từ chối",
            (await usedCount("TET10")) === before + 1,
            await usedCount("TET10")
        );

        const release1 = await post("/api/vouchers/release", {
            orderId: order1
        });

        check(
            "Hủy đơn 1: trả lượt, lượt dùng về như ban đầu",
            release1.status === 200 &&
                release1.body.data.released === true &&
                (await usedCount("TET10")) === before,
            release1
        );

        const release2 = await post("/api/vouchers/release", {
            orderId: order1
        });

        check(
            "Trả lượt lần 2 không trừ thêm",
            release2.status === 200 &&
                release2.body.data.released === false &&
                (await usedCount("TET10")) === before,
            release2
        );

        const redeem2 = await post("/api/vouchers/redeem", {
            code: "TET10",
            userId: 1,
            orderId: order2
        });

        check(
            "Sau khi trả lượt, đơn 2 áp mã thành công",
            redeem2.status === 200 &&
                (await usedCount("TET10")) === before + 1,
            redeem2
        );
    } finally {
        // Dọn đơn DEMO vừa tạo (chi tiết đơn và lịch sử dùng tự xóa theo)
        if (createdOrders.length > 0) {
            await pool.query(
                "DELETE FROM Orders WHERE order_id IN (?)",
                [createdOrders]
            );
        }

        await pool.query(
            `UPDATE Vouchers v
             SET v.used_count = (
                SELECT COUNT(*) FROM VoucherUsages u
                WHERE u.voucher_id = v.voucher_id AND u.status = 'Đã dùng'
             )
             WHERE v.voucher_id = 1`
        );
    }

    console.log(`\nKết quả: ${passed} đạt, ${failed} lỗi`);
    process.exitCode = failed > 0 ? 1 : 0;
}

main()
    .catch((error) => {
        console.error("Không chạy được test:", error.code || error.message);
        process.exitCode = 1;
    })
    .finally(closeDatabase);