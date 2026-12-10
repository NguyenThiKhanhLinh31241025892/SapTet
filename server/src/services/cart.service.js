// server/src/services/cart.service.js
// Giỏ hàng của Customer (MySQL). Guest dùng localStorage rồi đồng bộ khi đăng nhập.
// Task 42: MỌI giá đều lấy từ DB; hộp tự phối lưu ở Cart_Items (vỏ hộp + thiệp)
// + Cart_Item_Contents (từng món). KHÔNG còn tạo bản ghi rác trong GiftBoxes.
const { getPool } = require("../../db");
const { resolveLine } = require("./pricing");
const { saveCartContents, calculateCustomBoxPrice, toVnd } = require("./custom-box");

const MAX_QUANTITY = 99;

const httpError = (status, message) => {
    const err = new Error(message);
    err.statusCode = err.status = status;
    return err;
};

/** 1. Lấy hoặc khởi tạo giỏ hàng cho Customer */
async function getOrCreateCartId(conn, userId) {
    const [rows] = await conn.query(
        "SELECT cart_id FROM Carts WHERE user_id = ? LIMIT 1",
        [userId]
    );
    if (rows.length > 0) return rows[0].cart_id;
    const [result] = await conn.query("INSERT INTO Carts (user_id) VALUES (?)", [userId]);
    return result.insertId;
}

/** 2. Lấy toàn bộ giỏ hàng (giá tính lại từ DB mỗi lần đọc) */
async function getCartByUserId(userId) {
    const pool = getPool();
    const conn = await pool.getConnection();
    try {
        const cartId = await getOrCreateCartId(conn, userId);

        const [rows] = await conn.query(
            `SELECT ci.cart_item_id, ci.product_id, ci.combo_id, ci.giftbox_id, ci.is_custom,
                    ci.card_message, ci.quantity,
                    p.product_code, p.name AS product_name, p.price AS product_price,
                    p.image_url AS product_image, p.stock AS product_stock,
                    c.combo_code, c.name AS combo_name, c.price AS combo_price,
                    c.image_url AS combo_image, c.stock AS combo_stock,
                    gb.box_code, gb.name AS box_name, gb.price AS box_price,
                    gb.image_url AS box_image, gb.stock AS box_stock, gb.capacity_slots,
                    cp.product_code AS card_code, cp.name AS card_name,
                    cp.price AS card_price, cp.stock AS card_stock
             FROM Cart_Items ci
             LEFT JOIN Products p  ON ci.product_id = p.product_id
             LEFT JOIN Combos c    ON ci.combo_id = c.combo_id
             LEFT JOIN GiftBoxes gb ON ci.giftbox_id = gb.giftbox_id
             LEFT JOIN Products cp ON ci.card_product_id = cp.product_id
             WHERE ci.cart_id = ?
             ORDER BY ci.cart_item_id DESC`,
            [cartId]
        );

        // Món bên trong các hộp tự phối
        const customIds = rows.filter((r) => r.is_custom).map((r) => r.cart_item_id);
        const contentsMap = new Map();
        if (customIds.length > 0) {
            const [subRows] = await conn.query(
                `SELECT cic.cart_item_id, cic.quantity, p.product_code, p.name, p.price, p.stock
                 FROM Cart_Item_Contents cic
                 JOIN Products p ON cic.product_id = p.product_id
                 WHERE cic.cart_item_id IN (?)
                 ORDER BY p.product_id`,
                [customIds]
            );
            for (const sub of subRows) {
                if (!contentsMap.has(sub.cart_item_id)) contentsMap.set(sub.cart_item_id, []);
                contentsMap.get(sub.cart_item_id).push({
                    id: sub.product_code,
                    name: sub.name,
                    unitPrice: toVnd(sub.price),
                    price: toVnd(sub.price), // giữ tên cũ cho cart.js
                    quantity: sub.quantity,
                    stock: sub.stock
                });
            }
        }

        let subtotal = 0;
        const items = rows.map((r) => {
            const cardPrice = r.card_code ? toVnd(r.card_price) : 0;
            const cardInfo = {
                cardId: r.card_code || null,
                cardName: r.card_name || null,
                cardPrice,
                cardMessage: r.card_message || null
            };
            let line;
            let enough;

            if (r.is_custom) {
                const subItems = contentsMap.get(r.cart_item_id) || [];
                const priced = calculateCustomBoxPrice({
                    boxPrice: toVnd(r.box_price), items: subItems, cardPrice, quantity: r.quantity
                });
                enough = r.box_stock >= r.quantity &&
                    subItems.every((x) => x.stock >= x.quantity * r.quantity) &&
                    (!r.card_code || r.card_stock >= r.quantity);
                line = {
                    id: `custom-${r.cart_item_id}`,
                    type: "custom",
                    boxId: r.box_code,
                    name: r.box_name,
                    image: r.box_image,
                    items: subItems.map(({ stock, ...x }) => x),
                    box_price: priced.boxPrice,
                    items_total: priced.itemsTotal,
                    capacity: r.capacity_slots,
                    slots_used: subItems.reduce((s, x) => s + x.quantity, 0),
                    unit_price: priced.unitPrice,
                    line_total: priced.lineTotal
                };
            } else if (r.combo_id) {
                const unit = toVnd(r.combo_price) + cardPrice;
                enough = r.combo_stock >= r.quantity && (!r.card_code || r.card_stock >= r.quantity);
                line = { id: r.combo_code, type: "combo", name: r.combo_name, image: r.combo_image,
                         unit_price: unit, line_total: unit * r.quantity };
            } else {
                const unit = toVnd(r.product_price) + cardPrice;
                enough = r.product_stock >= r.quantity && (!r.card_code || r.card_stock >= r.quantity);
                line = { id: r.product_code, type: "product", name: r.product_name, image: r.product_image,
                         unit_price: unit, line_total: unit * r.quantity };
            }

            subtotal += line.line_total;
            return {
                cart_item_id: r.cart_item_id,
                ...line,
                ...cardInfo,
                quantity: r.quantity,
                in_stock: enough,
                warning: enough ? null : "Số lượng vượt quá tồn kho hiện tại, vui lòng giảm số lượng."
            };
        });

        return {
            cart_id: cartId,
            items,
            total_items: items.reduce((sum, i) => sum + i.quantity, 0),
            subtotal
        };
    } finally {
        conn.release();
    }
}

