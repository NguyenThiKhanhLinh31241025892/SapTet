const { getPool } = require("../../db");

// Lỗi nghiệp vụ của voucher: mang theo mã HTTP, mã lỗi và câu báo cho khách
class VoucherError extends Error {
    constructor(status, code, message, detail) {
        super(message);
        this.name = "VoucherError";
        this.status = status;
        this.code = code;
        this.detail = detail;
    }
}

function formatMoney(value) {
    return `${Number(value).toLocaleString("vi-VN")}đ`;
}

// ---------- Đọc và kiểm tra dữ liệu gửi lên ----------

function notFound() {
    return new VoucherError(
        404,
        "VOUCHER_NOT_FOUND",
        "Voucher not found",
        "Mã giảm giá không tồn tại."
    );
}

function readCode(value) {
    const code = String(value ?? "").trim().toUpperCase();

    if (!code) {
        throw new VoucherError(
            400,
            "INVALID_INPUT",
            "Voucher code is required",
            "Vui lòng nhập mã giảm giá."
        );
    }

    if (code.length > 30) {
        throw notFound();
    }

    return code;
}

function readAmount(value) {
    const amount = Number(value);

    if (
        value === undefined ||
        value === null ||
        value === "" ||
        !Number.isFinite(amount) ||
        amount < 0 ||
        amount > 10000000000
    ) {
        throw new VoucherError(
            400,
            "INVALID_INPUT",
            "Invalid order amount",
            "Giá trị đơn hàng không hợp lệ."
        );
    }

    return amount;
}

function readId(value, name, required) {
    if (value === undefined || value === null || value === "") {
        if (required) {
            throw new VoucherError(
                400,
                "INVALID_INPUT",
                `${name} is required`,
                `Thiếu ${name}.`
            );
        }

        return null;
    }

    const id = Number(value);

    if (!Number.isInteger(id) || id < 1) {
        throw new VoucherError(
            400,
            "INVALID_INPUT",
            `${name} must be a positive integer`,
            `${name} không hợp lệ.`
        );
    }

    return id;
}

// ---------- Truy vấn ----------

// Lấy voucher theo mã. forUpdate = true thì khóa dòng để cập nhật lượt dùng.
// Ngày hết hạn so với CURDATE() của MySQL (giờ của máy chủ MySQL).
async function fetchVoucher(connection, code, forUpdate) {
    const [rows] = await connection.query(
        `SELECT
            v.voucher_id AS id,
            v.code,
            v.description,
            v.discount_type AS discountType,
            v.discount_value AS discountValue,
            v.max_discount_value AS maxDiscountValue,
            v.min_order_value AS minOrderValue,
            DATE_FORMAT(v.start_date, '%Y-%m-%d') AS startDate,
            DATE_FORMAT(v.end_date, '%Y-%m-%d') AS endDate,
            v.usage_limit AS usageLimit,
            v.used_count AS usedCount,
            v.usage_limit_per_user AS usageLimitPerUser,
            v.audience,
            v.is_active AS isActive,
            (CURDATE() < v.start_date) AS notStarted,
            (CURDATE() > v.end_date) AS expired
         FROM Vouchers v
         WHERE v.code = ?
         LIMIT 1
         ${forUpdate ? "FOR UPDATE" : ""}`,
        [code]
    );

    if (rows.length === 0) {
        return null;
    }

    const row = rows[0];
    const toNumberOrNull = (value) => (
        value === null || value === undefined ? null : Number(value)
    );

    return {
        id: row.id,
        code: row.code,
        description: row.description,
        discountType: row.discountType,
        discountValue: Number(row.discountValue),
        maxDiscountValue: toNumberOrNull(row.maxDiscountValue),
        minOrderValue: toNumberOrNull(row.minOrderValue),
        startDate: row.startDate,
        endDate: row.endDate,
        usageLimit: toNumberOrNull(row.usageLimit),
        usedCount: Number(row.usedCount),
        usageLimitPerUser: Number(row.usageLimitPerUser),
        audience: row.audience,
        isActive: Boolean(row.isActive),
        notStarted: Boolean(row.notStarted),
        expired: Boolean(row.expired)
    };
}

