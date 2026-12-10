// server/src/services/custom-box.js
// =====================================================================
// Tính giá + kiểm tra + lưu cấu hình HỘP QUÀ TỰ PHỐI (Task 42).
//
// NGUYÊN TẮC: Frontend chỉ gửi "mã + số lượng". Mọi con số tiền đều do
// file này tính lại từ MySQL. Giá FE gửi lên (price, total...) bị bỏ qua.
//
//  - calculateCustomBoxPrice(): hàm THUẦN (không DB) -> test số được ngay.
//  - resolveCustomBox():        đọc DB, kiểm ID/số lượng/tồn/sức chứa/thiệp.
//  - buildConfigHash():         băm cấu hình để gộp dòng trùng trong giỏ.
//  - saveCartContents / snapshotToOrder / getOrderCustomBoxDetails:
//        lưu cấu hình xuyên Cart -> Order -> Admin.
// =====================================================================
const crypto = require("node:crypto");

const MAX_LINE_QUANTITY = 99;     // số hộp tối đa trong 1 dòng giỏ
const MAX_ITEM_QUANTITY = 99;     // số lượng tối đa của 1 món trong hộp
const MAX_DISTINCT_ITEMS = 50;    // chặn request quá lớn
const MAX_CARD_MESSAGE = 250;     // đúng yêu cầu: lời chúc tối đa 250 ký tự
const CARD_CATEGORY = "Thiệp";    // thiệp nằm trong Products với category này

class CustomBoxError extends Error {
    constructor(status, code, message) {
        super(message);
        this.name = "CustomBoxError";
        this.status = status;
        this.statusCode = status; // cart.controller đọc statusCode
        this.code = code;
    }
}

const fail = (status, code, message) => {
    throw new CustomBoxError(status, code, message);
};

// ---------- Tiện ích ----------

// DECIMAL từ MySQL về dạng chuỗi "400000.00" -> số nguyên VND
function toVnd(value) {
    const n = Math.round(Number(value));
    if (!Number.isFinite(n) || n < 0) {
        fail(500, "BAD_PRICE_IN_DB", "Dữ liệu giá trong hệ thống không hợp lệ.");
    }
    return n;
}

// Số nguyên dương trong khoảng [1, max]. KHÔNG tự làm tròn: 1.5 là lỗi.
function readQuantity(value, max, label) {
    const n = typeof value === "string" && value.trim() !== "" ? Number(value) : value;
    if (!Number.isInteger(n) || n < 1 || n > max) {
        fail(400, "INVALID_QUANTITY", `${label} phải là số nguyên từ 1 đến ${max}.`);
    }
    return n;
}

// Mã tham chiếu: "SP-001" (code) hoặc "12" / 12 (id)
function readRef(value, label) {
    if (value === undefined || value === null) {
        fail(400, "INVALID_ID", `Thiếu ${label}.`);
    }
    const text = String(value).trim();
    if (!text || text.length > 40) {
        fail(400, "INVALID_ID", `${label} không hợp lệ.`);
    }
    return text;
}

// Lời chúc: chuẩn hóa Unicode, bỏ ký tự điều khiển, đếm theo ký tự thật
function readCardMessage(value) {
    if (value === undefined || value === null || value === "") return null;
    if (typeof value !== "string") {
        fail(400, "INVALID_CARD_MESSAGE", "Lời chúc phải là văn bản.");
    }
    const text = value
        .normalize("NFC")
        // eslint-disable-next-line no-control-regex
        .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
        .trim();
    if (!text) return null;
    if ([...text].length > MAX_CARD_MESSAGE) {
        fail(400, "CARD_MESSAGE_TOO_LONG",
            `Lời chúc không được vượt quá ${MAX_CARD_MESSAGE} ký tự.`);
    }
    return text;
}

// ---------- 1. HÀM THUẦN: tính giá (không đụng DB) ----------
// Nhận dữ liệu ĐÃ LẤY TỪ DB, trả về các con số tiền. Toàn bộ là số nguyên VND.
function calculateCustomBoxPrice({ boxPrice, items, cardPrice = 0, quantity = 1 }) {
    const lines = items.map((it) => ({
        ...it,
        lineTotal: it.unitPrice * it.quantity
    }));
    const itemsTotal = lines.reduce((sum, it) => sum + it.lineTotal, 0);
    const unitPrice = boxPrice + itemsTotal + cardPrice; // giá 1 hộp hoàn chỉnh
    return {
        lines,
        boxPrice,
        itemsTotal,
        cardPrice,
        unitPrice,
        quantity,
        lineTotal: unitPrice * quantity
    };
}

