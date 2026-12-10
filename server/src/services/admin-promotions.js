const { getPool } = require("../../db");

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;

const DISCOUNT_TYPES = ["Phần trăm", "Cố định"];
const AUDIENCES = ["Tất cả", "Khách mới", "Khách đã mua"];

class AdminPromotionError extends Error {
    constructor(status, code, message, detail, extra = {}) {
        super(message);
        this.name = "AdminPromotionError";
        this.status = status;
        this.code = code;
        this.detail = detail;
        this.extra = extra;
    }
}

function invalid(fields) {
    return new AdminPromotionError(
        400,
        "INVALID_INPUT",
        "Invalid promotion data",
        "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các trường được đánh dấu.",
        { fields }
    );
}

function readPositiveInt(value, name, fallback, max) {
    if (value === undefined || value === null || value === "") {
        return fallback;
    }
    const num = Number(value);
    if (!Number.isInteger(num) || num < 1) {
        throw new AdminPromotionError(
            400,
            "INVALID_INPUT",
            `Invalid ${name}`,
            `${name} phải là số nguyên từ 1 trở lên.`
        );
    }
    return Math.min(num, max);
}

function readFlag(value) {
    if (value === true || value === "true" || value === 1 || value === "1") return true;
    if (value === false || value === "false" || value === 0 || value === "0") return false;
    return null;
}

function parseInput(input, isCreate = true) {
    const src = input && typeof input === "object" ? input : {};
    const errors = {};
    const data = {};

    // 1. Mã voucher (chỉ validate khi tạo mới)
    if (isCreate) {
        const rawCode = String(src.code ?? "").trim().toUpperCase();
        if (!rawCode) {
            errors.code = "Mã voucher không được để trống.";
        } else if (rawCode.length > 30 || !/^[A-Z0-9_-]+$/.test(rawCode)) {
            errors.code = "Mã chỉ gồm chữ in hoa, số, gạch ngang (-) hoặc gạch dưới (_), tối đa 30 ký tự.";
        } else {
            data.code = rawCode;
        }
    }

    // 2. Tên / Mô tả chương trình khuyến mãi
    const desc = String(src.description ?? "").trim();
    if (!desc) {
        errors.description = "Tên / mô tả chương trình khuyến mãi không được để trống.";
    } else if (desc.length > 255) {
        errors.description = "Mô tả tối đa 255 ký tự.";
    } else {
        data.description = desc;
    }

    // 3. Loại giảm giá & Mức giảm
    const discountType = String(src.discountType ?? "").trim();
    if (!DISCOUNT_TYPES.includes(discountType)) {
        errors.discountType = "Loại giảm giá phải là 'Phần trăm' hoặc 'Cố định'.";
    } else {
        data.discountType = discountType;
    }

    const discountValue = Number(src.discountValue);
    if (src.discountValue === undefined || src.discountValue === null || src.discountValue === "" || !Number.isFinite(discountValue) || discountValue <= 0) {
        errors.discountValue = "Giá trị giảm phải lớn hơn 0.";
    } else if (discountType === "Phần trăm" && discountValue > 100) {
        errors.discountValue = "Giảm theo phần trăm tối đa 100%.";
    } else if (discountValue > 1000000000) {
        errors.discountValue = "Giá trị giảm vượt quá giới hạn.";
    } else {
        data.discountValue = discountValue;
    }

    // 4. Giảm tối đa (tùy chọn)
    if (src.maxDiscountValue === undefined || src.maxDiscountValue === null || src.maxDiscountValue === "") {
        data.maxDiscountValue = null;
    } else {
        const maxVal = Number(src.maxDiscountValue);
        if (!Number.isFinite(maxVal) || maxVal <= 0 || maxVal > 1000000000) {
            errors.maxDiscountValue = "Giảm tối đa phải lớn hơn 0.";
        } else {
            data.maxDiscountValue = maxVal;
        }
    }

    // 5. Đơn hàng tối thiểu (tùy chọn)
    if (src.minOrderValue === undefined || src.minOrderValue === null || src.minOrderValue === "") {
        data.minOrderValue = null;
    } else {
        const minVal = Number(src.minOrderValue);
        if (!Number.isFinite(minVal) || minVal < 0 || minVal > 1000000000) {
            errors.minOrderValue = "Giá trị đơn tối thiểu không hợp lệ.";
        } else {
            data.minOrderValue = minVal;
        }
    }

    // 6. Thời hạn (YYYY-MM-DD)
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    const startDate = String(src.startDate ?? "").trim();
    const endDate = String(src.endDate ?? "").trim();

    if (!dateRegex.test(startDate)) {
        errors.startDate = "Ngày bắt đầu không hợp lệ.";
    } else {
        data.startDate = startDate;
    }

    if (!dateRegex.test(endDate)) {
        errors.endDate = "Ngày kết thúc không hợp lệ.";
    } else {
        data.endDate = endDate;
    }

    if (data.startDate && data.endDate && data.startDate > data.endDate) {
        errors.endDate = "Ngày kết thúc phải lớn hơn hoặc bằng ngày bắt đầu.";
    }

    // 7. Tổng lượt dùng (để trống = không giới hạn) & Lượt dùng mỗi khách
    if (src.usageLimit === undefined || src.usageLimit === null || src.usageLimit === "") {
        data.usageLimit = null;
    } else {
        const limit = Number(src.usageLimit);
        if (!Number.isInteger(limit) || limit < 1 || limit > 10000000) {
            errors.usageLimit = "Tổng lượt dùng phải là số nguyên từ 1 trở lên.";
        } else {
            data.usageLimit = limit;
        }
    }

    const perUser = src.usageLimitPerUser === undefined || src.usageLimitPerUser === null || src.usageLimitPerUser === ""
        ? 1
        : Number(src.usageLimitPerUser);
    if (!Number.isInteger(perUser) || perUser < 1 || perUser > 1000) {
        errors.usageLimitPerUser = "Lượt dùng/khách phải là số nguyên từ 1 trở lên.";
    } else {
        data.usageLimitPerUser = perUser;
    }

    // 8. Đối tượng áp dụng
    const audience = String(src.audience ?? "Tất cả").trim();
    if (!AUDIENCES.includes(audience)) {
        errors.audience = "Đối tượng áp dụng không hợp lệ.";
    } else {
        data.audience = audience;
    }

    // 9. Trạng thái kích hoạt
    const active = readFlag(src.isActive);
    data.isActive = active === null ? true : active;

    if (Object.keys(errors).length > 0) {
        throw invalid(errors);
    }

    return data;
}