// Thông tin khách để kiểm tra đối tượng và lượt dùng riêng.
// excludeOrderId: bỏ đơn đang áp mã ra khỏi phép đếm "khách mới".
async function fetchUserInfo(connection, userId, voucherId, excludeOrderId) {
    const [users] = await connection.query(
        "SELECT user_id FROM Users WHERE user_id = ?",
        [userId]
    );

    if (users.length === 0) {
        throw new VoucherError(
            404,
            "USER_NOT_FOUND",
            "User not found",
            "Không tìm thấy tài khoản."
        );
    }

    const [[orders]] = await connection.query(
        `SELECT
            COUNT(*) AS total,
            COALESCE(SUM(status = 'Hoàn tất'), 0) AS completed
         FROM Orders
         WHERE user_id = ? AND status <> 'Đã hủy' AND order_id <> ?`,
        [userId, excludeOrderId || 0]
    );

    const [[used]] = await connection.query(
        `SELECT COUNT(*) AS total
         FROM VoucherUsages
         WHERE voucher_id = ? AND user_id = ? AND status = 'Đã dùng'`,
        [voucherId, userId]
    );

    return {
        orderCount: Number(orders.total),
        completedCount: Number(orders.completed),
        usedByUser: Number(used.total)
    };
}

// ---------- Quy tắc voucher ----------

// Mức giảm: % hoặc số tiền cố định, không vượt trần và không vượt giá trị đơn
function calculateDiscount(voucher, orderAmount) {
    let discount = voucher.discountType === "Phần trăm"
        ? (orderAmount * voucher.discountValue) / 100
        : voucher.discountValue;

    if (voucher.maxDiscountValue !== null) {
        discount = Math.min(discount, voucher.maxDiscountValue);
    }

    discount = Math.min(discount, orderAmount);

    return Math.floor(discount);
}

// Kiểm tra lần lượt các điều kiện, đạt hết thì trả mức giảm, sai thì ném lỗi.
// user = null nếu chưa đăng nhập.
function evaluateVoucher(voucher, orderAmount, user) {
    const fail = (code, message, detail) => {
        throw new VoucherError(422, code, message, detail);
    };

    if (!voucher.isActive) {
        fail(
            "VOUCHER_INACTIVE",
            "Voucher is inactive",
            "Mã giảm giá đã ngừng áp dụng."
        );
    }

    if (voucher.notStarted) {
        fail(
            "VOUCHER_NOT_STARTED",
            "Voucher is not active yet",
            `Mã giảm giá áp dụng từ ngày ${voucher.startDate}.`
        );
    }

    if (voucher.expired) {
        fail(
            "VOUCHER_EXPIRED",
            "Voucher has expired",
            "Mã giảm giá đã hết hạn."
        );
    }

    if (
        voucher.minOrderValue !== null &&
        orderAmount < voucher.minOrderValue
    ) {
        fail(
            "MIN_ORDER_NOT_MET",
            "Order does not reach the minimum value",
            `Đơn hàng cần tối thiểu ${formatMoney(voucher.minOrderValue)} để dùng mã này.`
        );
    }

    if (voucher.audience !== "Tất cả") {
        if (!user) {
            fail(
                "LOGIN_REQUIRED",
                "Login required",
                "Vui lòng đăng nhập để dùng mã này."
            );
        }

        if (voucher.audience === "Khách mới" && user.orderCount > 0) {
            fail(
                "AUDIENCE_NOT_ELIGIBLE",
                "Voucher is for new customers only",
                "Mã này chỉ dành cho khách hàng mới."
            );
        }

        if (voucher.audience === "Khách đã mua" && user.completedCount < 1) {
            fail(
                "AUDIENCE_NOT_ELIGIBLE",
                "Voucher is for returning customers only",
                "Mã này chỉ dành cho khách đã từng mua hàng."
            );
        }
    }

    if (
        voucher.usageLimit !== null &&
        voucher.usedCount >= voucher.usageLimit
    ) {
        fail(
            "USAGE_LIMIT_REACHED",
            "Voucher has no uses left",
            "Mã giảm giá đã hết lượt sử dụng."
        );
    }

    if (user && user.usedByUser >= voucher.usageLimitPerUser) {
        fail(
            "USER_LIMIT_REACHED",
            "User has reached the usage limit of this voucher",
            "Bạn đã dùng hết số lượt cho mã này."
        );
    }

    return calculateDiscount(voucher, orderAmount);
}

function publicVoucher(voucher) {
    return {
        code: voucher.code,
        description: voucher.description,
        discountType: voucher.discountType,
        discountValue: voucher.discountValue,
        maxDiscountValue: voucher.maxDiscountValue,
        minOrderValue: voucher.minOrderValue,
        audience: voucher.audience,
        startDate: voucher.startDate,
        endDate: voucher.endDate
    };
}