/** 3. Thêm vào giỏ (tự gộp số lượng nếu trùng cấu hình) */
async function addItemToCart(userId, payload) {
    const addQty = Math.max(1, Math.floor(Number(payload.quantity || 1)));

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const cartId = await getOrCreateCartId(conn, userId);

        // Bước 1: kiểm + tính giá với số lượng định thêm -> lấy configHash (không phụ thuộc số lượng)
        const first = await resolveLine(conn, { ...payload, quantity: addQty });

        const [existing] = await conn.query(
            "SELECT cart_item_id, quantity FROM Cart_Items WHERE cart_id = ? AND config_hash = ? FOR UPDATE",
            [cartId, first.configHash]
        );

        const targetQty = Math.min((existing.length ? existing[0].quantity : 0) + addQty, MAX_QUANTITY);

        // Bước 2: kiểm tồn kho lại với TỔNG số lượng sau khi gộp
        const resolved = existing.length
            ? await resolveLine(conn, { ...payload, quantity: targetQty })
            : first;

        if (existing.length) {
            await conn.query(
                "UPDATE Cart_Items SET quantity = ? WHERE cart_item_id = ?",
                [targetQty, existing[0].cart_item_id]
            );
        } else {
            const isCustom = resolved.type === "custom";
            const [ins] = await conn.query(
                `INSERT INTO Cart_Items
                   (cart_id, product_id, combo_id, giftbox_id, quantity,
                    is_custom, card_product_id, card_message, config_hash)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    cartId,
                    resolved.type === "product" ? resolved.id : null,
                    resolved.type === "combo" ? resolved.id : null,
                    isCustom ? resolved.box.id : null,
                    targetQty,
                    isCustom ? 1 : 0,
                    resolved.card ? resolved.card.productId : null,
                    resolved.cardMessage,
                    resolved.configHash
                ]
            );
            if (isCustom) await saveCartContents(conn, ins.insertId, resolved);
        }

        await conn.query("UPDATE Carts SET updated_at = NOW() WHERE cart_id = ?", [cartId]);
        await conn.commit();
        return await getCartByUserId(userId);
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
}

/** 4. Tăng/giảm số lượng — kiểm quyền sở hữu (chống IDOR) + kiểm tồn */
async function updateItemQuantity(userId, cartItemId, newQuantity) {
    const qty = Number(newQuantity);
    if (!Number.isInteger(qty)) throw httpError(400, "Số lượng không hợp lệ.");
    if (qty <= 0) return await removeCartItem(userId, cartItemId);
    if (qty > MAX_QUANTITY) throw httpError(400, `Số lượng tối đa cho mỗi dòng là ${MAX_QUANTITY}.`);

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [rows] = await conn.query(
            `SELECT ci.cart_item_id, ci.cart_id, ci.product_id, ci.combo_id, ci.giftbox_id,
                    ci.card_product_id
             FROM Cart_Items ci
             JOIN Carts c ON ci.cart_id = c.cart_id
             WHERE ci.cart_item_id = ? AND c.user_id = ?
             FOR UPDATE`,
            [cartItemId, userId]
        );
        if (!rows.length) throw httpError(404, "Không tìm thấy sản phẩm trong giỏ hàng của bạn.");
        const line = rows[0];

        const needs = []; // { name, stock, need }
        if (line.combo_id) {
            const [r] = await conn.query("SELECT name, stock FROM Combos WHERE combo_id = ?", [line.combo_id]);
            r.forEach((x) => needs.push({ ...x, need: qty }));
        } else if (line.product_id) {
            const [r] = await conn.query("SELECT name, stock FROM Products WHERE product_id = ?", [line.product_id]);
            r.forEach((x) => needs.push({ ...x, need: qty }));
        } else if (line.giftbox_id) {
            const [b] = await conn.query("SELECT name, stock FROM GiftBoxes WHERE giftbox_id = ?", [line.giftbox_id]);
            b.forEach((x) => needs.push({ ...x, need: qty }));
            const [subs] = await conn.query(
                `SELECT cic.quantity, p.name, p.stock
                 FROM Cart_Item_Contents cic JOIN Products p ON cic.product_id = p.product_id
                 WHERE cic.cart_item_id = ?`, [cartItemId]);
            subs.forEach((x) => needs.push({ name: x.name, stock: x.stock, need: x.quantity * qty }));
        }
        if (line.card_product_id) {
            const [c] = await conn.query("SELECT name, stock FROM Products WHERE product_id = ?", [line.card_product_id]);
            c.forEach((x) => needs.push({ ...x, need: qty }));
        }
        for (const n of needs) {
            if (n.stock < n.need) {
                throw httpError(409, `"${n.name}" không đủ tồn kho (cần ${n.need}, còn ${n.stock}).`);
            }
        }

        await conn.query("UPDATE Cart_Items SET quantity = ? WHERE cart_item_id = ?", [qty, cartItemId]);
        await conn.query("UPDATE Carts SET updated_at = NOW() WHERE cart_id = ?", [line.cart_id]);
        await conn.commit();
        return await getCartByUserId(userId);
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
}

/** 5. Xóa 1 dòng khỏi giỏ — kiểm quyền sở hữu (chống IDOR) */
async function removeCartItem(userId, cartItemId) {
    const pool = getPool();
    const [rows] = await pool.query(
        `SELECT ci.cart_item_id, ci.cart_id
         FROM Cart_Items ci
         JOIN Carts c ON ci.cart_id = c.cart_id
         WHERE ci.cart_item_id = ? AND c.user_id = ?`,
        [cartItemId, userId]
    );
    if (rows.length === 0) throw httpError(404, "Không tìm thấy sản phẩm hoặc bạn không có quyền xóa.");

    // Cart_Item_Contents tự xóa theo (ON DELETE CASCADE)
    await pool.query("DELETE FROM Cart_Items WHERE cart_item_id = ?", [cartItemId]);
    await pool.query("UPDATE Carts SET updated_at = NOW() WHERE cart_id = ?", [rows[0].cart_id]);
    return await getCartByUserId(userId);
}

/** 6. Đồng bộ giỏ Guest (localStorage) sang MySQL khi đăng nhập */
async function syncGuestCart(userId, guestItems = []) {
    const warnings = [];
    if (Array.isArray(guestItems)) {
        for (const item of guestItems) {
            try {
                await addItemToCart(userId, item);
            } catch (err) {
                warnings.push(err.message);
            }
        }
    }
    const cart = await getCartByUserId(userId);
    return { ...cart, sync_warnings: warnings };
}

module.exports = {
    getCartByUserId,
    addItemToCart,
    updateItemQuantity,
    removeCartItem,
    syncGuestCart
};
