const { getPool } = require("../../db");

const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;
const MAX_CART_QUANTITY = 99;   // trùng MAX_QUANTITY trong js/cart.js
const RELATED_LIMIT = 4;       // số sản phẩm liên quan trả về ở trang chi tiết

// Lỗi do người gọi API nhập sai tham số (trả về HTTP 400)
class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = "ValidationError";
        this.status = 400;
        this.code = "INVALID_QUERY";
    }
}

// Các cột dùng chung cho 5 tiêu chí lọc
const ATTRIBUTE_COLUMNS = [
    "t.category",
    "t.taste",
    "t.recipient",
    "t.is_vegetarian AS isVegetarian",
    "t.shelf_life_days AS shelfLifeDays"
];

// Mỗi loại sản phẩm tương ứng một bảng trong MySQL
const TYPES = {
    // Món lẻ: bảng Products, không tính thiệp
    item: {
        table: "Products",
        idCol: "product_id",
        codeCol: "product_code",
        baseWhere: [
            "t.is_active = TRUE",
            "(t.category IS NULL OR t.category <> 'Thiệp')"
        ],
        columns: ATTRIBUTE_COLUMNS,
        hasAttributes: true
    },
    // Thiệp: bảng Products, category = 'Thiệp'
    card: {
        table: "Products",
        idCol: "product_id",
        codeCol: "product_code",
        baseWhere: [
            "t.is_active = TRUE",
            "t.category = 'Thiệp'"
        ],
        columns: ATTRIBUTE_COLUMNS,
        hasAttributes: true
    },
    // Combo: bảng Combos
    combo: {
        table: "Combos",
        idCol: "combo_id",
        codeCol: "combo_code",
        baseWhere: ["t.is_active = TRUE"],
        columns: [
            ...ATTRIBUTE_COLUMNS,
            "t.discount_percent AS discountPercent"
        ],
        hasAttributes: true
    },
    // Vỏ hộp / mẫu hộp quà: bảng GiftBoxes
    box: {
        table: "GiftBoxes",
        idCol: "giftbox_id",
        codeCol: "box_code",
        baseWhere: [],
        columns: ["t.size", "t.theme"],
        hasAttributes: false
    }
};

// Cách sắp xếp được phép (chỉ nhận các giá trị này, tránh SQL injection)
function getSorts(conf) {
    return {
        default: `t.${conf.idCol} ASC`,
        price_asc: "t.price ASC",
        price_desc: "t.price DESC",
        name_asc: "t.name ASC",
        name_desc: "t.name DESC",
        rating_desc: "COALESCE(r.avg_rating, 0) DESC"
    };
}

// ---------- Hàm đọc tham số ----------

// Express có thể trả mảng nếu tham số lặp lại (?a=1&a=2)
function readText(value) {
    if (value === undefined || value === null) {
        return "";
    }

    const text = Array.isArray(value) ? value.join(",") : String(value);

    return text.trim();
}

// Đọc danh sách giá trị cách nhau bằng dấu phẩy: "Ngọt,Mặn"
function readList(value) {
    return readText(value)
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 10);
}

function readNumber(value, name) {
    const text = readText(value);

    if (text === "") {
        return null;
    }

    const number = Number(text);

    if (!Number.isFinite(number) || number < 0) {
        throw new ValidationError(
            `${name} phải là số không âm`
        );
    }

    return number;
}

function readBoolean(value, name) {
    const text = readText(value).toLowerCase();

    if (text === "") {
        return null;
    }

    if (text === "true" || text === "1") {
        return 1;
    }

    if (text === "false" || text === "0") {
        return 0;
    }

    throw new ValidationError(`${name} chỉ nhận true hoặc false`);
}

function readPositiveInt(value, name, fallback, max) {
    const text = readText(value);

    if (text === "") {
        return fallback;
    }

    const number = Number(text);

    if (!Number.isInteger(number) || number < 1) {
        throw new ValidationError(`${name} phải là số nguyên từ 1 trở lên`);
    }

    return Math.min(number, max);
}

