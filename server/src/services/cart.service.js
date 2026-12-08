// server/src/services/cart.service.js
const crypto = require("node:crypto");
const { getPool } = require("../../db");

const MAX_QUANTITY = 99;

/**
 * 1. Tạo mã băm SHA-256 duy nhất cho cấu hình sản phẩm/combo/hộp tự phối
 *    Cùng vỏ hộp + cùng danh sách món (bất kể thứ tự) + cùng thiệp -> cùng hash -> gộp số lượng.
 */
function buildConfigHash(item) {
    const type = item.type === "custom" ? "custom" : "standard";
    const cardId = item.cardId ? String(item.cardId).trim() : "";
    const cardMessage = item.cardMessage ? String(item.cardMessage).trim() : "";

    if (type === "custom") {
        const sortedItems = (Array.isArray(item.items) ? item.items : [])
            .map((x) => ({
                id: String(x.id || "").trim(),
                quantity: Math.floor(Number(x.quantity)) || 0
            }))
            .filter((x) => x.id && x.quantity > 0)
            .sort((a, b) => a.id.localeCompare(b.id));

        return crypto
            .createHash("sha256")
            .update(JSON.stringify({
                type: "custom",
                boxId: String(item.boxId || "").trim(),
                items: sortedItems,
                cardId,
                cardMessage
            }))
            .digest("hex");
    }

    return crypto
        .createHash("sha256")
        .update(JSON.stringify({
            type: "standard",
            id: String(item.id || "").trim(),
            cardId,
            cardMessage
        }))
        .digest("hex");
}

/**
 * 2. Lấy hoặc khởi tạo giỏ hàng cho Customer
 */
async function getOrCreateCartId(conn, userId) {
    const [rows] = await conn.query(
        "SELECT cart_id FROM Carts WHERE user_id = ? LIMIT 1",
        [userId]
    );
    if (rows.length > 0) {
        return rows[0].cart_id;
    }
    const [result] = await conn.query(
        "INSERT INTO Carts (user_id) VALUES (?)",
        [userId]
    );
    return result.insertId;
}

/**
 * 3. Quy đổi mã code (VD: "CB-01", "SP-01", "VH-01") sang khóa chính ID trong DB & kiểm tra tồn kho
 */
