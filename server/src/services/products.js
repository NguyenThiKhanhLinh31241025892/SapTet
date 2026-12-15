
const { getPool } = require("../../db");

const DEFAULT_LIMIT = 12;
const MAX_LIMIT = 50;
const MAX_CART_QUANTITY = 99;
const RELATED_LIMIT = 4;

// Lỗi do người gọi API nhập sai tham số
class ValidationError extends Error {
    constructor(message) {
        super(message);
        this.name = "ValidationError";
        this.status = 400;
        this.code = "INVALID_QUERY";
    }
}

// Các cột dùng chung cho tiêu chí lọc
const ATTRIBUTE_COLUMNS = [
    "t.category",
    "t.taste",
    "t.recipient",
    "t.is_vegetarian AS isVegetarian",
    "t.shelf_life_days AS shelfLifeDays"
];

// Kích thước thật từ DB
const DIM_COLUMNS = [
    "t.length_cm AS lengthCm",
    "t.width_cm AS widthCm",
    "t.height_cm AS heightCm"
];

// Mỗi loại sản phẩm tương ứng một bảng trong MySQL
const TYPES = {
    item: {
        table: "Products",
        idCol: "product_id",
        codeCol: "product_code",
        baseWhere: [
            "t.is_active = TRUE",
            "(t.category IS NULL OR t.category <> 'Thiệp')"
        ],
        columns: [...ATTRIBUTE_COLUMNS, ...DIM_COLUMNS],
        hasAttributes: true
    },

    card: {
        table: "Products",
        idCol: "product_id",
        codeCol: "product_code",
        baseWhere: [
            "t.is_active = TRUE",
            "t.category = 'Thiệp'"
        ],
        columns: [...ATTRIBUTE_COLUMNS, ...DIM_COLUMNS],
        hasAttributes: true
    },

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

    box: {
        table: "GiftBoxes",
        idCol: "giftbox_id",
        codeCol: "box_code",
        baseWhere: [],
        columns: [
            "t.size",
            "t.theme",
            ...DIM_COLUMNS,
            "t.capacity_slots AS capacitySlots",
            "t.grid_cols AS gridCols",
            "t.grid_rows AS gridRows",
            "t.color_hex AS colorHex"
        ],
        hasAttributes: false
    }
};

// =====================================================================
// METADATA SHOWCASE 2D / 3D
// =====================================================================

const BOX_3D_DEFAULT = {
    shape: "rectangular_lid_box",
    colors: {
        primary: "#B50500",
        secondary: "#D4A045",
        accent: "#FFF6E5",
        lining: "#F7E7CE"
    },
    textures: {
        outer: "/images/textures/box-red-silk.png",
        inner: "/images/textures/box-cream-paper.png",
        lid: "/images/textures/box-gold-foil.png"
    }
};

const round2 = (n) => Math.round(n * 100) / 100;

// Chia ô theo grid_cols x grid_rows
function buildBoxSlots(dims, capacity, gridCols, gridRows) {
    const safeCapacity = Number(capacity) > 0
        ? Number(capacity)
        : 0;

    const cols = Number(gridCols) > 0
        ? Number(gridCols)
        : Math.ceil(Math.sqrt(safeCapacity || 1));

    const rows = Number(gridRows) > 0
        ? Number(gridRows)
        : Math.ceil((safeCapacity || 1) / cols);

    const stepX = dims.widthCm / cols;
    const stepZ = dims.depthCm / rows;
    const slots = [];

    for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
            const index = r * cols + c;

            if (safeCapacity > 0 && index >= safeCapacity) {
                break;
            }

            slots.push({
                slotIndex: index,
                label: `Ô ${index + 1}`,
                position: {
                    x: round2(
                        -dims.widthCm / 2 + stepX * (c + 0.5)
                    ),
                    y: 0.5,
                    z: round2(
                        -dims.depthCm / 2 + stepZ * (r + 0.5)
                    )
                },
                rotation: { x: 0, y: 0, z: 0 },
                scale: 1
            });
        }
    }

    return slots;
}

// =====================================================================
// VISUAL PROFILE CHO MÓN LẺ
// =====================================================================