// ---------- Các hàm API ----------

// Kiểm tra voucher (không thay đổi lượt dùng), dùng ở giỏ hàng / thanh toán
async function validateVoucher(input) {
    const code = readCode(input.code);
    const orderAmount = readAmount(input.orderAmount);
    const userId = readId(input.userId, "userId", false);

    const pool = getPool();
    const voucher = await fetchVoucher(pool, code, false);

    if (!voucher) {
        throw notFound();
    }

    const user = userId
        ? await fetchUserInfo(pool, userId, voucher.id, 0)
        : null;

    const discountAmount = evaluateVoucher(voucher, orderAmount, user);

    return {
        voucher: publicVoucher(voucher),
        orderAmount,
        discountAmount,
        finalAmount: orderAmount - discountAmount
    };
}

// Áp voucher vào đơn hàng đã tạo và trừ lượt dùng, tất cả trong 1 giao dịch
async function redeemVoucher(input) {
    const code = readCode(input.code);
    const userId = readId(input.userId, "userId", true);
    const orderId = readId(input.orderId, "orderId", true);

    const connection = await getPool().getConnection();

    try {
        await connection.beginTransaction();

        // Khóa dòng voucher để hai người dùng cùng lúc không vượt lượt
        const voucher = await fetchVoucher(connection, code, true);

        if (!voucher) {
            throw notFound();
        }

        const [orders] = await connection.query(
            "SELECT order_id, user_id, status FROM Orders WHERE order_id = ? FOR UPDATE",
            [orderId]
        );

        if (orders.length === 0) {
            throw new VoucherError(
                404,
                "ORDER_NOT_FOUND",
                "Order not found",
                "Không tìm thấy đơn hàng."
            );
        }

        if (orders[0].user_id !== userId) {
            throw new VoucherError(
                403,
                "ORDER_USER_MISMATCH",
                "Order does not belong to this user",
                "Đơn hàng không thuộc tài khoản này."
            );
        }

        if (orders[0].status === "Đã hủy") {
            throw new VoucherError(
                409,
                "ORDER_CANCELLED",
                "Order is cancelled",
                "Đơn hàng đã bị hủy."
            );
        }

        const [existing] = await connection.query(
            "SELECT status FROM VoucherUsages WHERE order_id = ? FOR UPDATE",
            [orderId]
        );

        if (existing.length > 0 && existing[0].status === "Đã dùng") {
            throw new VoucherError(
                409,
                "ORDER_ALREADY_HAS_VOUCHER",
                "Order already has a voucher",
                "Đơn hàng này đã áp mã giảm giá."
            );
        }

        // Giá trị đơn tính từ chi tiết đơn trong MySQL, không tin số gửi lên
        const [[subtotalRow]] = await connection.query(
            `SELECT COALESCE(SUM(quantity * unit_price), 0) AS subtotal
             FROM Order_Items WHERE order_id = ?`,
            [orderId]
        );

        const orderAmount = Number(subtotalRow.subtotal);

        if (orderAmount <= 0) {
            throw new VoucherError(
                409,
                "ORDER_EMPTY",
                "Order has no items",
                "Đơn hàng chưa có sản phẩm."
            );
        }

        const user = await fetchUserInfo(
            connection,
            userId,
            voucher.id,
            orderId
        );

        const discountAmount = evaluateVoucher(voucher, orderAmount, user);

        // Tăng lượt dùng chỉ khi còn lượt (chống vượt giới hạn)
        const [updated] = await connection.query(
            `UPDATE Vouchers
             SET used_count = used_count + 1
             WHERE voucher_id = ?
               AND (usage_limit IS NULL OR used_count < usage_limit)`,
            [voucher.id]
        );

        if (updated.affectedRows === 0) {
            throw new VoucherError(
                422,
                "USAGE_LIMIT_REACHED",
                "Voucher has no uses left",
                "Mã giảm giá đã hết lượt sử dụng."
            );
        }

        // Bỏ dòng cũ đã hoàn của đơn này (nếu có) rồi ghi lần dùng mới
        await connection.query(
            "DELETE FROM VoucherUsages WHERE order_id = ? AND status = 'Đã hoàn'",
            [orderId]
        );

        await connection.query(
            `INSERT INTO VoucherUsages
                (voucher_id, user_id, order_id, discount_amount, status)
             VALUES (?, ?, ?, ?, 'Đã dùng')`,
            [voucher.id, userId, orderId, discountAmount]
        );

        const finalAmount = orderAmount - discountAmount;

        await connection.query(
            `UPDATE Orders
             SET voucher_id = ?, discount_amount = ?, total_amount = ?
             WHERE order_id = ?`,
            [voucher.id, discountAmount, finalAmount, orderId]
        );

        await connection.commit();

        const usedCount = voucher.usedCount + 1;

        return {
            voucher: publicVoucher(voucher),
            orderId,
            orderAmount,
            discountAmount,
            finalAmount,
            usedCount,
            usageLimit: voucher.usageLimit,
            remainingUses: voucher.usageLimit === null
                ? null
                : voucher.usageLimit - usedCount
        };
    } catch (error) {
        await connection.rollback();

        if (error.code === "ER_DUP_ENTRY") {
            throw new VoucherError(
                409,
                "ORDER_ALREADY_HAS_VOUCHER",
                "Order already has a voucher",
                "Đơn hàng này đã áp mã giảm giá."
            );
        }

        throw error;
    } finally {
        connection.release();
    }
}

