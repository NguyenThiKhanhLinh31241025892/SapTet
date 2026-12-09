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

// =====================================================================
// METADATA SHOWCASE 2D / 3D (Tận dụng Product API GET /api/products/:code)
// =====================================================================

const BOX_SHOWCASE_SPECS = {
    "GB-001": {
        openImageUrl: "/images/giftboxes/g01-open.png",
        shape: "rectangular_lid_box",
        dimensions: { widthCm: 28, heightCm: 9, depthCm: 22, canvasWidth: 560, canvasHeight: 440, capacity: 4 },
        colors: { primary: "#B50500", secondary: "#D4A045", accent: "#FFF6E5", lining: "#F7E7CE" },
        textures: {
            outer: "/images/textures/box-red-silk.png",
            inner: "/images/textures/box-cream-paper.png",
            lid: "/images/textures/box-gold-foil.png"
        },
        slots: [
            { slotIndex: 0, label: "Ngăn trái trên", position: { x: -6.5, y: 0.5, z: -4.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 1, label: "Ngăn phải trên", position: { x: 6.5, y: 0.5, z: -4.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 2, label: "Ngăn trái dưới", position: { x: -6.5, y: 0.5, z: 4.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 3, label: "Ngăn phải dưới", position: { x: 6.5, y: 0.5, z: 4.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 }
        ]
    },
    "GB-002": {
        openImageUrl: "/images/giftboxes/g02-open.png",
        shape: "double_door_luxury_box",
        dimensions: { widthCm: 34, heightCm: 11, depthCm: 26, canvasWidth: 680, canvasHeight: 520, capacity: 6 },
        colors: { primary: "#8B110B", secondary: "#C8A15A", accent: "#FFFDF8", lining: "#F3DFC1" },
        textures: {
            outer: "/images/textures/box-royal-lacquer.png",
            inner: "/images/textures/box-velvet-cream.png",
            lid: "/images/textures/box-dragon-emboss.png"
        },
        slots: [
            { slotIndex: 0, label: "Ô 1", position: { x: -10, y: 0.5, z: -5.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 1, label: "Ô 2", position: { x: 0, y: 0.5, z: -5.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 2, label: "Ô 3", position: { x: 10, y: 0.5, z: -5.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 3, label: "Ô 4", position: { x: -10, y: 0.5, z: 5.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 4, label: "Ô 5", position: { x: 0, y: 0.5, z: 5.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 5, label: "Ô 6", position: { x: 10, y: 0.5, z: 5.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 }
        ]
    },
    "GB-003": {
        openImageUrl: "/images/giftboxes/g03-open.png",
        shape: "two_tier_family_chest",
        dimensions: { widthCm: 40, heightCm: 14, depthCm: 30, canvasWidth: 800, canvasHeight: 600, capacity: 8 },
        colors: { primary: "#A3160E", secondary: "#E0B462", accent: "#FFF4DE", lining: "#F6E3C5" },
        textures: {
            outer: "/images/textures/box-brocade-red.png",
            inner: "/images/textures/box-silk-gold.png",
            lid: "/images/textures/box-blossom-pattern.png"
        },
        slots: [
            { slotIndex: 0, label: "Ô 1", position: { x: -13.5, y: 0.6, z: -6.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 1, label: "Ô 2", position: { x: -4.5, y: 0.6, z: -6.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 2, label: "Ô 3", position: { x: 4.5, y: 0.6, z: -6.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 3, label: "Ô 4", position: { x: 13.5, y: 0.6, z: -6.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 4, label: "Ô 5", position: { x: -13.5, y: 0.6, z: 6.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 5, label: "Ô 6", position: { x: -4.5, y: 0.6, z: 6.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 6, label: "Ô 7", position: { x: 4.5, y: 0.6, z: 6.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 },
            { slotIndex: 7, label: "Ô 8", position: { x: 13.5, y: 0.6, z: 6.5 }, rotation: { x: 0, y: 0, z: 0 }, scale: 1 }
        ]
    }
};

// Suy xuất hình dạng, kích thước, màu & texture 3D cho từng món lẻ theo danh mục
function getItemVisualProfile(category, code) {
    const pngImageUrl = `/images/products/png/${String(code || "item").toLowerCase()}.png`;
    switch (category) {
        case "Trà & mật ong":
            return {
                pngImageUrl,
                shape: "cylinder_tin_can",
                dimensions: { widthCm: 8.5, heightCm: 14, depthCm: 8.5, widthPx: 110, heightPx: 165 },
                colors: { primary: "#2E5A44", secondary: "#D4A045", label: "#FFFDF8" },
                textureUrl: "/images/textures/item-tea-tin.png"
            };
        case "Hạt dinh dưỡng":
            return {
                pngImageUrl,
                shape: "octagonal_jar",
                dimensions: { widthCm: 9, heightCm: 12, depthCm: 9, widthPx: 120, heightPx: 150 },
                colors: { primary: "#8C4A27", secondary: "#E3B86B", label: "#FFF8EC" },
                textureUrl: "/images/textures/item-nut-jar.png"
            };
        case "Bánh kẹo":
            return {
                pngImageUrl,
                shape: "rectangular_tin_box",
                dimensions: { widthCm: 14, heightCm: 6.5, depthCm: 10, widthPx: 155, heightPx: 115 },
                colors: { primary: "#B50500", secondary: "#F0C775", label: "#FFFDF8" },
                textureUrl: "/images/textures/item-cookie-tin.png"
            };
        case "Trái cây sấy":
            return {
                pngImageUrl,
                shape: "standing_pouch",
                dimensions: { widthCm: 11, heightCm: 15, depthCm: 5.5, widthPx: 125, heightPx: 165 },
                colors: { primary: "#C86D2D", secondary: "#F4D58D", label: "#FFFDF8" },
                textureUrl: "/images/textures/item-dried-fruit-pouch.png"
            };
        case "Thiệp":
            return {
                pngImageUrl,
                shape: "flat_greeting_card",
                dimensions: { widthCm: 10, heightCm: 0.3, depthCm: 15, widthPx: 115, heightPx: 160 },
                colors: { primary: "#C91C14", secondary: "#E6BE6A", label: "#FFFDF8" },
                textureUrl: "/images/textures/item-tet-card.png"
            };
        default: // Mứt Tết & khác
            return {
                pngImageUrl,
                shape: "hexagonal_box",
                dimensions: { widthCm: 11, heightCm: 7, depthCm: 11, widthPx: 135, heightPx: 125 },
                colors: { primary: "#A81810", secondary: "#DFB15B", label: "#FFF9EE" },
                textureUrl: "/images/textures/item-mut-box.png"
            };
    }
}

// Bảng màu & kích thước 3D cho Combo theo chủ đề/danh mục
function getComboVisualProfile(product) {
    const count = Array.isArray(product.components) ? product.components.length : 3;
    const isLarge = count >= 5;
    const isMedium = count === 4;

    const paletteByCategory = {
        "Truyền thống": { primary: "#B50500", secondary: "#D4A045", accent: "#FFF6E5", lining: "#F6E4C8" },
        "Dinh dưỡng": { primary: "#7D2E1D", secondary: "#C8A15A", accent: "#FFFDF8", lining: "#F2DFC4" },
        "Quà biếu": { primary: "#8F110B", secondary: "#E0B663", accent: "#FFF9EE", lining: "#F5E2C3" },
        "Trà & mật ong": { primary: "#2B5440", secondary: "#D4A045", accent: "#FFFDF8", lining: "#EFE7D6" },
        "Chay": { primary: "#5D6B3C", secondary: "#D6AE60", accent: "#FFFDF8", lining: "#F2ECD9" }
    };

    return {
        shape: isLarge ? "large_rectangular_gift_box" : (isMedium ? "medium_square_gift_box" : "compact_rectangular_gift_box"),
        dimensions: isLarge
            ? { widthCm: 38, heightCm: 11, depthCm: 28 }
            : isMedium
                ? { widthCm: 32, heightCm: 10, depthCm: 26 }
                : { widthCm: 28, heightCm: 9, depthCm: 22 },
        colors: paletteByCategory[product.category] || paletteByCategory["Quà biếu"],
        textures: {
            boxOuter: "/images/textures/combo-box-outer.png",
            boxInner: "/images/textures/combo-box-inner.png",
            ribbon: "/images/textures/combo-ribbon-gold.png"
        }
    };
}

// Tính tọa độ 3D (x, y, z) tự động xếp đều các món lẻ vào trong lòng hộp Combo
function compute3DComponentPlacements(components, boxDimensions) {
    if (!Array.isArray(components) || components.length === 0) return [];

    const cols = components.length <= 2 ? components.length : (components.length <= 4 ? 2 : 3);
    const rows = Math.ceil(components.length / cols);
    const usableW = boxDimensions.widthCm * 0.72;
    const usableD = boxDimensions.depthCm * 0.72;
    const stepX = cols > 1 ? usableW / (cols - 1) : 0;
    const stepZ = rows > 1 ? usableD / (rows - 1) : 0;
    const startX = cols > 1 ? -usableW / 2 : 0;
    const startZ = rows > 1 ? -usableD / 2 : 0;

    return components.map((comp, idx) => {
        const col = idx % cols;
        const row = Math.floor(idx / cols);
        const visual = getItemVisualProfile(comp.category, comp.code);

        return {
            code: comp.code,
            name: comp.name,
            quantity: Number(comp.quantity) || 1,
            price: Number(comp.price) || 0,
            stock: Number(comp.stock) || 0,
            pngImageUrl: visual.pngImageUrl,
            shape: visual.shape,
            dimensions: {
                widthCm: visual.dimensions.widthCm,
                heightCm: visual.dimensions.heightCm,
                depthCm: visual.dimensions.depthCm
            },
            colors: visual.colors,
            textureUrl: visual.textureUrl,
            position: {
                x: Math.round((startX + col * stepX) * 100) / 100,
                y: 0.5,
                z: Math.round((startZ + row * stepZ) * 100) / 100
            },
            rotation: { x: 0, y: (idx % 2 === 0 ? 0 : 15), z: 0 },
            scale: 1
        };
    });
}

// Dựng payload Showcase 2D & 3D cho từng loại sản phẩm
function buildShowcaseMetadata(type, product) {
    if (type === "box") {
        const spec = BOX_SHOWCASE_SPECS[product.code] || BOX_SHOWCASE_SPECS["GB-001"];
        return {
            supportedModes: ["2d", "3d"],
            view2d: {
                boxCode: product.code,
                boxName: product.name,
                theme: product.theme,
                closedImageUrl: product.imageUrl,
                openImageUrl: spec.openImageUrl,
                dimensions: {
                    sizeLabel: product.size,
                    widthCm: spec.dimensions.widthCm,
                    heightCm: spec.dimensions.heightCm,
                    depthCm: spec.dimensions.depthCm,
                    canvasWidth: spec.dimensions.canvasWidth,
                    canvasHeight: spec.dimensions.canvasHeight,
                    capacity: spec.dimensions.capacity
                },
                pricing: {
                    price: product.price,
                    stock: product.stock,
                    inStock: product.inStock,
                    maxQuantity: product.maxQuantity
                },
                slots: spec.slots.map((s) => ({
                    slotIndex: s.slotIndex,
                    label: s.label
                })),
                presetContents: product.contents || []
            },
            view3d: {
                boxCode: product.code,
                boxName: product.name,
                shape: spec.shape,
                dimensions: {
                    widthCm: spec.dimensions.widthCm,
                    heightCm: spec.dimensions.heightCm,
                    depthCm: spec.dimensions.depthCm
                },
                colors: spec.colors,
                textures: spec.textures,
                slots: spec.slots
            }
        };
    }

    if (type === "combo") {
        const profile = getComboVisualProfile(product);
        const placedComponents = compute3DComponentPlacements(product.components || [], profile.dimensions);

        return {
            supportedModes: ["2d", "3d"],
            view2d: {
                comboCode: product.code,
                comboName: product.name,
                boxImageUrl: product.imageUrl,
                openImageUrl: "/images/giftboxes/g01-open.png",
                dimensions: profile.dimensions,
                pricing: {
                    price: product.price,
                    discountPercent: product.discountPercent,
                    stock: product.stock,
                    inStock: product.inStock,
                    maxQuantity: product.maxQuantity
                },
                items: placedComponents.map((c) => ({
                    code: c.code,
                    name: c.name,
                    quantity: c.quantity,
                    pngImageUrl: c.pngImageUrl,
                    price: c.price,
                    stock: c.stock
                }))
            },
            view3d: {
                comboCode: product.code,
                comboName: product.name,
                shape: profile.shape,
                dimensions: profile.dimensions,
                colors: profile.colors,
                textures: profile.textures,
                componentCount: placedComponents.reduce((sum, c) => sum + c.quantity, 0),
                components: placedComponents
            }
        };
    }

    // Món lẻ (item) hoặc Thiệp (card)
    const visual = getItemVisualProfile(product.category, product.code);
    return {
        supportedModes: ["2d", "3d"],
        view2d: {
            itemCode: product.code,
            itemName: product.name,
            imageUrl: product.imageUrl,
            pngImageUrl: visual.pngImageUrl,
            dimensions: {
                widthCm: visual.dimensions.widthCm,
                heightCm: visual.dimensions.heightCm,
                depthCm: visual.dimensions.depthCm,
                widthPx: visual.dimensions.widthPx,
                heightPx: visual.dimensions.heightPx
            },
            pricing: {
                price: product.price,
                stock: product.stock,
                inStock: product.inStock,
                maxQuantity: product.maxQuantity
            }
        },
        view3d: {
            itemCode: product.code,
            itemName: product.name,
            shape: visual.shape,
            dimensions: {
                widthCm: visual.dimensions.widthCm,
                heightCm: visual.dimensions.heightCm,
                depthCm: visual.dimensions.depthCm
            },
            colors: visual.colors,
            textureUrl: visual.textureUrl,
            defaultPosition: { x: 0, y: 0.5, z: 0 },
            defaultRotation: { x: 0, y: 0, z: 0 },
            defaultScale: 1
        }
    };
}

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

function readText(value) {
    if (value === undefined || value === null) {
        return "";
    }

    const text = Array.isArray(value) ? value.join(",") : String(value);

    return text.trim();
}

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

function buildFilters(type, query) {
    const conf = TYPES[type];
    const where = [...conf.baseWhere];
    const params = [];

    const keyword = readText(query.q).slice(0, 100);

    if (keyword) {
        where.push("t.name LIKE ?");
        params.push(`%${escapeLike(keyword)}%`);
    }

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

    if (readBoolean(query.in_stock, "in_stock") === 1) {
        where.push("t.stock > 0");
    }

    if (conf.hasAttributes) {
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
        items: rows.map((row) => {
            const item = mapRow(type, row);
            item.showcase = buildShowcaseMetadata(type, item);
            return item;
        }),
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
}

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

// Chi tiết một sản phẩm theo mã (SP-001, TH-001, CB-001, GB-001) + dữ liệu Showcase 2D/3D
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

        // Combo gồm những món lẻ nào (kèm category để suy xuất hình dạng/texture 3D)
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
                category: part.category,
                price: Number(part.price),
                stock: Number(part.stock),
                imageUrl: part.imageUrl,
                quantity: part.quantity
            }));
        }

        // Hộp quà gồm những món lẻ hoặc combo nào (kèm ảnh & tồn kho cho Showcase 2D)
        if (type === "box") {
            const [parts] = await pool.query(
                `SELECT
                    gi.quantity,
                    p.product_code AS productCode, p.name AS productName,
                    p.category AS productCategory, p.price AS productPrice,
                    p.stock AS productStock, p.image_url AS productImageUrl,
                    c.combo_code AS comboCode, c.name AS comboName,
                    c.price AS comboPrice, c.stock AS comboStock,
                    c.image_url AS comboImageUrl
                 FROM GiftBox_Items gi
                 LEFT JOIN Products p ON p.product_id = gi.product_id
                 LEFT JOIN Combos c ON c.combo_id = gi.combo_id
                 WHERE gi.giftbox_id = ?
                 ORDER BY gi.giftbox_item_id`,
                [id]
            );

            product.contents = parts.map((part) => {
                const isCombo = part.comboCode !== null;
                const itemCode = isCombo ? part.comboCode : part.productCode;
                const visual = isCombo ? null : getItemVisualProfile(part.productCategory, itemCode);

                return {
                    kind: isCombo ? "combo" : "item",
                    code: itemCode,
                    name: isCombo ? part.comboName : part.productName,
                    price: Number(isCombo ? part.comboPrice : part.productPrice),
                    stock: Number(isCombo ? part.comboStock : part.productStock),
                    imageUrl: isCombo ? part.comboImageUrl : part.productImageUrl,
                    pngImageUrl: visual ? visual.pngImageUrl : part.comboImageUrl,
                    quantity: part.quantity
                };
            });
        }

        // Gắn metadata Showcase 2D & 3D cho GET /api/products/:code
        product.showcase = buildShowcaseMetadata(type, product);

        // Đánh giá mới nhất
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
