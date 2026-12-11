// server/src/services/order-status.js
const { getPool } = require("../../db");

class OrderError extends Error {
    constructor(status, code, message) {
        super(message);
        this.name = "OrderError";
        this.status = status;
        this.statusCode = status;
        this.code = code;
    }
}

const VALID_TRANSITIONS = {
    "Chờ xác nhận": ["Đã xác nhận", "Đang giao", "Đã hủy"],
    "Đã xác nhận": ["Đang giao", "Đã hủy"],
    "Đang giao": ["Hoàn tất", "Đã hủy"],
    "Hoàn tất": [],
    "Đã hủy": []
};

/**
 * Hoàn kho (Products, Combos, GiftBoxes, thiệp & món trong hộp tự phối)
 * và hoàn lượt voucher trong cùng transaction — đảm bảo chạy ĐÚNG 1 LẦN.
 */
async function restoreOrderInventoryAndVoucher(conn, orderId) {
    const [orders] = await conn.query(
        "SELECT order_id, voucher_id, status, inventory_restored FROM Orders WHERE order_id = ? FOR UPDATE",
        [orderId]
    );
    if (!orders.length) {
        throw new OrderError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    }

    const order = orders[0];
    if (Number(order.inventory_restored) === 1) {
        return { restored: false, reason: "ALREADY_RESTORED" };
    }

    // Đánh dấu đã hoàn kho ngay lập tức trên dòng đã khóa FOR UPDATE
    const [flagRes] = await conn.query(
        "UPDATE Orders SET inventory_restored = 1 WHERE order_id = ? AND inventory_restored = 0",
        [orderId]
    );
    if (flagRes.affectedRows === 0) {
        return { restored: false, reason: "ALREADY_RESTORED" };
    }

    const [items] = await conn.query(
        `SELECT order_item_id, product_id, combo_id, giftbox_id, quantity, is_custom, card_product_id
           FROM Order_Items
          WHERE order_id = ?`,
        [orderId]
    );

    const productAdds = new Map();
    const comboAdds = new Map();
    const boxAdds = new Map();

    const addMap = (map, id, qty) => {
        if (!id || qty <= 0) return;
        map.set(id, (map.get(id) || 0) + qty);
    };

    const customItemIds = [];
    for (const it of items) {
        const qty = Number(it.quantity) || 0;
        if (it.is_custom) {
            addMap(boxAdds, it.giftbox_id, qty);
            customItemIds.push({ orderItemId: it.order_item_id, boxQty: qty });
        } else if (it.combo_id) {
            addMap(comboAdds, it.combo_id, qty);
        } else if (it.product_id) {
            addMap(productAdds, it.product_id, qty);
        }
        if (it.card_product_id) {
            addMap(productAdds, it.card_product_id, qty);
        }
    }

    if (customItemIds.length > 0) {
        const [contents] = await conn.query(
            "SELECT order_item_id, product_id, quantity FROM Order_Item_Contents WHERE order_item_id IN (?)",
            [customItemIds.map((x) => x.orderItemId)]
        );
        const boxQtyByItem = new Map(customItemIds.map((x) => [x.orderItemId, x.boxQty]));
        for (const c of contents) {
            const boxQty = boxQtyByItem.get(c.order_item_id) || 0;
            addMap(productAdds, c.product_id, (Number(c.quantity) || 0) * boxQty);
        }
    }

    for (const [id, qty] of [...productAdds.entries()].sort((a, b) => a[0] - b[0])) {
        await conn.query("UPDATE Products SET stock = stock + ? WHERE product_id = ?", [qty, id]);
    }
    for (const [id, qty] of [...comboAdds.entries()].sort((a, b) => a[0] - b[0])) {
        await conn.query("UPDATE Combos SET stock = stock + ? WHERE combo_id = ?", [qty, id]);
    }
    for (const [id, qty] of [...boxAdds.entries()].sort((a, b) => a[0] - b[0])) {
        await conn.query("UPDATE GiftBoxes SET stock = stock + ? WHERE giftbox_id = ?", [qty, id]);
    }

    // Hoàn lượt sử dụng voucher (nếu đơn có áp mã)
    const [usages] = await conn.query(
        "SELECT usage_id, voucher_id FROM VoucherUsages WHERE order_id = ? AND status = 'Đã dùng' FOR UPDATE",
        [orderId]
    );
    if (usages.length > 0) {
        await conn.query(
            "UPDATE VoucherUsages SET status = 'Đã hoàn', released_at = NOW() WHERE usage_id = ?",
            [usages[0].usage_id]
        );
        await conn.query(
            "UPDATE Vouchers SET used_count = GREATEST(used_count - 1, 0) WHERE voucher_id = ?",
            [usages[0].voucher_id]
        );
    }

    return { restored: true };
}

