const { getPool } = require("../../db");

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 100;
const MAX_COMPONENTS = 12;

// Lỗi nghiệp vụ của trang Admin (mã HTTP, mã lỗi, câu báo cho người dùng)
class AdminError extends Error {
    constructor(status, code, message, detail, extra = {}) {
        super(message);
        this.name = "AdminError";
        this.status = status;
        this.code = code;
        this.detail = detail;
        this.extra = extra;
    }
}

// Mỗi loại sản phẩm tương ứng một bảng. Thiệp nằm trong Products với category = 'Thiệp'.
const TYPES = {
    item: {
        table: "Products",
        idCol: "product_id",
        codeCol: "product_code",
        prefix: "SP",
        scope: "(category IS NULL OR category <> 'Thiệp')",
        label: "món lẻ"
    },
    card: {
        table: "Products",
        idCol: "product_id",
        codeCol: "product_code",
        prefix: "TH",
        scope: "category = 'Thiệp'",
        label: "thiệp"
    },
    combo: {
        table: "Combos",
        idCol: "combo_id",
        codeCol: "combo_code",
        prefix: "CB",
        scope: "",
        label: "combo"
    },
    box: {
        table: "GiftBoxes",
        idCol: "giftbox_id",
        codeCol: "box_code",
        prefix: "GB",
        scope: "",
        label: "mẫu hộp"
    }
};

const CARD_CATEGORY = "Thiệp";

// ---------- Kiểm tra database đã chạy admin-products.sql chưa ----------

let featureCache = null;

async function getFeatures(pool) {
    if (featureCache) {
        return featureCache;
    }

    const [columns] = await pool.query(
        `SELECT TABLE_NAME AS tableName, COLUMN_NAME AS columnName
         FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE()
           AND TABLE_NAME IN ('GiftBoxes', 'Combo_Products', 'Combos')`
    );
    const [tables] = await pool.query(
        `SELECT TABLE_NAME AS tableName
         FROM information_schema.TABLES
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'Categories'`
    );

    const has = (table, column) => columns.some(
        (item) => item.tableName === table && item.columnName === column
    );

    const features = {
        categories: tables.length > 0,
        boxActive: has("GiftBoxes", "is_active"),
        // Cột vị trí Showcase là tùy chọn (có sau khi chạy showcase-migration.sql)
        slots: has("Combo_Products", "slot_col") &&
            has("Combo_Products", "slot_row") &&
            has("Combos", "slot_cols") &&
            has("Combos", "slot_rows")
    };

    if (!features.categories || !features.boxActive) {
        throw new AdminError(
            503,
            "MIGRATION_REQUIRED",
            "Database migration required",
            "Cần chạy file server/db/admin-products.sql trong MySQL Workbench trước."
        );
    }

    featureCache = features;

    return features;
}

// ---------- Đọc và kiểm tra dữ liệu gửi lên ----------

function invalid(fields) {
    return new AdminError(
        400,
        "INVALID_INPUT",
        "Invalid product data",
        "Dữ liệu chưa hợp lệ, vui lòng kiểm tra lại các ô được đánh dấu.",
        { fields }
    );
}

function readType(value) {
    const type = String(value ?? "").trim();

    if (!TYPES[type]) {
        throw new AdminError(
            400,
            "INVALID_INPUT",
            "Invalid product type",
            "type phải là một trong: item, card, combo, box.",
            { fields: { type: "Loại sản phẩm không hợp lệ." } }
        );
    }

    return type;
}

function readPositiveInt(value, name, fallback, max) {
    if (value === undefined || value === null || value === "") {
        return fallback;
    }

    const number = Number(value);

    if (!Number.isInteger(number) || number < 1) {
        throw new AdminError(
            400,
            "INVALID_INPUT",
            `Invalid ${name}`,
            `${name} phải là số nguyên từ 1 trở lên.`
        );
    }

    return Math.min(number, max);
}

function readFlag(value) {
    if (value === true || value === "true" || value === 1 || value === "1") {
        return true;
    }

    if (value === false || value === "false" || value === 0 || value === "0") {
        return false;
    }

    return null;
}