function baseItemVisualProfile(category, code) {
    const pngImageUrl =
        `/images/products/png/${String(code || "item").toLowerCase()}.png`;

    switch (category) {
        case "Trà & mật ong":
        case "Trà":
        case "Cà phê":
            return {
                pngImageUrl,
                shape: "cylinder_tin_can",
                dimensions: {
                    widthCm: 8.5,
                    heightCm: 14,
                    depthCm: 8.5,
                    widthPx: 110,
                    heightPx: 165
                },
                colors: {
                    primary: "#2E5A44",
                    secondary: "#D4A045",
                    label: "#FFFDF8"
                },
                textureUrl: "/images/textures/item-tea-tin.png"
            };

        case "Hạt dinh dưỡng":
        case "Hạt":
            return {
                pngImageUrl,
                shape: "octagonal_jar",
                dimensions: {
                    widthCm: 9,
                    heightCm: 12,
                    depthCm: 9,
                    widthPx: 120,
                    heightPx: 150
                },
                colors: {
                    primary: "#8C4A27",
                    secondary: "#E3B86B",
                    label: "#FFF8EC"
                },
                textureUrl: "/images/textures/item-nut-jar.png"
            };

        case "Bánh kẹo":
        case "Bánh":
        case "Kẹo":
            return {
                pngImageUrl,
                shape: "rectangular_tin_box",
                dimensions: {
                    widthCm: 14,
                    heightCm: 6.5,
                    depthCm: 10,
                    widthPx: 155,
                    heightPx: 115
                },
                colors: {
                    primary: "#B50500",
                    secondary: "#F0C775",
                    label: "#FFFDF8"
                },
                textureUrl: "/images/textures/item-cookie-tin.png"
            };

        case "Trái cây sấy":
            return {
                pngImageUrl,
                shape: "standing_pouch",
                dimensions: {
                    widthCm: 11,
                    heightCm: 15,
                    depthCm: 5.5,
                    widthPx: 125,
                    heightPx: 165
                },
                colors: {
                    primary: "#C86D2D",
                    secondary: "#F4D58D",
                    label: "#FFFDF8"
                },
                textureUrl: "/images/textures/item-dried-fruit-pouch.png"
            };

        case "Thiệp":
            return {
                pngImageUrl,
                shape: "flat_greeting_card",
                dimensions: {
                    widthCm: 10,
                    heightCm: 0.3,
                    depthCm: 15,
                    widthPx: 115,
                    heightPx: 160
                },
                colors: {
                    primary: "#C91C14",
                    secondary: "#E6BE6A",
                    label: "#FFFDF8"
                },
                textureUrl: "/images/textures/item-tet-card.png"
            };

        default:
            return {
                pngImageUrl,
                shape: "hexagonal_box",
                dimensions: {
                    widthCm: 11,
                    heightCm: 7,
                    depthCm: 11,
                    widthPx: 135,
                    heightPx: 125
                },
                colors: {
                    primary: "#A81810",
                    secondary: "#DFB15B",
                    label: "#FFF9EE"
                },
                textureUrl: "/images/textures/item-mut-box.png"
            };
    }
}

// Ưu tiên kích thước thật từ DB
function getItemVisualProfile(category, code, dims) {
    const visual = baseItemVisualProfile(category, code);

    if (
        dims &&
        Number.isFinite(Number(dims.widthCm)) &&
        Number.isFinite(Number(dims.depthCm)) &&
        Number.isFinite(Number(dims.heightCm)) &&
        Number(dims.widthCm) > 0 &&
        Number(dims.depthCm) > 0 &&
        Number(dims.heightCm) > 0
    ) {
        visual.dimensions = {
            widthCm: Number(dims.widthCm),
            heightCm: Number(dims.heightCm),
            depthCm: Number(dims.depthCm),
            widthPx: Math.round(Number(dims.widthCm) * 10),
            heightPx: Math.round(Number(dims.depthCm) * 10)
        };
    }

    return visual;
}

// =====================================================================
// VISUAL PROFILE CHO COMBO
// =====================================================================

function getComboVisualProfile(product) {
    const count = Array.isArray(product.components)
        ? product.components.length
        : 3;

    const isLarge = count >= 5;
    const isMedium = count === 4;

    const paletteByCategory = {
        "Truyền thống": {
            primary: "#B50500",
            secondary: "#D4A045",
            accent: "#FFF6E5",
            lining: "#F6E4C8"
        },
        "Dinh dưỡng": {
            primary: "#7D2E1D",
            secondary: "#C8A15A",
            accent: "#FFFDF8",
            lining: "#F2DFC4"
        },
        "Quà biếu": {
            primary: "#8F110B",
            secondary: "#E0B663",
            accent: "#FFF9EE",
            lining: "#F5E2C3"
        },
        "Trà & mật ong": {
            primary: "#2B5440",
            secondary: "#D4A045",
            accent: "#FFFDF8",
            lining: "#EFE7D6"
        },
        "Chay": {
            primary: "#5D6B3C",
            secondary: "#D6AE60",
            accent: "#FFFDF8",
            lining: "#F2ECD9"
        }
    };

    return {
        shape: isLarge
            ? "large_rectangular_gift_box"
            : (isMedium
                ? "medium_square_gift_box"
                : "compact_rectangular_gift_box"),

        dimensions: isLarge
            ? { widthCm: 38, heightCm: 11, depthCm: 28 }
            : isMedium
                ? { widthCm: 32, heightCm: 10, depthCm: 26 }
                : { widthCm: 28, heightCm: 9, depthCm: 22 },

        colors:
            paletteByCategory[product.category] ||
            paletteByCategory["Quà biếu"],

        textures: {
            boxOuter: "/images/textures/combo-box-outer.png",
            boxInner: "/images/textures/combo-box-inner.png",
            ribbon: "/images/textures/combo-ribbon-gold.png"
        }
    };
}