function mapRow(row) {
    const isActive = Boolean(row.isActive);
    const notStarted = Boolean(row.notStarted);
    const expired = Boolean(row.expired);
    const usageLimit = row.usageLimit === null || row.usageLimit === undefined ? null : Number(row.usageLimit);
    const usedCount = Number(row.usedCount);
    const outOfStock = usageLimit !== null && usedCount >= usageLimit;

    let runtimeStatus = "active"; // Đang chạy
    if (!isActive) runtimeStatus = "locked";
    else if (expired) runtimeStatus = "expired";
    else if (outOfStock) runtimeStatus = "exhausted";
    else if (notStarted) runtimeStatus = "upcoming";

    return {
        id: row.id,
        code: row.code,
        description: row.description,
        discountType: row.discountType,
        discountValue: Number(row.discountValue),
        maxDiscountValue: row.maxDiscountValue === null || row.maxDiscountValue === undefined ? null : Number(row.maxDiscountValue),
        minOrderValue: row.minOrderValue === null || row.minOrderValue === undefined ? null : Number(row.minOrderValue),
        startDate: row.startDate,
        endDate: row.endDate,
        usageLimit,
        usedCount,
        usageLimitPerUser: Number(row.usageLimitPerUser),
        audience: row.audience,
        isActive,
        runtimeStatus
    };
}

const SELECT_SQL = `
    SELECT
        voucher_id AS id,
        code,
        description,
        discount_type AS discountType,
        discount_value AS discountValue,
        max_discount_value AS maxDiscountValue,
        min_order_value AS minOrderValue,
        DATE_FORMAT(start_date, '%Y-%m-%d') AS startDate,
        DATE_FORMAT(end_date, '%Y-%m-%d') AS endDate,
        usage_limit AS usageLimit,
        used_count AS usedCount,
        usage_limit_per_user AS usageLimitPerUser,
        audience,
        is_active AS isActive,
        (CURDATE() < start_date) AS notStarted,
        (CURDATE() > end_date) AS expired
    FROM Vouchers
`;