// Gom các lỗi theo từng ô để giao diện đánh dấu đúng chỗ
function parseInput(type, input) {
    const conf = TYPES[type];
    const src = input && typeof input === "object" ? input : {};
    const errors = {};
    const data = {};

    function readText(key, label, max, required) {
        const raw = src[key];
        const value = raw === undefined || raw === null
            ? ""
            : String(raw).trim();

        if (!value) {
            if (required) {
                errors[key] = `${label} không được để trống.`;
            }

            return null;
        }

        if (value.length > max) {
            errors[key] = `${label} tối đa ${max} ký tự.`;

            return null;
        }

        return value;
    }

    function readNumber(key, label, options) {
        const raw = src[key];

        if (raw === undefined || raw === null || raw === "") {
            if (options.required) {
                errors[key] = `${label} không được để trống.`;
            }

            return null;
        }

        const number = Number(raw);

        if (!Number.isFinite(number)) {
            errors[key] = `${label} phải là số.`;

            return null;
        }

        if (options.integer && !Number.isInteger(number)) {
            errors[key] = `${label} phải là số nguyên.`;

            return null;
        }

        if (number < options.min || number > options.max) {
            errors[key] = `${label} phải từ ${options.min} đến ${options.max}.`;

            return null;
        }

        return number;
    }

    // Mã sản phẩm: không nhập thì hệ thống tự sinh (SP-021, CB-014...)
    const code = readText("code", "Mã sản phẩm", 30, false);

    if (code) {
        const upper = code.toUpperCase();

        if (!new RegExp(`^${conf.prefix}-\\d{3,6}$`).test(upper)) {
            errors.code = `Mã phải có dạng ${conf.prefix}-001.`;
        } else {
            data.code = upper;
        }
    }

    data.name = readText("name", "Tên", 100, true);
    data.description = readText("description", "Mô tả", 255, false);
    data.price = readNumber("price", "Giá", {
        min: 0,
        max: 1000000000,
        integer: true,
        required: true
    });
    data.stock = readNumber("stock", "Tồn kho", {
        min: 0,
        max: 1000000,
        integer: true,
        required: true
    });

    const imageUrl = readText("imageUrl", "Đường dẫn ảnh", 255, false);

    if (imageUrl && /^[a-z][a-z0-9+.-]*:/i.test(imageUrl) && !/^https?:\/\//i.test(imageUrl)) {
        errors.imageUrl = "Đường dẫn ảnh chỉ nhận http, https hoặc đường dẫn trong website.";
    } else {
        data.imageUrl = imageUrl;
    }

    const active = readFlag(src.isActive);

    data.isActive = active === null ? true : active;

    if (type === "card") {
        data.category = CARD_CATEGORY;
    } else if (type !== "box") {
        data.category = readText("category", "Danh mục", 50, true);

        if (data.category && data.category.toLowerCase() === CARD_CATEGORY.toLowerCase()) {
            errors.category = "Danh mục 'Thiệp' chỉ dành cho thiệp.";
        }
    }

    if (type === "item" || type === "card" || type === "combo") {
        data.taste = readText("taste", "Vị", 30, false);
        data.recipient = readText("recipient", "Đối tượng tặng", 30, false);
        data.isVegetarian = readFlag(src.isVegetarian);
        data.shelfLifeDays = readNumber("shelfLifeDays", "Hạn dùng (ngày)", {
            min: 1,
            max: 3650,
            integer: true,
            required: false
        });
    }

    if (type === "combo") {
        data.discountPercent = readNumber("discountPercent", "Giảm giá (%)", {
            min: 0,
            max: 100,
            integer: false,
            required: false
        });

        if (src.components !== undefined) {
            data.components = parseComponents(src.components, errors);
        }
    }

    if (type === "box") {
        data.size = readText("size", "Kích thước", 20, false);
        data.theme = readText("theme", "Chủ đề", 50, false);
    }

    if (Object.keys(errors).length > 0) {
        throw invalid(errors);
    }

    return data;
}