// Tính tọa độ 3D cho các món trong hộp Combo
function compute3DComponentPlacements(components, boxDimensions) {
    if (!Array.isArray(components) || components.length === 0) {
        return [];
    }

    const cols = components.length <= 2
        ? components.length
        : (components.length <= 4 ? 2 : 3);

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

        // Chỗ 5a: truyền dimensions của món vào visual profile
        const visual = getItemVisualProfile(
            comp.category,
            comp.code,
            comp.dimensions
        );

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
                x: round2(startX + col * stepX),
                y: 0.5,
                z: round2(startZ + row * stepZ)
            },

            rotation: {
                x: 0,
                y: idx % 2 === 0 ? 0 : 15,
                z: 0
            },

            scale: 1
        };
    });
}

// =====================================================================
// DỰNG SHOWCASE 2D / 3D
// =====================================================================

function buildShowcaseMetadata(type, product) {
    // HỘP QUÀ
    if (type === "box") {
        const dims = product.dimensions || {
            widthCm: 30,
            depthCm: 20,
            heightCm: 8
        };

        const capacity = product.capacity || 0;

        const slots = buildBoxSlots(
            dims,
            capacity,
            product.gridCols,
            product.gridRows
        );

        return {
            supportedModes: ["2d", "3d"],

            view2d: {
                boxCode: product.code,
                boxName: product.name,
                theme: product.theme,
                closedImageUrl: product.imageUrl,
                openImageUrl: null,

                dimensions: {
                    sizeLabel: product.size,
                    widthCm: dims.widthCm,
                    heightCm: dims.heightCm,
                    depthCm: dims.depthCm,
                    canvasWidth: Math.round(dims.widthCm * 20),
                    canvasHeight: Math.round(dims.depthCm * 20),
                    capacity
                },

                pricing: {
                    price: product.price,
                    stock: product.stock,
                    inStock: product.inStock,
                    maxQuantity: product.maxQuantity
                },

                slots: slots.map((s) => ({
                    slotIndex: s.slotIndex,
                    label: s.label
                })),

                presetContents: product.contents || []
            },

            view3d: {
                boxCode: product.code,
                boxName: product.name,
                shape: BOX_3D_DEFAULT.shape,

                dimensions: {
                    widthCm: dims.widthCm,
                    heightCm: dims.heightCm,
                    depthCm: dims.depthCm
                },

                colors: {
                    ...BOX_3D_DEFAULT.colors,
                    primary:
                        product.colorHex ||
                        BOX_3D_DEFAULT.colors.primary
                },

                textures: BOX_3D_DEFAULT.textures,
                slots
            }
        };
    }

    // COMBO
    if (type === "combo") {
        const profile = getComboVisualProfile(product);

        const placedComponents = compute3DComponentPlacements(
            product.components || [],
            profile.dimensions
        );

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

                componentCount: placedComponents.reduce(
                    (sum, c) => sum + c.quantity,
                    0
                ),

                components: placedComponents
            }
        };
    }

    // MÓN LẺ / THIỆP
    // Chỗ 5b: truyền dimensions của product
    const visual = getItemVisualProfile(
        product.category,
        product.code,
        product.dimensions
    );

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

// =====================================================================
// CÁC HÀM SẮP XẾP
// =====================================================================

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

// =====================================================================
// HÀM ĐỌC THAM SỐ
// =====================================================================

function readText(value) {
    if (value === undefined || value === null) {
        return "";
    }

    const text = Array.isArray(value)
        ? value.join(",")
        : String(value);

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

    throw new ValidationError(
        `${name} chỉ nhận true hoặc false`
    );
}