// Trả lượt dùng khi hủy đơn hoặc gỡ mã khỏi đơn
async function releaseVoucher(input) {
    const orderId = readId(input.orderId, "orderId", true);

    const connection = await getPool().getConnection();

    try {
        await connection.beginTransaction();

        const [found] = await connection.query(
            `SELECT voucher_id FROM VoucherUsages
             WHERE order_id = ? AND status = 'Đã dùng'`,
            [orderId]
        );

        if (found.length === 0) {
            await connection.rollback();

            return { orderId, released: false };
        }

        // Khóa voucher trước rồi mới khóa dòng sử dụng (cùng thứ tự với redeem)
        await connection.query(
            "SELECT voucher_id FROM Vouchers WHERE voucher_id = ? FOR UPDATE",
            [found[0].voucher_id]
        );

        const [usages] = await connection.query(
            `SELECT usage_id FROM VoucherUsages
             WHERE order_id = ? AND status = 'Đã dùng' FOR UPDATE`,
            [orderId]
        );

        if (usages.length === 0) {
            await connection.rollback();

            return { orderId, released: false };
        }

        await connection.query(
            `UPDATE VoucherUsages
             SET status = 'Đã hoàn', released_at = NOW()
             WHERE usage_id = ?`,
            [usages[0].usage_id]
        );

        await connection.query(
            `UPDATE Vouchers
             SET used_count = GREATEST(used_count - 1, 0)
             WHERE voucher_id = ?`,
            [found[0].voucher_id]
        );

        await connection.commit();

        return { orderId, released: true };
    } catch (error) {
        await connection.rollback();

        throw error;
    } finally {
        connection.release();
    }
}
// Lấy danh sách voucher đang hoạt động để khách chọn ở giỏ hàng
async function listAvailableVouchers() {
    const pool = getPool();
    const [rows] = await pool.query(
        `SELECT
            v.code,
            v.description,
            v.discount_type AS discountType,
            v.discount_value AS discountValue,
            v.max_discount_value AS maxDiscountValue,
            v.min_order_value AS minOrderValue,
            DATE_FORMAT(v.start_date, '%Y-%m-%d') AS startDate,
            DATE_FORMAT(v.end_date, '%Y-%m-%d') AS endDate,
            v.audience
         FROM Vouchers v
         WHERE v.is_active = 1
           AND CURDATE() >= v.start_date
           AND CURDATE() <= v.end_date
           AND (v.usage_limit IS NULL OR v.used_count < v.usage_limit)
         ORDER BY v.min_order_value ASC, v.discount_value DESC`
    );

    return rows.map((row) => ({
        code: row.code,
        description: row.description,
        discountType: row.discountType,
        discountValue: Number(row.discountValue),
        maxDiscountValue: row.maxDiscountValue === null ? null : Number(row.maxDiscountValue),
        minOrderValue: row.minOrderValue === null ? null : Number(row.minOrderValue),
        startDate: row.startDate,
        endDate: row.endDate,
        audience: row.audience
    }));
}
module.exports = {
    VoucherError,
    evaluateVoucher,
    calculateDiscount,
    listAvailableVouchers,
    validateVoucher,
    redeemVoucher,
    releaseVoucher
};