function parseComponents(raw, errors) {
    if (!Array.isArray(raw) || raw.length < 1 || raw.length > MAX_COMPONENTS) {
        errors.components = `Combo cần từ 1 đến ${MAX_COMPONENTS} thành phần.`;

        return null;
    }

    const seen = new Set();
    const list = [];

    for (const entry of raw) {
        const productCode = String(entry && entry.productCode || "").trim().toUpperCase();
        const quantity = Number(entry && entry.quantity);

        if (!productCode || !Number.isInteger(quantity) || quantity < 1 || quantity > 20) {
            errors.components = "Mỗi thành phần cần chọn món và số lượng từ 1 đến 20.";

            return null;
        }

        if (seen.has(productCode)) {
            errors.components = `Món ${productCode} bị chọn hai lần.`;

            return null;
        }

        seen.add(productCode);
        list.push({ productCode, quantity });
    }

    return list;
}

// ---------- Truy vấn dùng chung ----------

function selectColumns(type) {
    const common = [
        `${TYPES[type].idCol} AS id`,
        `${TYPES[type].codeCol} AS code`,
        "name",
        "description",
        "price",
        "stock",
        "image_url AS imageUrl",
        "is_active AS isActive"
    ];

    if (type === "box") {
        return [...common, "size", "theme"].join(", ");
    }

    const attributes = [
        "category",
        "taste",
        "recipient",
        "is_vegetarian AS isVegetarian",
        "shelf_life_days AS shelfLifeDays"
    ];

    if (type === "combo") {
        return [...common, ...attributes, "discount_percent AS discountPercent"].join(", ");
    }

    return [...common, ...attributes].join(", ");
}

function mapRow(type, row) {
    const product = {
        id: row.id,
        code: row.code,
        type,
        name: row.name,
        description: row.description,
        price: Number(row.price),
        stock: Number(row.stock),
        imageUrl: row.imageUrl,
        isActive: Boolean(row.isActive)
    };

    if (type === "box") {
        product.size = row.size;
        product.theme = row.theme;

        return product;
    }

    product.category = row.category;
    product.taste = row.taste;
    product.recipient = row.recipient;
    product.isVegetarian = row.isVegetarian === null || row.isVegetarian === undefined
        ? null
        : Boolean(row.isVegetarian);
    product.shelfLifeDays = row.shelfLifeDays;

    if (type === "combo") {
        product.discountPercent = row.discountPercent === null || row.discountPercent === undefined
            ? null
            : Number(row.discountPercent);
    }

    return product;
}

// Tìm theo mã ở cả 4 loại (kể cả sản phẩm đang bị ẩn). forUpdate khóa dòng khi sửa.
async function findByCode(connection, code, forUpdate) {
    for (const type of Object.keys(TYPES)) {
        const conf = TYPES[type];
        const where = [`${conf.codeCol} = ?`];

        if (conf.scope) {
            where.push(conf.scope);
        }

        const [rows] = await connection.query(
            `SELECT ${selectColumns(type)} FROM ${conf.table}
             WHERE ${where.join(" AND ")} LIMIT 1 ${forUpdate ? "FOR UPDATE" : ""}`,
            [code]
        );

        if (rows.length > 0) {
            return { type, row: rows[0] };
        }
    }

    return null;
}

async function countReferences(connection, type, id) {
    const column = TYPES[type].idCol;
    const count = async (sql) => {
        const [[row]] = await connection.query(sql, [id]);

        return Number(row.total);
    };

    const references = {
        orders: await count(`SELECT COUNT(*) AS total FROM Order_Items WHERE ${column} = ?`),
        carts: await count(`SELECT COUNT(*) AS total FROM Cart_Items WHERE ${column} = ?`),
        reviews: await count(`SELECT COUNT(*) AS total FROM Reviews WHERE ${column} = ?`),
        inCombos: 0,
        inBoxes: 0
    };

    if (type === "item" || type === "card") {
        references.inCombos = await count(
            "SELECT COUNT(*) AS total FROM Combo_Products WHERE product_id = ?"
        );
        references.inBoxes = await count(
            "SELECT COUNT(*) AS total FROM GiftBox_Items WHERE product_id = ?"
        );
    }

    if (type === "combo") {
        references.inBoxes = await count(
            "SELECT COUNT(*) AS total FROM GiftBox_Items WHERE combo_id = ?"
        );
    }

    return references;
}