function readPositiveInt(value, name, fallback, max) {
    const text = readText(value);

    if (text === "") {
        return fallback;
    }

    const number = Number(text);

    if (!Number.isInteger(number) || number < 1) {
        throw new ValidationError(
            `${name} phải là số nguyên từ 1 trở lên`
        );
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

// =====================================================================
// XÂY DỰNG BỘ LỌC
// =====================================================================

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

        const vegetarian = readBoolean(
            query.vegetarian,
            "vegetarian"
        );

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

// =====================================================================
// JOIN ĐÁNH GIÁ
// =====================================================================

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

// =====================================================================
// CHUYỂN DỮ LIỆU DB THÀNH OBJECT
// =====================================================================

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

        rating:
            row.rating === null || row.rating === undefined
                ? null
                : Math.round(Number(row.rating) * 10) / 10,

        maxQuantity: Math.max(
            0,
            Math.min(Number(row.stock), MAX_CART_QUANTITY)
        ),

        reviewCount: Number(row.reviewCount)
    };

    if (TYPES[type].hasAttributes) {
        product.category = row.category;
        product.taste = row.taste;
        product.recipient = row.recipient;

        product.isVegetarian =
            row.isVegetarian === null ||
                row.isVegetarian === undefined
                ? null
                : Boolean(row.isVegetarian);

        product.shelfLifeDays = row.shelfLifeDays;
    } else {
        product.size = row.size;
        product.theme = row.theme;
    }

    if (type === "combo") {
        product.discountPercent =
            row.discountPercent === null ||
                row.discountPercent === undefined
                ? null
                : Number(row.discountPercent);
    }

    // Chỗ 5c: tạo dimensions từ kích thước DB
    if (row.lengthCm !== undefined && row.lengthCm !== null) {
        product.dimensions = {
            widthCm: Number(row.lengthCm),
            depthCm: Number(row.widthCm),
            heightCm: Number(row.heightCm)
        };
    }

    // Thông tin bổ sung của hộp
    if (type === "box") {
        product.capacity =
            row.capacitySlots === null ||
                row.capacitySlots === undefined
                ? null
                : Number(row.capacitySlots);

        product.gridCols =
            row.gridCols === null ||
                row.gridCols === undefined
                ? null
                : Number(row.gridCols);

        product.gridRows =
            row.gridRows === null ||
                row.gridRows === undefined
                ? null
                : Number(row.gridRows);

        product.colorHex = row.colorHex || null;
    }

    return product;
}

