// server/src/services/admin-orders.js
const { getOrderCustomBoxDetails, toVnd } = require("./custom-box");

const VALID_STATUSES = ["Chờ xác nhận", "Đang giao", "Hoàn tất", "Đã hủy"];

// Quy tắc chuyển trạng thái hợp lệ (máy trạng thái 1 chiều)
const ALLOWED_TRANSITIONS = {
    "Chờ xác nhận": ["Đang giao", "Đã hủy"],
    "Đang giao": ["Hoàn tất", "Đã hủy"],
    "Hoàn tất": [],
    "Đã hủy": []
};

class AdminOrderError extends Error {
    constructor(status, code, message, detail = null) {
        super(message);
        this.status = status;
        this.code = code;
        this.detail = detail || message;
    }
}

function formatDateTime(val) {
    if (!val) return null;
    const d = val instanceof Date ? val : new Date(val);
    if (Number.isNaN(d.getTime())) return String(val);
    const pad = (n) => String(n).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// 1. Danh sách đơn hàng (tìm kiếm & lọc theo trạng thái)
async function listOrders(pool, { q = "", status = "" } = {}) {
    const conditions = [];
    const params = [];

    if (status && status !== "all") {
        if (!VALID_STATUSES.includes(status)) {
            throw new AdminOrderError(400, "INVALID_STATUS", "Trạng thái lọc không hợp lệ.");
        }
        conditions.push("o.status = ?");
        params.push(status);
    }

    const keyword = String(q || "").trim();
    if (keyword) {
        const numericId = keyword.replace(/^#?(DH|ORD)-?/i, "");
        if (/^\d+$/.test(numericId)) {
            conditions.push("(o.order_id = ? OR s.receiver_name LIKE ? OR s.phone LIKE ? OR u.full_name LIKE ?)");
            params.push(Number(numericId), `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
        } else {
            conditions.push("(s.receiver_name LIKE ? OR s.phone LIKE ? OR u.full_name LIKE ? OR u.email LIKE ?)");
            params.push(`%${keyword}%`, `%${keyword}%`, `%${keyword}%`, `%${keyword}%`);
        }
    }

    const whereClause = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";

    const [rows] = await pool.query(
        `SELECT
            o.order_id, o.user_id, o.total_amount, o.discount_amount, o.status, o.order_date, o.note,
            u.full_name AS customer_name, u.email AS customer_email, u.phone AS customer_phone,
            s.receiver_name, s.phone AS receiver_phone, s.address AS shipping_address,
            s.shipping_fee, s.status AS shipping_status,
            p.method AS payment_method, p.status AS payment_status,
            v.code AS voucher_code,
            (SELECT COUNT(*) FROM Order_Items oi WHERE oi.order_id = o.order_id) AS item_lines,
            (SELECT COUNT(*) FROM Order_Items oi WHERE oi.order_id = o.order_id AND oi.is_custom = 1) AS custom_box_count
         FROM Orders o
         JOIN Users u ON u.user_id = o.user_id
         LEFT JOIN Shipping s ON s.order_id = o.order_id
         LEFT JOIN Payments p ON p.order_id = o.order_id
         LEFT JOIN Vouchers v ON v.voucher_id = o.voucher_id
         ${whereClause}
         ORDER BY o.order_date DESC, o.order_id DESC`,
        params
    );

    return rows.map((r) => ({
        orderId: r.order_id,
        orderCode: `DH-${String(r.order_id).padStart(4, "0")}`,
        orderDate: formatDateTime(r.order_date),
        status: r.status,
        allowedNextStatuses: ALLOWED_TRANSITIONS[r.status] || [],
        customer: {
            userId: r.user_id,
            name: r.customer_name,
            email: r.customer_email,
            phone: r.customer_phone
        },
        shipping: {
            receiverName: r.receiver_name || r.customer_name,
            phone: r.receiver_phone || r.customer_phone || "",
            address: r.shipping_address || "",
            shippingFee: toVnd(r.shipping_fee || 0),
            status: r.shipping_status || null
        },
        payment: {
            method: r.payment_method || "COD",
            status: r.payment_status || "Chờ thanh toán"
        },
        voucherCode: r.voucher_code || null,
        discountAmount: toVnd(r.discount_amount || 0),
        totalAmount: toVnd(r.total_amount),
        itemLines: Number(r.item_lines || 0),
        hasCustomBox: Number(r.custom_box_count || 0) > 0,
        note: r.note || ""
    }));
}

// 2. Chi tiết 1 đơn hàng (Người nhận + Hộp tự phối + Hộp sẵn + Combo + Món lẻ + Thiệp)
async function getOrderDetail(pool, orderId) {
    const id = Number(orderId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new AdminOrderError(400, "INVALID_ORDER_ID", "Mã đơn hàng không hợp lệ.");
    }

    const [orders] = await pool.query(
        `SELECT
            o.order_id, o.user_id, o.voucher_id, o.total_amount, o.discount_amount, o.status, o.order_date, o.note,
            u.full_name AS customer_name, u.email AS customer_email, u.phone AS customer_phone,
            s.receiver_name, s.phone AS receiver_phone, s.address AS shipping_address,
            s.carrier, s.tracking_code, s.shipping_fee, s.status AS shipping_status, s.delivered_at,
            p.method AS payment_method, p.amount AS payment_amount, p.status AS payment_status,
            p.transaction_code, p.paid_at,
            v.code AS voucher_code
         FROM Orders o
         JOIN Users u ON u.user_id = o.user_id
         LEFT JOIN Shipping s ON s.order_id = o.order_id
         LEFT JOIN Payments p ON p.order_id = o.order_id
         LEFT JOIN Vouchers v ON v.voucher_id = o.voucher_id
         WHERE o.order_id = ?`,
        [id]
    );

    const order = orders[0];
    if (!order) {
        throw new AdminOrderError(404, "ORDER_NOT_FOUND", `Không tìm thấy đơn hàng #${id}.`);
    }

    // Lấy chi tiết các hộp tự phối qua helper chuẩn từ custom-box.js
    const customBoxes = await getOrderCustomBoxDetails(pool, id);

    // Lấy các dòng sản phẩm thông thường (món lẻ / thiệp lẻ / combo / hộp có sẵn)
    const [standardRows] = await pool.query(
        `SELECT
            oi.order_item_id, oi.product_id, oi.combo_id, oi.giftbox_id,
            oi.quantity, oi.unit_price, oi.card_product_id, oi.card_message, oi.card_price,
            p.product_code, p.name AS product_name, p.category AS product_category,
            c.combo_code, c.name AS combo_name,
            gb.box_code, gb.name AS box_name,
            cp.product_code AS card_code, cp.name AS card_name
         FROM Order_Items oi
         LEFT JOIN Products p ON p.product_id = oi.product_id
         LEFT JOIN Combos c ON c.combo_id = oi.combo_id
         LEFT JOIN GiftBoxes gb ON gb.giftbox_id = oi.giftbox_id
         LEFT JOIN Products cp ON cp.product_id = oi.card_product_id
         WHERE oi.order_id = ? AND oi.is_custom = 0
         ORDER BY oi.order_item_id`,
        [id]
    );

    const standardItems = standardRows.map((row) => {
        let itemType = "product";
        let code = row.product_code;
        let name = row.product_name;

        if (row.combo_id) {
            itemType = "combo";
            code = row.combo_code;
            name = row.combo_name;
        } else if (row.giftbox_id) {
            itemType = "giftbox";
            code = row.box_code;
            name = row.box_name;
        } else if (row.product_category === "Thiệp") {
            itemType = "card";
        }

        const unitPrice = toVnd(row.unit_price);
        return {
            orderItemId: row.order_item_id,
            itemType,
            code,
            name,
            quantity: row.quantity,
            unitPrice,
            lineTotal: unitPrice * row.quantity,
            card: row.card_code
                ? { code: row.card_code, name: row.card_name, price: toVnd(row.card_price || 0) }
                : null,
            cardMessage: row.card_message || null
        };
    });

    return {
        orderId: order.order_id,
        orderCode: `DH-${String(order.order_id).padStart(4, "0")}`,
        orderDate: formatDateTime(order.order_date),
        status: order.status,
        allowedNextStatuses: ALLOWED_TRANSITIONS[order.status] || [],
        note: order.note || "",
        customer: {
            userId: order.user_id,
            name: order.customer_name,
            email: order.customer_email,
            phone: order.customer_phone || ""
        },
        shipping: {
            receiverName: order.receiver_name || order.customer_name,
            phone: order.receiver_phone || order.customer_phone || "",
            address: order.shipping_address || "Chưa cập nhật địa chỉ",
            carrier: order.carrier || "",
            trackingCode: order.tracking_code || "",
            shippingFee: toVnd(order.shipping_fee || 0),
            status: order.shipping_status || "Đang chuẩn bị",
            deliveredAt: formatDateTime(order.delivered_at)
        },
        payment: {
            method: order.payment_method || "COD",
            amount: toVnd(order.payment_amount ?? order.total_amount),
            status: order.payment_status || "Chờ thanh toán",
            transactionCode: order.transaction_code || "",
            paidAt: formatDateTime(order.paid_at)
        },
        voucherCode: order.voucher_code || null,
        discountAmount: toVnd(order.discount_amount || 0),
        totalAmount: toVnd(order.total_amount),
        customBoxes,
        standardItems
    };
}

// 3. Hoàn kho khi hủy đơn (chạy trong transaction)
async function restoreOrderInventory(conn, orderId) {
    const [items] = await conn.query(
        `SELECT order_item_id, product_id, combo_id, giftbox_id, quantity, is_custom, card_product_id
           FROM Order_Items
          WHERE order_id = ?`,
        [orderId]
    );

    const productIncrements = new Map(); // product_id -> qty
    const comboIncrements = new Map();   // combo_id -> qty
    const boxIncrements = new Map();     // giftbox_id -> qty

    const addMap = (map, id, qty) => {
        if (!id || !qty) return;
        map.set(id, (map.get(id) || 0) + qty);
    };

    const customOrderItemIds = [];

    for (const item of items) {
        const lineQty = Number(item.quantity) || 0;
        if (lineQty <= 0) continue;

        // Hoàn thiệp đi kèm nếu có
        if (item.card_product_id) {
            addMap(productIncrements, item.card_product_id, lineQty);
        }

        if (item.is_custom === 1) {
            // Hộp tự phối: hoàn vỏ hộp + chuẩn bị hoàn từng món trong Order_Item_Contents
            addMap(boxIncrements, item.giftbox_id, lineQty);
            customOrderItemIds.push({ orderItemId: item.order_item_id, boxQty: lineQty });
        } else if (item.product_id) {
            addMap(productIncrements, item.product_id, lineQty);
        } else if (item.combo_id) {
            addMap(comboIncrements, item.combo_id, lineQty);
        } else if (item.giftbox_id) {
            addMap(boxIncrements, item.giftbox_id, lineQty);
        }
    }

    if (customOrderItemIds.length > 0) {
        const boxQtyByLine = new Map(customOrderItemIds.map((x) => [x.orderItemId, x.boxQty]));
        const [contents] = await conn.query(
            `SELECT order_item_id, product_id, quantity
               FROM Order_Item_Contents
              WHERE order_item_id IN (?)`,
            [customOrderItemIds.map((x) => x.orderItemId)]
        );
        for (const c of contents) {
            const boxQty = boxQtyByLine.get(c.order_item_id) || 1;
            addMap(productIncrements, c.product_id, Number(c.quantity) * boxQty);
        }
    }

    for (const [productId, qty] of productIncrements.entries()) {
        await conn.query("UPDATE Products SET stock = stock + ? WHERE product_id = ?", [qty, productId]);
    }
    for (const [comboId, qty] of comboIncrements.entries()) {
        await conn.query("UPDATE Combos SET stock = stock + ? WHERE combo_id = ?", [qty, comboId]);
    }
    for (const [giftboxId, qty] of boxIncrements.entries()) {
        await conn.query("UPDATE GiftBoxes SET stock = stock + ? WHERE giftbox_id = ?", [qty, giftboxId]);
    }

    return {
        restoredProducts: productIncrements.size,
        restoredCombos: comboIncrements.size,
        restoredBoxes: boxIncrements.size
    };
}

// 4. Cập nhật trạng thái đơn hàng + kích hoạt hoàn kho nếu chuyển sang 'Đã hủy'
async function updateOrderStatus(pool, orderId, payload = {}) {
    const id = Number(orderId);
    if (!Number.isInteger(id) || id <= 0) {
        throw new AdminOrderError(400, "INVALID_ORDER_ID", "Mã đơn hàng không hợp lệ.");
    }

    const nextStatus = String(payload.status || "").trim();
    if (!VALID_STATUSES.includes(nextStatus)) {
        throw new AdminOrderError(400, "INVALID_STATUS", "Trạng thái đơn hàng không hợp lệ.");
    }

    const carrier = payload.carrier !== undefined ? String(payload.carrier || "").trim().slice(0, 50) : undefined;
    const trackingCode = payload.trackingCode !== undefined ? String(payload.trackingCode || "").trim().slice(0, 50) : undefined;

    const conn = await pool.getConnection();
    try {
        await conn.beginTransaction();

        const [rows] = await conn.query(
            "SELECT order_id, status FROM Orders WHERE order_id = ? FOR UPDATE",
            [id]
        );
        const order = rows[0];
        if (!order) {
            throw new AdminOrderError(404, "ORDER_NOT_FOUND", `Không tìm thấy đơn hàng #${id}.`);
        }

        const currentStatus = order.status;
        if (currentStatus === nextStatus) {
            // Cho phép cập nhật thông tin vận đơn nếu đơn đang ở 'Đang giao'
            if (currentStatus === "Đang giao" && (carrier !== undefined || trackingCode !== undefined)) {
                await conn.query(
                    `UPDATE Shipping
                        SET carrier = COALESCE(?, carrier),
                            tracking_code = COALESCE(?, tracking_code)
                      WHERE order_id = ?`,
                    [carrier || null, trackingCode || null, id]
                );
                await conn.commit();
                return await getOrderDetail(pool, id);
            }
            throw new AdminOrderError(400, "UNCHANGED_STATUS", `Đơn hàng đang ở trạng thái "${currentStatus}".`);
        }

        const allowed = ALLOWED_TRANSITIONS[currentStatus] || [];
        if (!allowed.includes(nextStatus)) {
            throw new AdminOrderError(
                409,
                "INVALID_STATUS_TRANSITION",
                `Không thể chuyển trạng thái từ "${currentStatus}" sang "${nextStatus}".`
            );
        }

        await conn.query("UPDATE Orders SET status = ? WHERE order_id = ?", [nextStatus, id]);

        let restocked = false;
        if (nextStatus === "Đang giao") {
            await conn.query(
                `UPDATE Shipping
                    SET status = 'Đang giao',
                        carrier = COALESCE(?, carrier),
                        tracking_code = COALESCE(?, tracking_code)
                  WHERE order_id = ?`,
                [carrier || null, trackingCode || null, id]
            );
        } else if (nextStatus === "Hoàn tất") {
            await conn.query(
                `UPDATE Shipping
                    SET status = 'Đã giao',
                        delivered_at = COALESCE(delivered_at, NOW())
                  WHERE order_id = ?`,
                [id]
            );
            await conn.query(
                `UPDATE Payments
                    SET status = 'Thành công',
                        paid_at = COALESCE(paid_at, NOW())
                  WHERE order_id = ? AND status = 'Chờ thanh toán'`,
                [id]
            );
        } else if (nextStatus === "Đã hủy") {
            await restoreOrderInventory(conn, id);
            restocked = true;
            await conn.query(
                `UPDATE Payments
                    SET status = 'Thất bại'
                  WHERE order_id = ? AND status = 'Chờ thanh toán'`,
                [id]
            );
        }

        await conn.commit();

        const detail = await getOrderDetail(pool, id);
        return { ...detail, restocked };
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
}

module.exports = {
    AdminOrderError,
    VALID_STATUSES,
    ALLOWED_TRANSITIONS,
    listOrders,
    getOrderDetail,
    restoreOrderInventory,
    updateOrderStatus
};