async function resolveAndValidateConfig(conn, item, targetQty) {
    if (item.cardMessage && String(item.cardMessage).length > 250) {
        const err = new Error("Lời chúc thiệp không được vượt quá 250 ký tự.");
        err.statusCode = err.status = 400;
        throw err;
    }

    if (item.type === "custom") {
        const boxCode = String(item.boxId || "").trim();
        const subItems = Array.isArray(item.items) ? item.items : [];
        if (!boxCode || subItems.length === 0) {
            const err = new Error("Hộp quà tự phối phải có vỏ hộp và ít nhất 1 sản phẩm.");
            err.statusCode = err.status = 400;
            throw err;
        }

        const [boxRows] = await conn.query(
            "SELECT giftbox_id, box_code, name, price, stock FROM GiftBoxes WHERE box_code = ? OR giftbox_id = ?",
            [boxCode, Number(boxCode) || 0]
        );
        if (!boxRows.length) {
            const err = new Error(`Không tìm thấy vỏ hộp "${boxCode}".`);
            err.statusCode = err.status = 404;
            throw err;
        }
        const box = boxRows[0];
        if (box.stock < targetQty) {
            const err = new Error(`Vỏ hộp "${box.name}" chỉ còn ${box.stock} hộp.`);
            err.statusCode = err.status = 400;
            throw err;
        }

        const resolvedSubItems = [];
        for (const sub of subItems) {
            const pCode = String(sub.id || "").trim();
            const subQty = Math.floor(Number(sub.quantity));
            if (!pCode || subQty < 1) {
                const err = new Error("Số lượng món bên trong hộp không hợp lệ.");
                err.statusCode = err.status = 400;
                throw err;
            }
            const [pRows] = await conn.query(
                "SELECT product_id, product_code, name, price, stock, is_active FROM Products WHERE product_code = ? OR product_id = ?",
                [pCode, Number(pCode) || 0]
            );
            if (!pRows.length || !pRows[0].is_active) {
                const err = new Error(`Sản phẩm "${pCode}" không tồn tại hoặc đã ngừng bán.`);
                err.statusCode = err.status = 400;
                throw err;
            }
            const prod = pRows[0];
            if (prod.stock < subQty * targetQty) {
                const err = new Error(`Món "${prod.name}" không đủ tồn kho (cần ${subQty * targetQty}, còn ${prod.stock}).`);
                err.statusCode = err.status = 400;
                throw err;
            }
            resolvedSubItems.push({ product_id: prod.product_id, quantity: subQty });
        }

        return {
            kind: "custom",
            baseBox: box,
            subItems: resolvedSubItems
        };
    }

    // Trường hợp Combo hoặc Sản phẩm lẻ
    const code = String(item.id || "").trim();
    const [comboRows] = await conn.query(
        "SELECT combo_id, combo_code, name, stock, is_active FROM Combos WHERE combo_code = ? OR combo_id = ?",
        [code, Number(code) || 0]
    );
    if (comboRows.length > 0) {
        const combo = comboRows[0];
        if (!combo.is_active) {
            const err = new Error(`Combo "${combo.name}" đã ngừng kinh doanh.`);
            err.statusCode = err.status = 400;
            throw err;
        }
        if (combo.stock < targetQty) {
            const err = new Error(`Combo "${combo.name}" chỉ còn ${combo.stock} sản phẩm.`);
            err.statusCode = err.status = 400;
            throw err;
        }
        return { kind: "combo", combo_id: combo.combo_id };
    }

    const [prodRows] = await conn.query(
        "SELECT product_id, product_code, name, stock, is_active FROM Products WHERE product_code = ? OR product_id = ?",
        [code, Number(code) || 0]
    );
    if (prodRows.length > 0) {
        const prod = prodRows[0];
        if (!prod.is_active) {
            const err = new Error(`Sản phẩm "${prod.name}" đã ngừng kinh doanh.`);
            err.statusCode = err.status = 400;
            throw err;
        }
        if (prod.stock < targetQty) {
            const err = new Error(`Sản phẩm "${prod.name}" chỉ còn ${prod.stock} sản phẩm.`);
            err.statusCode = err.status = 400;
            throw err;
        }
        return { kind: "product", product_id: prod.product_id };
    }

    const err = new Error(`Không tìm thấy sản phẩm hoặc combo "${code}".`);
    err.statusCode = err.status = 404;
    throw err;
}

/**
 * 4. Lấy toàn bộ giỏ hàng của Customer (trả về đúng format tương thích cart.js)
 */