function escapeLike(text) {
    return text.replace(/[\\%_]/g, "\\$&");
}

function getType(value) {
    const type = readText(value);

    if (!TYPES[type]) {
        throw new ValidationError(
            "type phải là một trong: item, card, combo, box"
        );
    }

    return type;
}

// ---------- Câu truy vấn ----------

// Gom tất cả điều kiện lọc thành WHERE + danh sách tham số
function buildFilters(type, query) {
    const conf = TYPES[type];
    const where = [...conf.baseWhere];
    const params = [];

    // Tìm kiếm theo tên
    const keyword = readText(query.q).slice(0, 100);

    if (keyword) {
        where.push("t.name LIKE ?");
        params.push(`%${escapeLike(keyword)}%`);
    }

    // Lọc theo giá
    const minPrice = readNumber(query.min_price, "min_price");
    const maxPrice = readNumber(query.max_price, "max_price");

    if (minPrice !== null) {
        where.push("t.price >= ?");
        params.push(minPrice);
    }

    if (maxPrice !== null) {
        where.push("t.price <= ?");
        params.push(maxPrice);
    }

    // Chỉ lấy hàng còn tồn kho
    if (readBoolean(query.in_stock, "in_stock") === 1) {
        where.push("t.stock > 0");
    }

    if (conf.hasAttributes) {
        // 5 tiêu chí lọc: danh mục, vị, đối tượng tặng, ăn chay, hạn dùng
        const lists = [
            ["category", "t.category"],
            ["taste", "t.taste"],
            ["recipient", "t.recipient"]
        ];

        for (const [name, column] of lists) {
            const values = readList(query[name]);

            if (values.length > 0) {
                where.push(`${column} IN (?)`);
                params.push(values);
            }
        }

        const vegetarian = readBoolean(query.vegetarian, "vegetarian");

        if (vegetarian !== null) {
            where.push("t.is_vegetarian = ?");
            params.push(vegetarian);
        }

        const minShelfLife = readNumber(
            query.min_shelf_life,
            "min_shelf_life"
        );

        if (minShelfLife !== null) {
            where.push("t.shelf_life_days >= ?");
            params.push(minShelfLife);
        }
    } else {
        // Hộp quà có kích thước và chủ đề riêng
        for (const name of ["size", "theme"]) {
            const values = readList(query[name]);

            if (values.length > 0) {
                where.push(`t.${name} IN (?)`);
                params.push(values);
            }
        }
    }

    return { where, params };
}

// Ghép điểm đánh giá trung bình từ bảng Reviews
function ratingJoin(conf) {
    return `
        LEFT JOIN (
            SELECT
                ${conf.idCol} AS ref_id,
                AVG(rating) AS avg_rating,
                COUNT(*) AS review_count
            FROM Reviews
            WHERE ${conf.idCol} IS NOT NULL
            GROUP BY ${conf.idCol}
        ) r ON r.ref_id = t.${conf.idCol}
    `;
}

function selectColumns(conf) {
    return [
        `t.${conf.idCol} AS id`,
        `t.${conf.codeCol} AS code`,
        "t.name",
        "t.description",
        "t.price",
        "t.stock",
        "t.image_url AS imageUrl",
        ...conf.columns,
        "r.avg_rating AS rating",
        "COALESCE(r.review_count, 0) AS reviewCount"
    ].join(", ");
}

// Đổi một dòng MySQL sang dữ liệu trả về cho website
function mapRow(type, row) {
    const product = {
        id: row.id,
        code: row.code,
        type,
        name: row.name,
        description: row.description,
        price: Number(row.price),
        stock: Number(row.stock),
        inStock: Number(row.stock) > 0,
        imageUrl: row.imageUrl,
        rating: row.rating === null || row.rating === undefined
            ? null
            : Math.round(Number(row.rating) * 10) / 10,
        maxQuantity: Math.max(0, Math.min(Number(row.stock), MAX_CART_QUANTITY)),
        reviewCount: Number(row.reviewCount)
    };

    if (TYPES[type].hasAttributes) {
        product.category = row.category;
        product.taste = row.taste;
        product.recipient = row.recipient;
        product.isVegetarian = row.isVegetarian === null
            ? null
            : Boolean(row.isVegetarian);
        product.shelfLifeDays = row.shelfLifeDays;
    } else {
        product.size = row.size;
        product.theme = row.theme;
    }

    if (type === "combo") {
        product.discountPercent = row.discountPercent === null
            ? null
            : Number(row.discountPercent);
    }

    return product;
}

