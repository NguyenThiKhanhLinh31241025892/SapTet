// server/src/services/pricing.js
// =====================================================================
// BÁO GIÁ CẢ GIỎ HÀNG do server tính: hộp tự phối + combo + món lẻ + thiệp
// + voucher + phí ship. Dùng cho: cart.html (tổng tiền), checkout.html (tóm tắt)
// và Task 44 (tạo đơn) -> gọi lại quoteCart() ngay trong request đặt hàng.
// FE chỉ gửi mã + số lượng; mọi giá FE gửi kèm đều bị bỏ qua.
// =====================================================================
const crypto = require("node:crypto");
const { getPool } = require("../../db");
const {
    CustomBoxError, CARD_CATEGORY,
    resolveCustomBox, resolveCard, readQuantity, readRef, readCardMessage, toVnd
} = require("./custom-box");
const { validateVoucher, VoucherError } = require("./vouchers");
const { calculateShipping } = require("./shipping");

const MAX_LINES = 50;

// QUY TẮC (cần leader xác nhận): ngưỡng miễn phí ship tính trên TIỀN HÀNG
// TRƯỚC voucher, để khách dùng voucher không bị mất freeship.
const FREE_SHIP_BASE = "subtotal"; // hoặc "afterDiscount"

const fail = (status, code, message) => {
    throw new CustomBoxError(status, code, message);
};

// ---------- Dòng Combo / Món lẻ ----------
async function resolveStandardLine(conn, raw) {
    const ref = readRef(raw.id, "mã sản phẩm");
    const quantity = readQuantity(raw.quantity === undefined ? 1 : raw.quantity, 99, "Số lượng");
    const numeric = /^\d+$/.test(ref);

    let kind = raw.type === "combo" || raw.type === "product" ? raw.type : null;
    if (!kind && numeric) {
        fail(400, "AMBIGUOUS_ID", "ID dạng số cần kèm type = combo hoặc product.");
    }

    let row = null;
    if (kind !== "product") {
        const [r] = numeric
            ? await conn.query("SELECT combo_id AS id, combo_code AS code, name, price, stock, is_active, image_url FROM Combos WHERE combo_id = ?", [Number(ref)])
            : await conn.query("SELECT combo_id AS id, combo_code AS code, name, price, stock, is_active, image_url FROM Combos WHERE combo_code = ?", [ref]);
        if (r.length) { row = r[0]; kind = "combo"; }
    }
    if (!row && kind !== "combo") {
        const [r] = numeric
            ? await conn.query("SELECT product_id AS id, product_code AS code, name, price, stock, is_active, category, image_url FROM Products WHERE product_id = ?", [Number(ref)])
            : await conn.query("SELECT product_id AS id, product_code AS code, name, price, stock, is_active, category, image_url FROM Products WHERE product_code = ?", [ref]);
        if (r.length) { row = r[0]; kind = "product"; }
    }
    if (!row || !row.is_active) {
        fail(404, "ITEM_NOT_FOUND", `Sản phẩm "${ref}" không tồn tại hoặc đã ngừng bán.`);
    }
    if (kind === "product" && row.category === CARD_CATEGORY) {
        fail(400, "ITEM_IS_CARD", "Thiệp không bán riêng lẻ, hãy gắn vào hộp/sản phẩm.");
    }
    if (row.stock < quantity) {
        fail(409, "OUT_OF_STOCK", `"${row.name}" chỉ còn ${row.stock} sản phẩm.`);
    }

    // Thiệp gắn kèm (tùy chọn)
    const cardMessage = readCardMessage(raw.cardMessage);
    if (cardMessage && !raw.cardId) fail(400, "CARD_REQUIRED", "Hãy chọn một mẫu thiệp để in lời chúc.");
    const card = await resolveCard(conn, raw.cardId ? readRef(raw.cardId, "mã thiệp") : null, quantity);

    const unitPriceBase = toVnd(row.price);
    const unitPrice = unitPriceBase + (card ? card.price : 0);
    return {
        type: kind,
        id: row.id, code: row.code, name: row.name, image: row.image_url,
        card: card ? { productId: card.productId, code: card.code, name: card.name, price: card.price } : null,
        cardMessage,
        quantity,
        basePrice: unitPriceBase,
        cardPrice: card ? card.price : 0,
        unitPrice,
        lineTotal: unitPrice * quantity,
        configHash: crypto.createHash("sha256").update(JSON.stringify({
            t: kind, id: row.id, card: card ? card.productId : null, msg: cardMessage || ""
        })).digest("hex"),
        stockNeeds: [
            { key: `${kind}:${row.id}`, name: row.name, need: quantity, stock: row.stock },
            ...(card ? [{ key: `product:${card.productId}`, name: card.name, need: quantity, stock: card.stock }] : [])
        ]
    };
}