/**
 * Chuyển trạng thái đơn hàng có kiểm tra luồng hợp lệ + transaction.
 * actor: { role: 'Admin' | 'Customer' | 'Guest', userId?: number }
 */
async function transitionOrderStatus(orderId, nextStatus, actor = {}) {
    const target = String(nextStatus || "").trim();
    if (!Object.prototype.hasOwnProperty.call(VALID_TRANSITIONS, target)) {
        throw new OrderError(400, "INVALID_STATUS", `Trạng thái "${target}" không hợp lệ.`);
    }

    const conn = await getPool().getConnection();
    try {
        await conn.beginTransaction();

        const [rows] = await conn.query(
            "SELECT order_id, user_id, status, inventory_restored FROM Orders WHERE order_id = ? FOR UPDATE",
            [orderId]
        );
        if (!rows.length) {
            throw new OrderError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
        }

        const order = rows[0];
        const isAdmin = actor.role === "Admin" || actor.role === "Quản trị viên";

        // Khách hàng / Guest chỉ được phép hủy đơn khi đang "Chờ xác nhận"
        if (!isAdmin) {
            if (target !== "Đã hủy") {
                throw new OrderError(403, "FORBIDDEN_STATUS", "Bạn không có quyền cập nhật trạng thái này.");
            }
            if (actor.userId && order.user_id !== Number(actor.userId)) {
                throw new OrderError(403, "ORDER_USER_MISMATCH", "Đơn hàng không thuộc tài khoản của bạn.");
            }
            if (order.status !== "Chờ xác nhận") {
                throw new OrderError(409, "CANNOT_CANCEL", "Chỉ có thể hủy đơn hàng khi đang chờ xác nhận.");
            }
        }

        // Idempotent nếu đã ở đúng trạng thái đích
        if (order.status === target) {
            await conn.commit();
            return {
                orderId: order.order_id,
                previousStatus: order.status,
                status: order.status,
                inventoryRestored: Boolean(order.inventory_restored)
            };
        }

        const allowed = VALID_TRANSITIONS[order.status] || [];
        if (!allowed.includes(target)) {
            throw new OrderError(
                409,
                "INVALID_TRANSITION",
                `Không thể chuyển đơn từ "${order.status}" sang "${target}".`
            );
        }

        let inventoryRestored = Boolean(order.inventory_restored);
        if (target === "Đã hủy") {
            const res = await restoreOrderInventoryAndVoucher(conn, order.order_id);
            inventoryRestored = inventoryRestored || res.restored;
            await conn.query("UPDATE Shipping SET status = 'Đã hủy' WHERE order_id = ?", [order.order_id]);
            await conn.query(
                "UPDATE Payments SET status = 'Đã hủy' WHERE order_id = ? AND status = 'Chờ thanh toán'",
                [order.order_id]
            );
        } else if (target === "Đang giao") {
            await conn.query("UPDATE Shipping SET status = 'Đang giao' WHERE order_id = ?", [order.order_id]);
        } else if (target === "Hoàn tất") {
            await conn.query(
                "UPDATE Shipping SET status = 'Đã giao', delivered_at = COALESCE(delivered_at, NOW()) WHERE order_id = ?",
                [order.order_id]
            );
            await conn.query(
                "UPDATE Payments SET status = 'Đã thanh toán', paid_at = COALESCE(paid_at, NOW()) WHERE order_id = ? AND status = 'Chờ thanh toán'",
                [order.order_id]
            );
        }

        await conn.query("UPDATE Orders SET status = ? WHERE order_id = ?", [target, order.order_id]);
        await conn.commit();

        return {
            orderId: order.order_id,
            previousStatus: order.status,
            status: target,
            inventoryRestored
        };
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
}

module.exports = {
    OrderError,
    VALID_TRANSITIONS,
    restoreOrderInventoryAndVoucher,
    transitionOrderStatus
};