function isReferenced(references) {
    return Object.values(references).some((value) => value > 0);
}

// Lưới ô của combo theo số thành phần (cùng quy tắc với dữ liệu Showcase)
function gridFor(count) {
    if (count <= 3) return [3, 1];
    if (count === 4) return [2, 2];
    if (count <= 6) return [3, 2];
    if (count <= 9) return [3, 3];

    return [4, 3];
}

async function assertCategory(connection, name, current) {
    if (!name || name === current) {
        return;
    }

    const [rows] = await connection.query(
        "SELECT is_active AS isActive FROM Categories WHERE name = ? LIMIT 1",
        [name]
    );

    if (rows.length === 0) {
        throw invalid({ category: "Danh mục không tồn tại. Hãy tạo danh mục trước." });
    }

    if (!rows[0].isActive) {
        throw invalid({ category: "Danh mục này đang bị ẩn." });
    }
}

async function resolveComponents(connection, list) {
    const codes = list.map((entry) => entry.productCode);
    const [rows] = await connection.query(
        `SELECT product_id AS id, product_code AS code FROM Products
         WHERE product_code IN (?) AND (category IS NULL OR category <> 'Thiệp')`,
        [codes]
    );
    const byCode = new Map(rows.map((row) => [row.code, row.id]));
    const missing = codes.filter((code) => !byCode.has(code));

    if (missing.length > 0) {
        throw invalid({ components: `Không tìm thấy món lẻ: ${missing.join(", ")}.` });
    }

    return list.map((entry) => ({
        productId: byCode.get(entry.productCode),
        quantity: entry.quantity
    }));
}

// Thay toàn bộ thành phần của combo và xếp lại vị trí các ô
async function writeComponents(connection, features, comboId, components) {
    await connection.query("DELETE FROM Combo_Products WHERE combo_id = ?", [comboId]);

    const [cols, rows] = gridFor(components.length);

    for (let index = 0; index < components.length; index += 1) {
        const item = components[index];

        if (features.slots) {
            await connection.query(
                `INSERT INTO Combo_Products
                    (combo_id, product_id, quantity, slot_col, slot_row)
                 VALUES (?, ?, ?, ?, ?)`,
                [comboId, item.productId, item.quantity,
                    (index % cols) + 1, Math.floor(index / cols) + 1]
            );
        } else {
            await connection.query(
                `INSERT INTO Combo_Products (combo_id, product_id, quantity)
                 VALUES (?, ?, ?)`,
                [comboId, item.productId, item.quantity]
            );
        }
    }

    if (features.slots) {
        await connection.query(
            "UPDATE Combos SET slot_cols = ?, slot_rows = ? WHERE combo_id = ?",
            [cols, rows, comboId]
        );
    }
}

// Mã kế tiếp theo loại: SP-020 -> SP-021
async function nextCode(connection, type) {
    const conf = TYPES[type];
    const [[row]] = await connection.query(
        `SELECT COALESCE(MAX(CAST(SUBSTRING(${conf.codeCol}, ?) AS UNSIGNED)), 0) AS maxNumber
         FROM ${conf.table} WHERE ${conf.codeCol} LIKE ?`,
        [conf.prefix.length + 2, `${conf.prefix}-%`]
    );

    return `${conf.prefix}-${String(Number(row.maxNumber) + 1).padStart(3, "0")}`;
}