// ---------- 2. Chuẩn hóa dữ liệu FE gửi lên (chưa đụng DB) ----------
function normalizeConfig(raw) {
    if (!raw || typeof raw !== "object") {
        fail(400, "INVALID_BODY", "Cấu hình hộp quà không hợp lệ.");
    }
    const boxRef = readRef(raw.boxId, "mã vỏ hộp");

    if (!Array.isArray(raw.items) || raw.items.length === 0) {
        fail(400, "EMPTY_BOX", "Hộp quà tự phối phải có ít nhất 1 món.");
    }
    if (raw.items.length > MAX_DISTINCT_ITEMS) {
        fail(400, "TOO_MANY_ITEMS", "Số dòng món trong hộp quá lớn.");
    }

    // Gộp món trùng mã (FE gửi 2 dòng cùng 1 món -> cộng số lượng)
    const merged = new Map();
    for (const row of raw.items) {
        const ref = readRef(row && row.id, "mã món");
        const qty = readQuantity(row && row.quantity, MAX_ITEM_QUANTITY, "Số lượng món");
        merged.set(ref, (merged.get(ref) || 0) + qty);
    }

    return {
        boxRef,
        itemRefs: [...merged].map(([ref, quantity]) => ({ ref, quantity })),
        cardRef: raw.cardId ? readRef(raw.cardId, "mã thiệp") : null,
        cardMessage: readCardMessage(raw.cardMessage),
        quantity: readQuantity(raw.quantity === undefined ? 1 : raw.quantity,
            MAX_LINE_QUANTITY, "Số lượng hộp")
    };
}

// ---------- 3. Tra DB ----------
const isNumericRef = (ref) => /^\d+$/.test(ref);

async function findProductsByRefs(conn, refs) {
    const ids = refs.filter(isNumericRef).map(Number);
    const codes = refs.filter((r) => !isNumericRef(r));
    const found = new Map(); // ref -> row
    if (codes.length) {
        const [rows] = await conn.query(
            `SELECT product_id, product_code, name, price, stock, category, is_active
               FROM Products WHERE product_code IN (?)`, [codes]);
        rows.forEach((r) => found.set(r.product_code, r));
    }
    if (ids.length) {
        const [rows] = await conn.query(
            `SELECT product_id, product_code, name, price, stock, category, is_active
               FROM Products WHERE product_id IN (?)`, [ids]);
        rows.forEach((r) => found.set(String(r.product_id), r));
    }
    return found;
}

async function findBox(conn, ref) {
    const [rows] = isNumericRef(ref)
        ? await conn.query(
            `SELECT giftbox_id, box_code, name, price, stock, capacity_slots, image_url
               FROM GiftBoxes WHERE giftbox_id = ?`, [Number(ref)])
        : await conn.query(
            `SELECT giftbox_id, box_code, name, price, stock, capacity_slots, image_url
               FROM GiftBoxes WHERE box_code = ?`, [ref]);
    return rows[0] || null;
}

// Đọc thiệp theo mã/ID, đảm bảo đó THẬT SỰ là thiệp và đang bán
async function resolveCard(conn, cardRef, quantity) {
    if (!cardRef) return null;
    const found = await findProductsByRefs(conn, [cardRef]);
    const card = found.get(cardRef);
    if (!card || card.category !== CARD_CATEGORY || !card.is_active) {
        fail(404, "CARD_NOT_FOUND", `Không tìm thấy thiệp "${cardRef}".`);
    }
    if (card.stock < quantity) {
        fail(409, "OUT_OF_STOCK", `Thiệp "${card.name}" chỉ còn ${card.stock} tờ.`);
    }
    return { productId: card.product_id, code: card.product_code, name: card.name, price: toVnd(card.price), stock: card.stock };
}

