const { getPool } = require("../../db");

class ReviewError extends Error {
    constructor(status, code, message, fields = null) {
        super(message);
        this.status = status;
        this.code = code;
        this.fields = fields;
    }
}

const TARGET_CONFIGS = [
    {
        type: "item",
        table: "Products",
        idCol: "product_id",
        codeCol: "product_code",
        where: "is_active = TRUE AND (category IS NULL OR category <> 'Thiệp')"
    },
    {
        type: "card",
        table: "Products",
        idCol: "product_id",
        codeCol: "product_code",
        where: "is_active = TRUE AND category = 'Thiệp'"
    },
    {
        type: "combo",
        table: "Combos",
        idCol: "combo_id",
        codeCol: "combo_code",
        where: "is_active = TRUE"
    },
    {
        type: "box",
        table: "GiftBoxes",
        idCol: "giftbox_id",
        codeCol: "box_code",
        where: "1 = 1"
    }
];

async function resolveTargetByCode(pool, rawCode) {
    const code = String(rawCode || "").trim();
    if (!code || code.length > 30) {
        return null;
    }

    for (const conf of TARGET_CONFIGS) {
        const [rows] = await pool.query(
            `SELECT ${conf.idCol} AS id, ${conf.codeCol} AS code, name
             FROM ${conf.table}
             WHERE ${conf.where} AND ${conf.codeCol} = ?
             LIMIT 1`,
            [code]
        );

        if (rows.length > 0) {
            return {
                id: Number(rows[0].id),
                code: rows[0].code,
                name: rows[0].name,
                type: conf.type,
                idCol: conf.idCol
            };
        }
    }

    return null;
}

// Kiểm tra user đã mua sản phẩm/combo/giftbox (đơn hợp lệ, chưa hủy)
async function hasPurchasedTarget(pool, userId, target) {
    if (target.idCol === "combo_id") {
        const [rows] = await pool.query(
            `SELECT 1
             FROM Orders o
             JOIN Order_Items oi ON oi.order_id = o.order_id
             WHERE o.user_id = ?
               AND o.status NOT IN ('Đã hủy', 'Hủy', 'Cancelled')
               AND oi.combo_id = ?
             LIMIT 1`,
            [userId, target.id]
        );
        return rows.length > 0;
    }

    if (target.idCol === "giftbox_id") {
        const [rows] = await pool.query(
            `SELECT 1
             FROM Orders o
             JOIN Order_Items oi ON oi.order_id = o.order_id
             WHERE o.user_id = ?
               AND o.status NOT IN ('Đã hủy', 'Hủy', 'Cancelled')
               AND oi.giftbox_id = ?
             LIMIT 1`,
            [userId, target.id]
        );
        return rows.length > 0;
    }

    // Trường hợp product_id (món lẻ hoặc thiệp): mua trực tiếp, mua làm thiệp kèm hộp, hoặc nằm trong hộp tự phối
    const [rows] = await pool.query(
        `SELECT 1
         FROM Orders o
         JOIN Order_Items oi ON oi.order_id = o.order_id
         LEFT JOIN Order_Item_Contents oic ON oic.order_item_id = oi.order_item_id
         WHERE o.user_id = ?
           AND o.status NOT IN ('Đã hủy', 'Hủy', 'Cancelled')
           AND (
               oi.product_id = ?
               OR oi.card_product_id = ?
               OR oic.product_id = ?
           )
         LIMIT 1`,
        [userId, target.id, target.id, target.id]
    );
    return rows.length > 0;
}

async function getUserExistingReview(pool, userId, target) {
    const [rows] = await pool.query(
        `SELECT review_id AS id, rating, comment, created_at AS createdAt
         FROM Reviews
         WHERE user_id = ? AND ${target.idCol} = ?
         LIMIT 1`,
        [userId, target.id]
    );
    return rows[0] || null;
}