function insertSql(type) {
    if (type === "combo") {
        return {
            sql: `INSERT INTO Combos
                    (combo_code, name, description, price, discount_percent, image_url,
                     is_active, stock, category, taste, recipient, is_vegetarian, shelf_life_days)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            values: (code, d) => [code, d.name, d.description, d.price, d.discountPercent,
                d.imageUrl, d.isActive, d.stock, d.category, d.taste, d.recipient,
                d.isVegetarian, d.shelfLifeDays]
        };
    }

    if (type === "box") {
        return {
            sql: `INSERT INTO GiftBoxes
                    (box_code, name, description, price, size, theme, image_url, stock, is_active)
                  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            values: (code, d) => [code, d.name, d.description, d.price, d.size, d.theme,
                d.imageUrl, d.stock, d.isActive]
        };
    }

    return {
        sql: `INSERT INTO Products
                (product_code, name, description, price, stock, category, image_url,
                 is_active, taste, recipient, is_vegetarian, shelf_life_days)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        values: (code, d) => [code, d.name, d.description, d.price, d.stock, d.category,
            d.imageUrl, d.isActive, d.taste, d.recipient, d.isVegetarian, d.shelfLifeDays]
    };
}

function updateSql(type) {
    if (type === "combo") {
        return {
            sql: `UPDATE Combos SET name = ?, description = ?, price = ?, discount_percent = ?,
                    image_url = ?, is_active = ?, stock = ?, category = ?, taste = ?,
                    recipient = ?, is_vegetarian = ?, shelf_life_days = ?
                  WHERE combo_id = ?`,
            values: (d, id) => [d.name, d.description, d.price, d.discountPercent,
                d.imageUrl, d.isActive, d.stock, d.category, d.taste, d.recipient,
                d.isVegetarian, d.shelfLifeDays, id]
        };
    }

    if (type === "box") {
        return {
            sql: `UPDATE GiftBoxes SET name = ?, description = ?, price = ?, size = ?, theme = ?,
                    image_url = ?, stock = ?, is_active = ?
                  WHERE giftbox_id = ?`,
            values: (d, id) => [d.name, d.description, d.price, d.size, d.theme,
                d.imageUrl, d.stock, d.isActive, id]
        };
    }

    return {
        sql: `UPDATE Products SET name = ?, description = ?, price = ?, stock = ?, category = ?,
                image_url = ?, is_active = ?, taste = ?, recipient = ?, is_vegetarian = ?,
                shelf_life_days = ?
              WHERE product_id = ?`,
        values: (d, id) => [d.name, d.description, d.price, d.stock, d.category,
            d.imageUrl, d.isActive, d.taste, d.recipient, d.isVegetarian,
            d.shelfLifeDays, id]
    };
}

async function withTransaction(work) {
    const connection = await getPool().getConnection();

    try {
        await connection.beginTransaction();

        const result = await work(connection);

        await connection.commit();

        return result;
    } catch (error) {
        await connection.rollback();

        throw error;
    } finally {
        connection.release();
    }
}

// Chi tiết đầy đủ để đổ vào form Sửa: thành phần, nội dung hộp, số chỗ đang dùng
async function loadDetail(connection, found) {
    const { type, row } = found;
    const product = mapRow(type, row);

    product.references = await countReferences(connection, type, product.id);

    if (type === "combo") {
        const [parts] = await connection.query(
            `SELECT p.product_code AS code, p.name, p.price, p.stock, cp.quantity
             FROM Combo_Products cp
             JOIN Products p ON p.product_id = cp.product_id
             WHERE cp.combo_id = ?
             ORDER BY cp.slot_row, cp.slot_col, p.product_id`,
            [product.id]
        ).catch(async () => connection.query(
            `SELECT p.product_code AS code, p.name, p.price, p.stock, cp.quantity
             FROM Combo_Products cp
             JOIN Products p ON p.product_id = cp.product_id
             WHERE cp.combo_id = ?
             ORDER BY p.product_id`,
            [product.id]
        ));

        product.components = parts.map((part) => ({
            productCode: part.code,
            name: part.name,
            price: Number(part.price),
            stock: Number(part.stock),
            quantity: part.quantity
        }));
    }

    if (type === "box") {
        const [parts] = await connection.query(
            `SELECT gi.quantity,
                    p.product_code AS productCode, p.name AS productName,
                    c.combo_code AS comboCode, c.name AS comboName
             FROM GiftBox_Items gi
             LEFT JOIN Products p ON p.product_id = gi.product_id
             LEFT JOIN Combos c ON c.combo_id = gi.combo_id
             WHERE gi.giftbox_id = ?
             ORDER BY gi.giftbox_item_id`,
            [product.id]
        );

        product.contents = parts.map((part) => ({
            code: part.comboCode || part.productCode,
            name: part.comboName || part.productName,
            kind: part.comboCode ? "combo" : "item",
            quantity: part.quantity
        }));
    }

    return product;
}

// ---------- Các hàm cho API ----------

// Danh sách (gồm cả sản phẩm đang ẩn): lọc theo loại, trạng thái, danh mục, từ khóa
async function listProducts(query) {
    const pool = getPool();

    await getFeatures(pool);

    const type = readType(query.type);
    const conf = TYPES[type];
    const where = conf.scope ? [conf.scope] : [];
    const params = [];

    const status = String(query.status ?? "all");

    if (status === "active") {
        where.push("is_active = TRUE");
    } else if (status === "hidden") {
        where.push("is_active = FALSE");
    } else if (status !== "all") {
        throw new AdminError(
            400,
            "INVALID_INPUT",
            "Invalid status",
            "status phải là all, active hoặc hidden."
        );
    }

    const keyword = String(query.q ?? "").trim().slice(0, 100);

    if (keyword) {
        where.push(`(name LIKE ? OR ${conf.codeCol} LIKE ?)`);
        const like = `%${keyword.replace(/[\\%_]/g, "\\$&")}%`;

        params.push(like, like);
    }

    const category = String(query.category ?? "").trim();

    if (category && type !== "box") {
        where.push("category = ?");
        params.push(category);
    }

    const page = readPositiveInt(query.page, "page", 1, 100000);
    const limit = readPositiveInt(query.limit, "limit", DEFAULT_LIMIT, MAX_LIMIT);
    const whereSql = where.length > 0 ? `WHERE ${where.join(" AND ")}` : "";

    const [[countRow]] = await pool.query(
        `SELECT COUNT(*) AS total FROM ${conf.table} ${whereSql}`,
        params
    );
    const [rows] = await pool.query(
        `SELECT ${selectColumns(type)} FROM ${conf.table} ${whereSql}
         ORDER BY ${conf.idCol} DESC LIMIT ? OFFSET ?`,
        [...params, limit, (page - 1) * limit]
    );

    const total = Number(countRow.total);

    return {
        items: rows.map((row) => mapRow(type, row)),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) }
    };
}

async function getProduct(rawCode) {
    const pool = getPool();

    await getFeatures(pool);

    const code = String(rawCode ?? "").trim().toUpperCase();
    const found = code ? await findByCode(pool, code, false) : null;

    if (!found) {
        throw new AdminError(
            404,
            "PRODUCT_NOT_FOUND",
            "Product not found",
            "Không tìm thấy sản phẩm."
        );
    }

    return loadDetail(pool, found);
}

async function createProduct(input) {
    const type = readType(input && input.type);
    const data = parseInput(type, input);
    const pool = getPool();
    const features = await getFeatures(pool);

    if (type === "combo" && !data.components) {
        throw invalid({ components: "Combo cần ít nhất 1 thành phần." });
    }

    const code = await withTransaction(async (connection) => {
        if (type !== "box") {
            await assertCategory(connection, data.category, null);
        }

        const components = type === "combo"
            ? await resolveComponents(connection, data.components)
            : null;
        const statement = insertSql(type);

        let attempts = 0;
        let created = null;

        while (!created) {
            attempts += 1;

            const newCode = data.code || await nextCode(connection, type);

            try {
                const [result] = await connection.query(
                    statement.sql,
                    statement.values(newCode, data)
                );

                created = { code: newCode, id: result.insertId };
            } catch (error) {
                if (error.code !== "ER_DUP_ENTRY") {
                    throw error;
                }

                if (data.code) {
                    throw new AdminError(
                        409,
                        "CODE_EXISTS",
                        "Product code already exists",
                        `Mã ${data.code} đã tồn tại.`,
                        { fields: { code: "Mã này đã tồn tại." } }
                    );
                }

                if (attempts >= 3) {
                    throw error;
                }
            }
        }

        if (components) {
            await writeComponents(connection, features, created.id, components);
        }

        return created.code;
    });

    return getProduct(code);
}

async function updateProduct(rawCode, input) {
    const pool = getPool();
    const features = await getFeatures(pool);
    const code = String(rawCode ?? "").trim().toUpperCase();

    await withTransaction(async (connection) => {
        const found = code ? await findByCode(connection, code, true) : null;

        if (!found) {
            throw new AdminError(
                404,
                "PRODUCT_NOT_FOUND",
                "Product not found",
                "Không tìm thấy sản phẩm."
            );
        }

        const { type, row } = found;
        const data = parseInput(type, { ...input, code: undefined });

        if (type !== "box") {
            await assertCategory(connection, data.category, row.category);
        }

        const statement = updateSql(type);

        await connection.query(statement.sql, statement.values(data, row.id));

        if (type === "combo" && data.components) {
            const components = await resolveComponents(connection, data.components);

            await writeComponents(connection, features, row.id, components);
        }
    });

    return getProduct(code);
}

// Ẩn (ngừng bán) hoặc hiện lại. Dữ liệu đơn hàng, giỏ hàng, đánh giá giữ nguyên.
async function setStatus(rawCode, rawActive) {
    const pool = getPool();

    await getFeatures(pool);

    const active = readFlag(rawActive);

    if (active === null) {
        throw invalid({ isActive: "isActive chỉ nhận true hoặc false." });
    }

    const code = String(rawCode ?? "").trim().toUpperCase();

    await withTransaction(async (connection) => {
        const found = code ? await findByCode(connection, code, true) : null;

        if (!found) {
            throw new AdminError(
                404,
                "PRODUCT_NOT_FOUND",
                "Product not found",
                "Không tìm thấy sản phẩm."
            );
        }

        const conf = TYPES[found.type];

        await connection.query(
            `UPDATE ${conf.table} SET is_active = ? WHERE ${conf.idCol} = ?`,
            [active, found.row.id]
        );
    });

    return getProduct(code);
}

// Xóa hẳn chỉ khi chưa dính tới đơn hàng, giỏ hàng, đánh giá, combo hay hộp quà
async function deleteProduct(rawCode) {
    const code = String(rawCode ?? "").trim().toUpperCase();
    const pool = getPool();

    await getFeatures(pool);

    return withTransaction(async (connection) => {
        const found = code ? await findByCode(connection, code, true) : null;

        if (!found) {
            throw new AdminError(
                404,
                "PRODUCT_NOT_FOUND",
                "Product not found",
                "Không tìm thấy sản phẩm."
            );
        }

        const references = await countReferences(connection, found.type, found.row.id);

        if (isReferenced(references)) {
            throw new AdminError(
                409,
                "PRODUCT_IN_USE",
                "Product is referenced by other data",
                "Sản phẩm đã xuất hiện trong đơn hàng, giỏ hàng, đánh giá, combo hoặc hộp quà nên không thể xóa. Hãy dùng chức năng Ẩn.",
                { references }
            );
        }

        const conf = TYPES[found.type];

        try {
            await connection.query(
                `DELETE FROM ${conf.table} WHERE ${conf.idCol} = ?`,
                [found.row.id]
            );
        } catch (error) {
            if (error.code === "ER_ROW_IS_REFERENCED_2") {
                throw new AdminError(
                    409,
                    "PRODUCT_IN_USE",
                    "Product is referenced by other data",
                    "Sản phẩm đang được dữ liệu khác sử dụng nên không thể xóa. Hãy dùng chức năng Ẩn.",
                    { references }
                );
            }

            throw error;
        }

        return { code, deleted: true };
    });
}

module.exports = {
    AdminError,
    TYPES,
    gridFor,
    parseInput,
    listProducts,
    getProduct,
    createProduct,
    updateProduct,
    setStatus,
    deleteProduct
};