// ---------- 4. KIỂM + TÍNH GIÁ 1 HỘP TỰ PHỐI ----------
// conn: kết nối/pool mysql2. rawConfig: { boxId, items:[{id,quantity}], cardId, cardMessage, quantity }
async function resolveCustomBox(conn, rawConfig) {
    const cfg = normalizeConfig(rawConfig);

    if (cfg.cardMessage && !cfg.cardRef) {
        fail(400, "CARD_REQUIRED", "Hãy chọn một mẫu thiệp để in lời chúc.");
    }

    // a) Vỏ hộp
    const box = await findBox(conn, cfg.boxRef);
    if (!box) fail(404, "BOX_NOT_FOUND", `Không tìm thấy vỏ hộp "${cfg.boxRef}".`);
    if (box.stock < cfg.quantity) {
        fail(409, "OUT_OF_STOCK", `Vỏ hộp "${box.name}" chỉ còn ${box.stock} hộp.`);
    }

    // b) Các món bên trong
    const found = await findProductsByRefs(conn, cfg.itemRefs.map((x) => x.ref));
    const byProduct = new Map(); // product_id -> { row, quantity } (gộp nếu FE gửi cả code lẫn id)
    for (const { ref, quantity } of cfg.itemRefs) {
        const row = found.get(ref);
        if (!row || !row.is_active) {
            fail(404, "ITEM_NOT_FOUND", `Món "${ref}" không tồn tại hoặc đã ngừng bán.`);
        }
        if (row.category === CARD_CATEGORY) {
            fail(400, "ITEM_IS_CARD", `"${row.name}" là thiệp, hãy chọn ở mục Thiệp, không bỏ vào hộp như một món.`);
        }
        const cur = byProduct.get(row.product_id);
        byProduct.set(row.product_id, { row, quantity: (cur ? cur.quantity : 0) + quantity });
    }

    // c) Sức chứa: mỗi đơn vị món chiếm 1 ô
    const slotsUsed = [...byProduct.values()].reduce((s, x) => s + x.quantity, 0);
    if (slotsUsed > box.capacity_slots) {
        fail(422, "CAPACITY_EXCEEDED",
            `Hộp "${box.name}" chỉ chứa tối đa ${box.capacity_slots} ô, bạn đã chọn ${slotsUsed}.`);
    }

    // d) Tồn kho: cần (số món × số hộp)
    const items = [];
    for (const { row, quantity } of byProduct.values()) {
        const need = quantity * cfg.quantity;
        if (row.stock < need) {
            fail(409, "OUT_OF_STOCK",
                `Món "${row.name}" không đủ tồn kho (cần ${need}, còn ${row.stock}).`);
        }
        items.push({
            productId: row.product_id,
            code: row.product_code,
            name: row.name,
            unitPrice: toVnd(row.price),
            quantity,
            stock: row.stock
        });
    }
    items.sort((a, b) => a.productId - b.productId); // thứ tự ổn định

    // e) Thiệp (tùy chọn)
    const card = await resolveCard(conn, cfg.cardRef, cfg.quantity);

    // f) Tính giá
    const price = calculateCustomBoxPrice({
        boxPrice: toVnd(box.price),
        items,
        cardPrice: card ? card.price : 0,
        quantity: cfg.quantity
    });

    const result = {
        type: "custom",
        box: {
            id: box.giftbox_id, code: box.box_code, name: box.name,
            price: price.boxPrice, capacity: box.capacity_slots,
            stock: box.stock, image: box.image_url
        },
        items: price.lines,
        card: card ? { productId: card.productId, code: card.code, name: card.name, price: card.price } : null,
        cardMessage: cfg.cardMessage,
        slotsUsed,
        capacity: box.capacity_slots,
        boxPrice: price.boxPrice,
        itemsTotal: price.itemsTotal,
        cardPrice: price.cardPrice,
        unitPrice: price.unitPrice,
        quantity: price.quantity,
        lineTotal: price.lineTotal,
        // dùng cho kiểm tồn gộp nhiều dòng trong giỏ (xem pricing.js)
        stockNeeds: [
            { key: `box:${box.giftbox_id}`, name: box.name, need: cfg.quantity, stock: box.stock },
            ...items.map((it) => ({ key: `product:${it.productId}`, name: it.name, need: it.quantity * cfg.quantity, stock: it.stock })),
            ...(card ? [{ key: `product:${card.productId}`, name: card.name, need: cfg.quantity, stock: card.stock }] : [])
        ]
    };
    result.configHash = buildConfigHash(result);
    return result;
}