// =====================================================================
// API: DANH SÁCH SẢN PHẨM
// =====================================================================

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

    const page = readPositiveInt(
        query.page,
        "page",
        1,
        100000
    );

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
        `SELECT COUNT(*) AS total
         FROM ${conf.table} t
         ${whereSql}`,
        params
    );

    const [rows] = await pool.query(
        `
        SELECT ${selectColumns(conf)}
        FROM ${conf.table} t
        ${ratingJoin(conf)}
        ${whereSql}
        ORDER BY ${sorts[sortKey]}${sortKey === "default"
            ? ""
            : `, t.${conf.idCol} ASC`
        }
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

// =====================================================================
// API: CÁC TÙY CHỌN BỘ LỌC
// =====================================================================

async function getFilterOptions(query) {
    const type = getType(query.type);
    const conf = TYPES[type];
    const pool = getPool();

    const baseSql = conf.baseWhere.length > 0
        ? `WHERE ${conf.baseWhere.join(" AND ")}`
        : "";

    const notNull = (column) =>
        `${baseSql}${baseSql ? " AND" : "WHERE"} t.${column} IS NOT NULL`;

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
        `SELECT
            MIN(t.price) AS minPrice,
            MAX(t.price) AS maxPrice
         FROM ${conf.table} t
         ${baseSql}`
    );

    const options = {
        type,
        price: {
            min:
                range.minPrice === null
                    ? null
                    : Number(range.minPrice),

            max:
                range.maxPrice === null
                    ? null
                    : Number(range.maxPrice)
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
             FROM ${conf.table} t
             ${baseSql}`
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

// =====================================================================
// API: SẢN PHẨM LIÊN QUAN
// =====================================================================

async function getRelatedProducts(pool, type, row) {
    const conf = TYPES[type];

    const where = [
        ...conf.baseWhere,
        `t.${conf.idCol} <> ?`
    ];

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
        ORDER BY
            ${sameCategoryFirst}
            COALESCE(r.avg_rating, 0) DESC,
            t.${conf.idCol} ASC
        LIMIT ${RELATED_LIMIT}
        `,
        params
    );

    return rows.map((related) => mapRow(type, related));
}

// =====================================================================
// API: CHI TIẾT SẢN PHẨM THEO MÃ
// =====================================================================

async function getProductByCode(rawCode) {
    const code = readText(rawCode);

    if (!code || code.length > 30) {
        return null;
    }

    const pool = getPool();

    for (const type of Object.keys(TYPES)) {
        const conf = TYPES[type];

        const where = [
            ...conf.baseWhere,
            `t.${conf.codeCol} = ?`
        ];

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

        // COMBO: Lấy các món thành phần
        if (type === "combo") {
            const [parts] = await pool.query(
                `
                SELECT
                    p.product_code AS code,
                    p.name,
                    p.category AS category,
                    p.price,
                    p.stock,
                    p.image_url AS imageUrl,
                    cp.quantity,
                    p.length_cm AS lengthCm,
                    p.width_cm AS widthCm,
                    p.height_cm AS heightCm
                FROM Combo_Products cp
                JOIN Products p
                    ON p.product_id = cp.product_id
                WHERE cp.combo_id = ?
                ORDER BY p.product_id
                `,
                [id]
            );

            // Chỗ 5: sửa category và bổ sung dimensions cho từng món
            product.components = parts.map((part) => ({
                code: part.code,
                name: part.name,
                category: part.category,
                price: Number(part.price),
                stock: Number(part.stock),
                imageUrl: part.imageUrl,
                quantity: part.quantity,

                dimensions:
                    part.lengthCm === null ||
                        part.lengthCm === undefined
                        ? null
                        : {
                            widthCm: Number(part.lengthCm),
                            depthCm: Number(part.widthCm),
                            heightCm: Number(part.heightCm)
                        }
            }));
        }

        // HỘP QUÀ: Lấy các món hoặc Combo bên trong
        if (type === "box") {
            const [parts] = await pool.query(
                `
                SELECT
                    gi.quantity,

                    p.product_code AS productCode,
                    p.name AS productName,
                    p.category AS productCategory,
                    p.price AS productPrice,
                    p.stock AS productStock,
                    p.image_url AS productImageUrl,
                    p.length_cm AS productLengthCm,
                    p.width_cm AS productWidthCm,
                    p.height_cm AS productHeightCm,

                    c.combo_code AS comboCode,
                    c.name AS comboName,
                    c.price AS comboPrice,
                    c.stock AS comboStock,
                    c.image_url AS comboImageUrl

                FROM GiftBox_Items gi

                LEFT JOIN Products p
                    ON p.product_id = gi.product_id

                LEFT JOIN Combos c
                    ON c.combo_id = gi.combo_id

                WHERE gi.giftbox_id = ?
                ORDER BY gi.giftbox_item_id
                `,
                [id]
            );

            product.contents = parts.map((part) => {
                const isCombo = part.comboCode !== null;

                const itemCode = isCombo
                    ? part.comboCode
                    : part.productCode;

                const visual = isCombo
                    ? null
                    : getItemVisualProfile(
                        part.productCategory,
                        itemCode,
                        part.productLengthCm == null
                            ? null
                            : {
                                widthCm: Number(part.productLengthCm),
                                depthCm: Number(part.productWidthCm),
                                heightCm: Number(part.productHeightCm)
                            }
                    );

                return {
                    kind: isCombo ? "combo" : "item",
                    code: itemCode,

                    name: isCombo
                        ? part.comboName
                        : part.productName,

                    price: Number(
                        isCombo
                            ? part.comboPrice
                            : part.productPrice
                    ),

                    stock: Number(
                        isCombo
                            ? part.comboStock
                            : part.productStock
                    ),

                    imageUrl: isCombo
                        ? part.comboImageUrl
                        : part.productImageUrl,

                    pngImageUrl: visual
                        ? visual.pngImageUrl
                        : part.comboImageUrl,

                    quantity: part.quantity
                };
            });
        }

        // Gắn metadata Showcase 2D & 3D
        product.showcase = buildShowcaseMetadata(type, product);

        // Đánh giá mới nhất
        const [reviews] = await pool.query(
            `
            SELECT
                rv.review_id AS id,
                u.full_name AS userName,
                rv.rating,
                rv.comment,
                rv.created_at AS createdAt
            FROM Reviews rv
            JOIN Users u
                ON u.user_id = rv.user_id
            WHERE rv.${conf.idCol} = ?
            ORDER BY rv.created_at DESC
            LIMIT 10
            `,
            [id]
        );

        product.reviews = reviews;

        // Sản phẩm liên quan
        product.related = await getRelatedProducts(
            pool,
            type,
            rows[0]
        );

        return product;
    }

    return null;
}

// =====================================================================
// EXPORT
// =====================================================================

module.exports = {
    ValidationError,
    listProducts,
    getFilterOptions,
    getProductByCode
};