async function getCartByUserId(userId) {
    const pool = getPool();
    const conn = await pool.getConnection();
    try {
        const cartId = await getOrCreateCartId(conn, userId);

        const [rows] = await conn.query(
            `SELECT ci.cart_item_id, ci.product_id, ci.combo_id, ci.giftbox_id,
                    ci.card_id, ci.card_message, ci.quantity,
                    p.product_code, p.name AS product_name, p.price AS product_price, p.image_url AS product_image,
                    c.combo_code, c.name AS combo_name, c.price AS combo_price, c.image_url AS combo_image,
                    gb.box_code, gb.name AS box_name, gb.price AS box_price, gb.image_url AS box_image
             FROM Cart_Items ci
             LEFT JOIN Products p ON ci.product_id = p.product_id
             LEFT JOIN Combos c ON ci.combo_id = c.combo_id
             LEFT JOIN GiftBoxes gb ON ci.giftbox_id = gb.giftbox_id
             WHERE ci.cart_id = ?
             ORDER BY ci.cart_item_id DESC`,
            [cartId]
        );

        const customBoxIds = rows.filter((r) => r.giftbox_id).map((r) => r.giftbox_id);
        const subItemsMap = new Map();

        if (customBoxIds.length > 0) {
            const [subRows] = await conn.query(
                `SELECT gi.giftbox_id, gi.quantity, p.product_code, p.name, p.price
                 FROM GiftBox_Items gi
                 JOIN Products p ON gi.product_id = p.product_id
                 WHERE gi.giftbox_id IN (?)`,
                [customBoxIds]
            );
            for (const sub of subRows) {
                if (!subItemsMap.has(sub.giftbox_id)) subItemsMap.set(sub.giftbox_id, []);
                subItemsMap.get(sub.giftbox_id).push({
                    id: sub.product_code,
                    name: sub.name,
                    price: Number(sub.price),
                    quantity: sub.quantity
                });
            }
        }

        let subtotal = 0;
        const items = rows.map((r) => {
            if (r.giftbox_id) {
                const subItems = subItemsMap.get(r.giftbox_id) || [];
                const unitPrice = Number(r.box_price || 0) +
                    subItems.reduce((sum, x) => sum + x.price * x.quantity, 0);
                const lineTotal = unitPrice * r.quantity;
                subtotal += lineTotal;

                return {
                    cart_item_id: r.cart_item_id,
                    id: `custom-${r.cart_item_id}`,
                    type: "custom",
                    boxId: r.box_code,
                    name: r.box_name,
                    image: r.box_image,
                    items: subItems,
                    cardId: r.card_id || null,
                    cardMessage: r.card_message || null,
                    quantity: r.quantity,
                    unit_price: unitPrice,
                    line_total: lineTotal
                };
            }

            if (r.combo_id) {
                const unitPrice = Number(r.combo_price || 0);
                const lineTotal = unitPrice * r.quantity;
                subtotal += lineTotal;
                return {
                    cart_item_id: r.cart_item_id,
                    id: r.combo_code,
                    type: "combo",
                    name: r.combo_name,
                    image: r.combo_image,
                    cardId: r.card_id || null,
                    cardMessage: r.card_message || null,
                    quantity: r.quantity,
                    unit_price: unitPrice,
                    line_total: lineTotal
                };
            }

            const unitPrice = Number(r.product_price || 0);
            const lineTotal = unitPrice * r.quantity;
            subtotal += lineTotal;
            return {
                cart_item_id: r.cart_item_id,
                id: r.product_code,
                type: "product",
                name: r.product_name,
                image: r.product_image,
                cardId: r.card_id || null,
                cardMessage: r.card_message || null,
                quantity: r.quantity,
                unit_price: unitPrice,
                line_total: lineTotal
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

/**
 * 5. Thêm vào giỏ hàng (Tự động gộp số lượng nếu trùng config_hash)
 */
async function addItemToCart(userId, payload) {
    const addQty = Math.max(1, Math.floor(Number(payload.quantity || 1)));
    const configHash = buildConfigHash(payload);

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();
        const cartId = await getOrCreateCartId(conn, userId);

        const [existing] = await conn.query(
            "SELECT cart_item_id, quantity FROM Cart_Items WHERE cart_id = ? AND config_hash = ? FOR UPDATE",
            [cartId, configHash]
        );

        const targetQty = Math.min(
            (existing.length > 0 ? existing[0].quantity : 0) + addQty,
            MAX_QUANTITY
        );

        const resolved = await resolveAndValidateConfig(conn, payload, targetQty);

        if (existing.length > 0) {
            await conn.query(
                "UPDATE Cart_Items SET quantity = ? WHERE cart_item_id = ?",
                [targetQty, existing[0].cart_item_id]
            );
        } else {
            let productId = null;
            let comboId = null;
            let giftboxId = null;

            if (resolved.kind === "combo") comboId = resolved.combo_id;
            else if (resolved.kind === "product") productId = resolved.product_id;
            else if (resolved.kind === "custom") {
                const customBoxCode = `CUST-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
                const [boxInsert] = await conn.query(
                    `INSERT INTO GiftBoxes (box_code, name, description, price, image_url, stock)
                     VALUES (?, ?, ?, ?, ?, ?)`,
                    [
                        customBoxCode,
                        `Hộp quà tự thiết kế – ${resolved.baseBox.name}`,
                        `Cấu hình từ ${resolved.baseBox.box_code}`,
                        resolved.baseBox.price,
                        resolved.baseBox.image_url,
                        resolved.baseBox.stock
                    ]
                );
                giftboxId = boxInsert.insertId;

                for (const sub of resolved.subItems) {
                    await conn.query(
                        "INSERT INTO GiftBox_Items (giftbox_id, product_id, quantity) VALUES (?, ?, ?)",
                        [giftboxId, sub.product_id, sub.quantity]
                    );
                }
            }

            await conn.query(
                `INSERT INTO Cart_Items (cart_id, product_id, combo_id, giftbox_id, card_id, card_message, config_hash, quantity)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    cartId,
                    productId,
                    comboId,
                    giftboxId,
                    payload.cardId ? String(payload.cardId).trim() : null,
                    payload.cardMessage ? String(payload.cardMessage).trim() : null,
                    configHash,
                    targetQty
                ]
            );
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

/**
 * 6. Tăng / Giảm số lượng — Có kiểm quyền sở hữu userId (Chống IDOR)
 */
async function updateItemQuantity(userId, cartItemId, newQuantity) {
    const qty = Math.floor(Number(newQuantity));
    if (!Number.isFinite(qty)) {
        const err = new Error("Số lượng không hợp lệ.");
        err.statusCode = err.status = 400;
        throw err;
    }
    if (qty <= 0) {
        return await removeCartItem(userId, cartItemId);
    }
    if (qty > MAX_QUANTITY) {
        const err = new Error(`Số lượng tối đa cho mỗi dòng là ${MAX_QUANTITY}.`);
        err.statusCode = err.status = 400;
        throw err;
    }

    const pool = getPool();
    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [rows] = await conn.query(
            `SELECT ci.cart_item_id, ci.cart_id, ci.product_id, ci.combo_id, ci.giftbox_id
             FROM Cart_Items ci
             JOIN Carts c ON ci.cart_id = c.cart_id
             WHERE ci.cart_item_id = ? AND c.user_id = ?
             FOR UPDATE`,
            [cartItemId, userId]
        );

        if (!rows.length) {
            const err = new Error("Không tìm thấy sản phẩm trong giỏ hàng của bạn.");
            err.statusCode = err.status = 404;
            throw err;
        }

        const line = rows[0];
        if (line.combo_id) {
            const [cRows] = await conn.query("SELECT name, stock FROM Combos WHERE combo_id = ?", [line.combo_id]);
            if (cRows.length && cRows[0].stock < qty) {
                const err = new Error(`Combo "${cRows[0].name}" chỉ còn ${cRows[0].stock} sản phẩm.`);
                err.statusCode = err.status = 400;
                throw err;
            }
        } else if (line.product_id) {
            const [pRows] = await conn.query("SELECT name, stock FROM Products WHERE product_id = ?", [line.product_id]);
            if (pRows.length && pRows[0].stock < qty) {
                const err = new Error(`Sản phẩm "${pRows[0].name}" chỉ còn ${pRows[0].stock} sản phẩm.`);
                err.statusCode = err.status = 400;
                throw err;
            }
        } else if (line.giftbox_id) {
            const [subRows] = await conn.query(
                `SELECT gi.quantity, p.name, p.stock
                 FROM GiftBox_Items gi
                 JOIN Products p ON gi.product_id = p.product_id
                 WHERE gi.giftbox_id = ?`,
                [line.giftbox_id]
            );
            for (const sub of subRows) {
                if (sub.stock < sub.quantity * qty) {
                    const err = new Error(`Món "${sub.name}" bên trong hộp không đủ tồn kho.`);
                    err.statusCode = err.status = 400;
                    throw err;
                }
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

/**
 * 7. Xóa 1 dòng khỏi giỏ — Kiểm quyền sở hữu userId (Chống IDOR)
 */
async function removeCartItem(userId, cartItemId) {
    const pool = getPool();
    const [rows] = await pool.query(
        `SELECT ci.cart_item_id, ci.cart_id
         FROM Cart_Items ci
         JOIN Carts c ON ci.cart_id = c.cart_id
         WHERE ci.cart_item_id = ? AND c.user_id = ?`,
        [cartItemId, userId]
    );

    if (rows.length === 0) {
        const err = new Error("Không tìm thấy sản phẩm hoặc bạn không có quyền xóa.");
        err.statusCode = err.status = 404;
        throw err;
    }

    await pool.query("DELETE FROM Cart_Items WHERE cart_item_id = ?", [cartItemId]);
    await pool.query("UPDATE Carts SET updated_at = NOW() WHERE cart_id = ?", [rows[0].cart_id]);

    return await getCartByUserId(userId);
}

/**
 * 8. Đồng bộ giỏ hàng từ Guest localStorage sang MySQL khi Customer đăng nhập
 */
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