// ---------- 5. Băm cấu hình (dùng ID thật, không dùng chuỗi FE) ----------
// Cùng vỏ + cùng món (mọi thứ tự) + cùng thiệp + cùng lời chúc -> cùng hash.
function buildConfigHash(resolved) {
    const payload = {
        t: "custom",
        box: resolved.box.id,
        items: resolved.items.map((i) => [i.productId, i.quantity]), // đã sort theo productId
        card: resolved.card ? resolved.card.productId : null,
        msg: resolved.cardMessage || ""
    };
    return crypto.createHash("sha256").update(JSON.stringify(payload)).digest("hex");
}

// ---------- 6. LƯU CẤU HÌNH: Cart ----------
// Gọi trong transaction, sau khi đã INSERT dòng Cart_Items
async function saveCartContents(conn, cartItemId, resolved) {
    for (const it of resolved.items) {
        await conn.query(
            "INSERT INTO Cart_Item_Contents (cart_item_id, product_id, quantity) VALUES (?, ?, ?)",
            [cartItemId, it.productId, it.quantity]
        );
    }
}

// ---------- 7. LƯU CẤU HÌNH: Order (ảnh chụp giá lúc đặt) ----------
// Task 44 (API đơn hàng) gọi hàm này trong transaction tạo đơn.
// `resolved` PHẢI vừa được tính lại bằng resolveCustomBox() trong chính request đặt hàng.
async function snapshotToOrder(conn, orderId, resolved) {
    const [res] = await conn.query(
        `INSERT INTO Order_Items
           (order_id, giftbox_id, quantity, unit_price, is_custom,
            card_product_id, card_message, box_price, card_price)
         VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?)`,
        [
            orderId, resolved.box.id, resolved.quantity, resolved.unitPrice,
            resolved.card ? resolved.card.productId : null,
            resolved.cardMessage,
            resolved.boxPrice,
            resolved.card ? resolved.cardPrice : null
        ]
    );
    const orderItemId = res.insertId;
    for (const it of resolved.items) {
        await conn.query(
            `INSERT INTO Order_Item_Contents (order_item_id, product_id, quantity, unit_price)
             VALUES (?, ?, ?, ?)`,
            [orderItemId, it.productId, it.quantity, it.unitPrice]
        );
    }
    return orderItemId;
}

// ---------- 8. ĐỌC LẠI: Admin xem chi tiết đơn ----------
// Trả các dòng hộp tự phối của 1 đơn, kèm từng món + thiệp + lời chúc.
async function getOrderCustomBoxDetails(conn, orderId) {
    const [lines] = await conn.query(
        `SELECT oi.order_item_id, oi.quantity, oi.unit_price, oi.box_price, oi.card_price,
                oi.card_message, gb.box_code, gb.name AS box_name,
                cp.product_code AS card_code, cp.name AS card_name
           FROM Order_Items oi
           JOIN GiftBoxes gb ON gb.giftbox_id = oi.giftbox_id
           LEFT JOIN Products cp ON cp.product_id = oi.card_product_id
          WHERE oi.order_id = ? AND oi.is_custom = 1
          ORDER BY oi.order_item_id`, [orderId]);
    if (!lines.length) return [];

    const [contents] = await conn.query(
        `SELECT c.order_item_id, c.quantity, c.unit_price, p.product_code, p.name
           FROM Order_Item_Contents c JOIN Products p ON p.product_id = c.product_id
          WHERE c.order_item_id IN (?) ORDER BY p.product_id`,
        [lines.map((l) => l.order_item_id)]);

    return lines.map((l) => ({
        orderItemId: l.order_item_id,
        box: { code: l.box_code, name: l.box_name, price: toVnd(l.box_price) },
        items: contents.filter((c) => c.order_item_id === l.order_item_id).map((c) => ({
            code: c.product_code, name: c.name,
            unitPrice: toVnd(c.unit_price), quantity: c.quantity
        })),
        card: l.card_code ? { code: l.card_code, name: l.card_name, price: toVnd(l.card_price) } : null,
        cardMessage: l.card_message,
        quantity: l.quantity,
        unitPrice: toVnd(l.unit_price),
        lineTotal: toVnd(l.unit_price) * l.quantity
    }));
}

module.exports = {
    CustomBoxError,
    MAX_CARD_MESSAGE,
    MAX_LINE_QUANTITY,
    CARD_CATEGORY,
    calculateCustomBoxPrice,
    normalizeConfig,
    resolveCustomBox,
    resolveCard,
    buildConfigHash,
    saveCartContents,
    snapshotToOrder,
    getOrderCustomBoxDetails,
    toVnd,
    readQuantity,
    readRef,
    readCardMessage
};