// Đọc danh sách đánh giá + thống kê + quyền đánh giá của người dùng hiện tại
async function getReviewsByProductCode(code, authUser = null) {
    const pool = getPool();
    const target = await resolveTargetByCode(pool, code);

    if (!target) {
        throw new ReviewError(404, "PRODUCT_NOT_FOUND", "Không tìm thấy sản phẩm cần đánh giá.");
    }

    const [[summary]] = await pool.query(
        `SELECT
            COUNT(*) AS reviewCount,
            ROUND(AVG(rating), 1) AS averageRating
         FROM Reviews
         WHERE ${target.idCol} = ?`,
        [target.id]
    );

    const [reviews] = await pool.query(
        `SELECT
            rv.review_id AS id,
            rv.user_id AS userId,
            u.full_name AS userName,
            rv.rating,
            rv.comment,
            rv.created_at AS createdAt
         FROM Reviews rv
         JOIN Users u ON u.user_id = rv.user_id
         WHERE rv.${target.idCol} = ?
         ORDER BY rv.created_at DESC, rv.review_id DESC
         LIMIT 50`,
        [target.id]
    );

    let eligibility = {
        isLoggedIn: Boolean(authUser),
        isCustomer: authUser?.role === "customer",
        hasPurchased: false,
        hasReviewed: false,
        canReview: false,
        reason: "Vui lòng đăng nhập tài khoản khách hàng để gửi đánh giá.",
        existingReview: null
    };

    if (authUser) {
        const userId = Number(authUser.user_id || authUser.id);
        if (authUser.role !== "customer") {
            eligibility.reason = "Chỉ tài khoản khách hàng (Customer) mới có thể gửi đánh giá.";
        } else {
            const existing = await getUserExistingReview(pool, userId, target);
            const purchased = await hasPurchasedTarget(pool, userId, target);

            eligibility.hasPurchased = purchased;
            eligibility.hasReviewed = Boolean(existing);
            eligibility.existingReview = existing;

            if (existing) {
                eligibility.canReview = false;
                eligibility.reason = "Bạn đã gửi đánh giá cho sản phẩm này rồi.";
            } else if (!purchased) {
                eligibility.canReview = false;
                eligibility.reason = "Bạn cần đặt mua sản phẩm này trước khi viết đánh giá.";
            } else {
                eligibility.canReview = true;
                eligibility.reason = "Bạn đã mua sản phẩm này và có thể gửi đánh giá.";
            }
        }
    }

    return {
        productCode: target.code,
        productName: target.name,
        rating: summary.averageRating !== null ? Number(summary.averageRating) : null,
        reviewCount: Number(summary.reviewCount || 0),
        reviews,
        eligibility
    };
}

// Gửi đánh giá mới
async function createReview(code, authUser, payload = {}) {
    const pool = getPool();
    const target = await resolveTargetByCode(pool, code);

    if (!target) {
        throw new ReviewError(404, "PRODUCT_NOT_FOUND", "Không tìm thấy sản phẩm cần đánh giá.");
    }

    const userId = Number(authUser.user_id || authUser.id);

    // 1. Validate dữ liệu đầu vào
    const fields = {};
    const ratingNum = Number(payload.rating);
    if (!Number.isInteger(ratingNum) || ratingNum < 1 || ratingNum > 5) {
        fields.rating = "Điểm đánh giá phải là số nguyên từ 1 đến 5 sao.";
    }

    const commentText = typeof payload.comment === "string" ? payload.comment.trim() : "";
    if (!commentText) {
        fields.comment = "Vui lòng nhập nội dung nhận xét về sản phẩm.";
    } else if (commentText.length < 5) {
        fields.comment = "Nội dung nhận xét cần tối thiểu 5 ký tự.";
    } else if (commentText.length > 500) {
        fields.comment = "Nội dung nhận xét không được vượt quá 500 ký tự.";
    }

    if (Object.keys(fields).length > 0) {
        throw new ReviewError(
            400,
            "VALIDATION_ERROR",
            Object.values(fields)[0],
            fields
        );
    }

    // 2. Kiểm tra điều kiện đã mua hàng
    const purchased = await hasPurchasedTarget(pool, userId, target);
    if (!purchased) {
        throw new ReviewError(
            403,
            "NOT_PURCHASED",
            "Bạn chỉ có thể đánh giá sau khi đã đặt mua sản phẩm này."
        );
    }

    // 3. Kiểm tra đánh giá trùng lặp
    const existing = await getUserExistingReview(pool, userId, target);
    if (existing) {
        throw new ReviewError(
            409,
            "DUPLICATE_REVIEW",
            "Bạn đã đánh giá sản phẩm này trước đó. Mỗi khách hàng chỉ được đánh giá 1 lần."
        );
    }

    // 4. Lưu vào bảng Reviews (đảm bảo đúng 1 cột khóa ngoại khác NULL theo chk_reviews_one)
    const productId = target.idCol === "product_id" ? target.id : null;
    const comboId = target.idCol === "combo_id" ? target.id : null;
    const giftboxId = target.idCol === "giftbox_id" ? target.id : null;

    await pool.query(
        `INSERT INTO Reviews (user_id, product_id, combo_id, giftbox_id, rating, comment)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [userId, productId, comboId, giftboxId, ratingNum, commentText]
    );

    return getReviewsByProductCode(code, authUser);
}

module.exports = {
    ReviewError,
    getReviewsByProductCode,
    createReview
};