// ---------- Các hàm API ----------

// Danh sách sản phẩm: tìm kiếm, sắp xếp, lọc, phân trang
async function listProducts(query) {
    const type = getType(query.type);
    const conf = TYPES[type];
    const sorts = getSorts(conf);

    const sortKey = readText(query.sort) || "default";

    if (!sorts[sortKey]) {
        throw new ValidationError(
            `sort phải là một trong: ${Object.keys(sorts).join(", ")}`
        );
    }

    const page = readPositiveInt(query.page, "page", 1, 100000);
    const limit = readPositiveInt(
        query.limit,
        "limit",
        DEFAULT_LIMIT,
        MAX_LIMIT
    );

    const { where, params } = buildFilters(type, query);
    const whereSql = where.length > 0
        ? `WHERE ${where.join(" AND ")}`
        : "";

    const pool = getPool();

    const [[countRow]] = await pool.query(
        `SELECT COUNT(*) AS total FROM ${conf.table} t ${whereSql}`,
        params
    );

    const [rows] = await pool.query(
        `
        SELECT ${selectColumns(conf)}
        FROM ${conf.table} t
        ${ratingJoin(conf)}
        ${whereSql}
        ORDER BY ${sorts[sortKey]}${sortKey === "default" ? "" : `, t.${conf.idCol} ASC`}
        LIMIT ? OFFSET ?
        `,
        [...params, limit, (page - 1) * limit]
    );

    const total = Number(countRow.total);

    return {
        items: rows.map((row) => mapRow(type, row)),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
}

// Các giá trị có thể chọn trong bộ lọc (để website dựng ô lọc từ MySQL)
async function getFilterOptions(query) {
    const type = getType(query.type);
    const conf = TYPES[type];
    const pool = getPool();

    const baseSql = conf.baseWhere.length > 0
        ? `WHERE ${conf.baseWhere.join(" AND ")}`
        : "";
    const notNull = (column) => `${baseSql}${baseSql ? " AND" : "WHERE"} t.${column} IS NOT NULL`;

    async function distinct(column) {
        const [rows] = await pool.query(
            `SELECT DISTINCT t.${column} AS value
             FROM ${conf.table} t
             ${notNull(column)}
             ORDER BY t.${column}`
        );

        return rows.map((row) => row.value);
    }

    const [[range]] = await pool.query(
        `SELECT MIN(t.price) AS minPrice, MAX(t.price) AS maxPrice
         FROM ${conf.table} t ${baseSql}`
    );

    const options = {
        type,
        price: {
            min: range.minPrice === null ? null : Number(range.minPrice),
            max: range.maxPrice === null ? null : Number(range.maxPrice)
        }
    };

    if (conf.hasAttributes) {
        options.category = await distinct("category");
        options.taste = await distinct("taste");
        options.recipient = await distinct("recipient");

        const [[shelf]] = await pool.query(
            `SELECT
                MIN(t.shelf_life_days) AS minDays,
                MAX(t.shelf_life_days) AS maxDays
             FROM ${conf.table} t ${baseSql}`
        );

        options.shelfLifeDays = {
            min: shelf.minDays,
            max: shelf.maxDays
        };
    } else {
        options.size = await distinct("size");
        options.theme = await distinct("theme");
    }

    return options;
}

// Sản phẩm liên quan: cùng loại, ưu tiên cùng danh mục, rồi đến điểm đánh giá cao
async function getRelatedProducts(pool, type, row) {
    const conf = TYPES[type];
    const where = [...conf.baseWhere, `t.${conf.idCol} <> ?`];
    const params = [row.id];
    let sameCategoryFirst = "";

    if (conf.hasAttributes && row.category) {
        sameCategoryFirst = "(t.category = ?) DESC, ";
        params.push(row.category);
    }

    const [rows] = await pool.query(
        `
        SELECT ${selectColumns(conf)}
        FROM ${conf.table} t
        ${ratingJoin(conf)}
        WHERE ${where.join(" AND ")}
        ORDER BY ${sameCategoryFirst}COALESCE(r.avg_rating, 0) DESC, t.${conf.idCol} ASC
        LIMIT ${RELATED_LIMIT}
        `,
        params
    );

    return rows.map((related) => mapRow(type, related));
}

// Chi tiết một sản phẩm theo mã (SP-001, TH-001, CB-001, GB-001)
async function getProductByCode(rawCode) {
    const code = readText(rawCode);

    if (!code || code.length > 30) {
        return null;
    }

    const pool = getPool();

    for (const type of Object.keys(TYPES)) {
        const conf = TYPES[type];
        const where = [...conf.baseWhere, `t.${conf.codeCol} = ?`];

        const [rows] = await pool.query(
            `
            SELECT ${selectColumns(conf)}
            FROM ${conf.table} t
            ${ratingJoin(conf)}
            WHERE ${where.join(" AND ")}
            LIMIT 1
            `,
            [code]
        );

        if (rows.length === 0) {
            continue;
        }

        const product = mapRow(type, rows[0]);
        const id = rows[0].id;

        // Combo gồm những món lẻ nào
        if (type === "combo") {
            const [parts] = await pool.query(
                `SELECT p.product_code AS code, p.name, p.price, p.stock,
                        p.image_url AS imageUrl, cp.quantity
                 FROM Combo_Products cp
                 JOIN Products p ON p.product_id = cp.product_id
                 WHERE cp.combo_id = ?
                 ORDER BY p.product_id`,
                [id]
            );

            product.components = parts.map((part) => ({
                code: part.code,
                name: part.name,
                price: Number(part.price),
                stock: Number(part.stock),
                imageUrl: part.imageUrl,
                quantity: part.quantity
            }));
        }

        // Hộp quà gồm những món lẻ hoặc combo nào
        if (type === "box") {
            const [parts] = await pool.query(
                `SELECT
                    gi.quantity,
                    p.product_code AS productCode, p.name AS productName,
                    p.price AS productPrice,
                    c.combo_code AS comboCode, c.name AS comboName,
                    c.price AS comboPrice
                 FROM GiftBox_Items gi
                 LEFT JOIN Products p ON p.product_id = gi.product_id
                 LEFT JOIN Combos c ON c.combo_id = gi.combo_id
                 WHERE gi.giftbox_id = ?
                 ORDER BY gi.giftbox_item_id`,
                [id]
            );

            product.contents = parts.map((part) => {
                const isCombo = part.comboCode !== null;

                return {
                    kind: isCombo ? "combo" : "item",
                    code: isCombo ? part.comboCode : part.productCode,
                    name: isCombo ? part.comboName : part.productName,
                    price: Number(
                        isCombo ? part.comboPrice : part.productPrice
                    ),
                    quantity: part.quantity
                };
            });
        }

        // Đánh giá mới nhất (thiệp và món lẻ cùng dùng cột product_id)
        const [reviews] = await pool.query(
            `SELECT rv.review_id AS id, u.full_name AS userName,
                    rv.rating, rv.comment, rv.created_at AS createdAt
             FROM Reviews rv
             JOIN Users u ON u.user_id = rv.user_id
             WHERE rv.${conf.idCol} = ?
             ORDER BY rv.created_at DESC
             LIMIT 10`,
            [id]
        );

        product.reviews = reviews;
        product.related = await getRelatedProducts(pool, type, rows[0]);

        return product;
    }

    return null;
}

module.exports = {
    ValidationError,
    listProducts,
    getFilterOptions,
    getProductByCode
};