async function resolveLine(conn, raw) {
    if (!raw || typeof raw !== "object") fail(400, "INVALID_BODY", "Dòng giỏ hàng không hợp lệ.");
    return raw.type === "custom" ? resolveCustomBox(conn, raw) : resolveStandardLine(conn, raw);
}

// Cùng 1 món xuất hiện ở nhiều dòng giỏ -> cộng dồn rồi mới so với tồn kho
function assertAggregateStock(lines) {
    const need = new Map();
    for (const line of lines) {
        for (const n of line.stockNeeds) {
            const cur = need.get(n.key) || { ...n, need: 0 };
            cur.need += n.need;
            need.set(n.key, cur);
        }
    }
    for (const n of need.values()) {
        if (n.need > n.stock) {
            fail(409, "OUT_OF_STOCK",
                `"${n.name}" không đủ tồn kho cho cả giỏ hàng (cần ${n.need}, còn ${n.stock}).`);
        }
    }
}

// Bỏ trường nội bộ trước khi trả cho FE
function publicLine(line) {
    const { stockNeeds, configHash, ...rest } = line;
    if (rest.items) rest.items = rest.items.map(({ stock, ...i }) => i);
    if (rest.box) { const { stock, ...b } = rest.box; rest.box = b; }
    return rest;
}

// ---------- Báo giá cả giỏ ----------
// input: { items:[...], voucherCode?, province?, deliveryDate?, userId? }
async function quoteCart(input, conn = getPool()) {
    const rawLines = input && input.items;
    if (!Array.isArray(rawLines) || rawLines.length === 0) {
        fail(400, "EMPTY_CART", "Giỏ hàng đang trống.");
    }
    if (rawLines.length > MAX_LINES) fail(400, "TOO_MANY_LINES", "Giỏ hàng có quá nhiều dòng.");

    const lines = [];
    for (const raw of rawLines) lines.push(await resolveLine(conn, raw));
    assertAggregateStock(lines);

    const subtotal = lines.reduce((s, l) => s + l.lineTotal, 0);

    // Voucher: sai mã -> báo cho khách, KHÔNG làm hỏng cả báo giá
    let discountAmount = 0;
    let voucher = null;
    const code = input.voucherCode ? String(input.voucherCode).trim() : "";
    if (code) {
        try {
            const v = await validateVoucher({ code, orderAmount: subtotal, userId: input.userId || null });
            discountAmount = v.discountAmount;
            voucher = { valid: true, code: v.voucher.code, discountAmount };
        } catch (err) {
            if (!(err instanceof VoucherError)) throw err;
            voucher = { valid: false, code, discountAmount: 0, error: { code: err.code, message: err.detail || err.message } };
        }
    }

    // Ship: chỉ tính khi đã biết tỉnh/thành
    let shipping = null;
    let shippingFee = 0;
    if (input.province) {
        const base = FREE_SHIP_BASE === "afterDiscount" ? subtotal - discountAmount : subtotal;
        shipping = await calculateShipping({ province: input.province, subtotal: base, deliveryDate: input.deliveryDate });
        shippingFee = shipping.fee;
    }

    return {
        lines: lines.map(publicLine),
        subtotal,
        voucher,
        discountAmount,
        shipping,
        shippingFee,
        total: subtotal - discountAmount + shippingFee,
        // task 44 cần các dòng đầy đủ để lưu đơn
        _resolved: lines
    };
}

module.exports = { quoteCart, resolveLine, assertAggregateStock, publicLine };