async function listPromotions(query) {
    const pool = getPool();
    const where = [];
    const params = [];

    const status = String(query.status ?? "all");
    if (status === "active") {
        where.push("is_active = 1 AND CURDATE() BETWEEN start_date AND end_date AND (usage_limit IS NULL OR used_count < usage_limit)");
    } else if (status === "locked") {
        where.push("is_active = 0");
    } else if (status === "expired") {
        where.push("is_active = 1 AND CURDATE() > end_date");
    } else if (status === "upcoming") {
        where.push("is_active = 1 AND CURDATE() < start_date");
    } else if (status !== "all") {
        throw new AdminPromotionError(400, "INVALID_INPUT", "Invalid status", "Trạng thái lọc không hợp lệ.");
    }

    const keyword = String(query.q ?? "").trim().slice(0, 100);
    if (keyword) {
        where.push("(code LIKE ? OR description LIKE ?)");
        const like = `%${keyword.replace(/[\\%_]/g, "\\$&")}%`;
        params.push(like, like);
    }

    const page = readPositiveInt(query.page, "page", 1, 100000);
    const limit = readPositiveInt(query.limit, "limit", DEFAULT_LIMIT, MAX_LIMIT);
    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const [[countRow]] = await pool.query(`SELECT COUNT(*) AS total FROM Vouchers ${whereSql}`, params);
    const [rows] = await pool.query(
        `${SELECT_SQL} ${whereSql} ORDER BY voucher_id DESC LIMIT ? OFFSET ?`,
        [...params, limit, (page - 1) * limit]
    );

    const total = Number(countRow.total);
    return {
        items: rows.map(mapRow),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
}

async function getPromotion(id) {
    const voucherId = readPositiveInt(id, "id", 0, 1000000000);
    const [rows] = await getPool().query(`${SELECT_SQL} WHERE voucher_id = ? LIMIT 1`, [voucherId]);
    if (rows.length === 0) {
        throw new AdminPromotionError(404, "VOUCHER_NOT_FOUND", "Voucher not found", "Không tìm thấy mã khuyến mãi.");
    }
    return mapRow(rows[0]);
}

async function createPromotion(input) {
    const data = parseInput(input, true);
    const pool = getPool();

    try {
        const [result] = await pool.query(
            `INSERT INTO Vouchers
                (code, description, discount_type, discount_value, max_discount_value,
                 min_order_value, start_date, end_date, usage_limit, usage_limit_per_user,
                 audience, is_active)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                data.code, data.description, data.discountType, data.discountValue,
                data.maxDiscountValue, data.minOrderValue, data.startDate, data.endDate,
                data.usageLimit, data.usageLimitPerUser, data.audience, data.isActive ? 1 : 0
            ]
        );
        return getPromotion(result.insertId);
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") {
            throw new AdminPromotionError(
                409,
                "CODE_EXISTS",
                "Voucher code already exists",
                `Mã ${data.code} đã tồn tại.`,
                { fields: { code: "Mã khuyến mãi này đã tồn tại." } }
            );
        }
        throw err;
    }
}

async function updatePromotion(id, input) {
    const existing = await getPromotion(id);
    const data = parseInput(input, false);

    if (data.usageLimit !== null && data.usageLimit < existing.usedCount) {
        throw invalid({
            usageLimit: `Tổng lượt dùng không được nhỏ hơn số lượt đã sử dụng (${existing.usedCount}).`
        });
    }

    await getPool().query(
        `UPDATE Vouchers
         SET description = ?, discount_type = ?, discount_value = ?, max_discount_value = ?,
             min_order_value = ?, start_date = ?, end_date = ?, usage_limit = ?,
             usage_limit_per_user = ?, audience = ?, is_active = ?
         WHERE voucher_id = ?`,
        [
            data.description, data.discountType, data.discountValue, data.maxDiscountValue,
            data.minOrderValue, data.startDate, data.endDate, data.usageLimit,
            data.usageLimitPerUser, data.audience, data.isActive ? 1 : 0, existing.id
        ]
    );

    return getPromotion(existing.id);
}

async function setStatus(id, rawActive) {
    const existing = await getPromotion(id);
    const active = readFlag(rawActive);
    if (active === null) {
        throw invalid({ isActive: "isActive chỉ nhận true hoặc false." });
    }

    await getPool().query("UPDATE Vouchers SET is_active = ? WHERE voucher_id = ?", [
        active ? 1 : 0,
        existing.id
    ]);

    return getPromotion(existing.id);
}

async function deletePromotion(id) {
    const existing = await getPromotion(id);
    const pool = getPool();

    const [[usageRow]] = await pool.query(
        "SELECT COUNT(*) AS total FROM VoucherUsages WHERE voucher_id = ?",
        [existing.id]
    );

    if (existing.usedCount > 0 || Number(usageRow.total) > 0) {
        throw new AdminPromotionError(
            409,
            "VOUCHER_IN_USE",
            "Voucher has already been used",
            "Mã khuyến mãi đã có lịch sử sử dụng trong đơn hàng nên không thể xóa. Hãy dùng chức năng Khóa mã."
        );
    }

    await pool.query("DELETE FROM Vouchers WHERE voucher_id = ?", [existing.id]);
    return { id: existing.id, deleted: true };
}

module.exports = {
    AdminPromotionError,
    listPromotions,
    getPromotion,
    createPromotion,
    updatePromotion,
    setStatus,
    deletePromotion
};