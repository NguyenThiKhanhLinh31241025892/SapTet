// server/src/services/orders.js
const crypto = require("node:crypto");
const { getPool } = require("../../db");
const { quoteCart } = require("./pricing");
const { snapshotToOrder } = require("./custom-box");
const { evaluateVoucher } = require("./vouchers");
const { OrderError } = require("./order-status");

const ALLOWED_PAYMENT_METHODS = new Set(["COD", "VNPAY", "BANK_TRANSFER"]);
const GUEST_TOKEN_TTL_DAYS = 30;

function hashToken(rawToken) {
    return crypto.createHash("sha256").update(String(rawToken)).digest("hex");
}

function normalizeCheckoutInput(body, user) {
    if (!body || typeof body !== "object") {
        throw new OrderError(400, "INVALID_BODY", "Dữ liệu đặt hàng không hợp lệ.");
    }

    const recipient = body.recipient || {};
    const shipping = body.shipping || {};

    const name = String(recipient.name || "").trim();
    const phone = String(recipient.phone || "").trim();
    const email = String(recipient.email || "").trim();

    if (name.length < 2 || name.length > 100) {
        throw new OrderError(400, "INVALID_RECIPIENT", "Vui lòng nhập họ tên người nhận hợp lệ.");
    }
    if (!/^[0-9+\s()-]{8,16}$/.test(phone)) {
        throw new OrderError(400, "INVALID_PHONE", "Số điện thoại người nhận không hợp lệ.");
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new OrderError(400, "INVALID_EMAIL", "Email người nhận không hợp lệ.");
    }

    const province = String(shipping.province || "").trim();
    const district = String(shipping.district || "").trim();
    const ward = String(shipping.ward || "").trim();
    const street = String(shipping.address || "").trim();
    const note = String(shipping.note || body.note || "").trim().slice(0, 255);

    if (!province || !street) {
        throw new OrderError(400, "INVALID_ADDRESS", "Vui lòng nhập đầy đủ tỉnh/thành và địa chỉ nhận hàng.");
    }

    const fullAddress = [street, ward, district, province].filter(Boolean).join(", ").slice(0, 255);

    const paymentMethod = String(body.paymentMethod || "COD").trim().toUpperCase();
    if (!ALLOWED_PAYMENT_METHODS.has(paymentMethod)) {
        throw new OrderError(400, "INVALID_PAYMENT_METHOD", "Phương thức thanh toán không được hỗ trợ.");
    }

    const voucherCode = body.voucherCode ? String(body.voucherCode).trim().toUpperCase() : null;
    const userId = user && user.user_id ? Number(user.user_id) : null;

    return {
        userId,
        recipient: { name, phone, email: email || null },
        shipping: { province, fullAddress },
        note: note || null,
        paymentMethod,
        voucherCode,
        items: body.items
    };
}

/**
 * Khóa các dòng tồn kho theo thứ tự tăng dần ID (tránh deadlock) và trừ kho.
 */
async function lockAndDeductStock(conn, resolvedLines) {
    const productNeeds = new Map();
    const comboNeeds = new Map();
    const boxNeeds = new Map();

    for (const line of resolvedLines) {
        for (const n of line.stockNeeds) {
            const [kind, idStr] = n.key.split(":");
            const id = Number(idStr);
            const target = kind === "product" ? productNeeds : kind === "combo" ? comboNeeds : boxNeeds;
            const prev = target.get(id) || { id, name: n.name, need: 0 };
            prev.need += n.need;
            target.set(id, prev);
        }
    }

    // 1. Products
    for (const item of [...productNeeds.values()].sort((a, b) => a.id - b.id)) {
        const [rows] = await conn.query(
            "SELECT product_id, name, stock, is_active FROM Products WHERE product_id = ? FOR UPDATE",
            [item.id]
        );
        if (!rows.length || !rows[0].is_active) {
            throw new OrderError(404, "ITEM_NOT_FOUND", `Sản phẩm "${item.name}" đã ngừng bán.`);
        }
        if (rows[0].stock < item.need) {
            throw new OrderError(
                409,
                "OUT_OF_STOCK",
                `"${rows[0].name}" không đủ tồn kho (cần ${item.need}, còn ${rows[0].stock}).`
            );
        }
        await conn.query("UPDATE Products SET stock = stock - ? WHERE product_id = ?", [item.need, item.id]);
    }

    // 2. Combos
    for (const item of [...comboNeeds.values()].sort((a, b) => a.id - b.id)) {
        const [rows] = await conn.query(
            "SELECT combo_id, name, stock, is_active FROM Combos WHERE combo_id = ? FOR UPDATE",
            [item.id]
        );
        if (!rows.length || !rows[0].is_active) {
            throw new OrderError(404, "ITEM_NOT_FOUND", `Combo "${item.name}" đã ngừng bán.`);
        }
        if (rows[0].stock < item.need) {
            throw new OrderError(
                409,
                "OUT_OF_STOCK",
                `"${rows[0].name}" không đủ tồn kho (cần ${item.need}, còn ${rows[0].stock}).`
            );
        }
        await conn.query("UPDATE Combos SET stock = stock - ? WHERE combo_id = ?", [item.need, item.id]);
    }

    // 3. GiftBoxes
    for (const item of [...boxNeeds.values()].sort((a, b) => a.id - b.id)) {
        const [rows] = await conn.query(
            "SELECT giftbox_id, name, stock FROM GiftBoxes WHERE giftbox_id = ? FOR UPDATE",
            [item.id]
        );
        if (!rows.length) {
            throw new OrderError(404, "BOX_NOT_FOUND", `Vỏ hộp "${item.name}" không tồn tại.`);
        }
        if (rows[0].stock < item.need) {
            throw new OrderError(
                409,
                "OUT_OF_STOCK",
                `Vỏ hộp "${rows[0].name}" không đủ tồn kho (cần ${item.need}, còn ${rows[0].stock}).`
            );
        }
        await conn.query("UPDATE GiftBoxes SET stock = stock - ? WHERE giftbox_id = ?", [item.need, item.id]);
    }
}

/**
 * Khóa và trừ lượt dùng voucher trong cùng transaction tạo đơn (hỗ trợ cả Guest & Customer).
 */
async function lockAndApplyVoucher(conn, { code, subtotal, userId }) {
    if (!code) return { voucherId: null, discountAmount: 0 };

    const [vRows] = await conn.query(
        `SELECT voucher_id AS id, code, discount_type AS discountType, discount_value AS discountValue,
                max_discount_value AS maxDiscountValue, min_order_value AS minOrderValue,
                DATE_FORMAT(start_date, '%Y-%m-%d') AS startDate,
                DATE_FORMAT(end_date, '%Y-%m-%d') AS endDate,
                usage_limit AS usageLimit, used_count AS usedCount,
                usage_limit_per_user AS usageLimitPerUser, audience, is_active AS isActive,
                (CURDATE() < start_date) AS notStarted,
                (CURDATE() > end_date) AS expired
           FROM Vouchers
          WHERE code = ?
          LIMIT 1
          FOR UPDATE`,
        [code]
    );

    if (!vRows.length) {
        throw new OrderError(404, "VOUCHER_NOT_FOUND", "Mã giảm giá không tồn tại.");
    }

    const r = vRows[0];
    const voucher = {
        id: r.id,
        code: r.code,
        discountType: r.discountType,
        discountValue: Number(r.discountValue),
        maxDiscountValue: r.maxDiscountValue === null ? null : Number(r.maxDiscountValue),
        minOrderValue: r.minOrderValue === null ? null : Number(r.minOrderValue),
        startDate: r.startDate,
        endDate: r.endDate,
        usageLimit: r.usageLimit === null ? null : Number(r.usageLimit),
        usedCount: Number(r.usedCount),
        usageLimitPerUser: Number(r.usageLimitPerUser),
        audience: r.audience,
        isActive: Boolean(r.isActive),
        notStarted: Boolean(r.notStarted),
        expired: Boolean(r.expired)
    };

    let userInfo = null;
    if (userId) {
        const [[ordStat]] = await conn.query(
            `SELECT COUNT(*) AS total, COALESCE(SUM(status = 'Hoàn tất'), 0) AS completed
               FROM Orders WHERE user_id = ? AND status <> 'Đã hủy'`,
            [userId]
        );
        const [[useStat]] = await conn.query(
            "SELECT COUNT(*) AS total FROM VoucherUsages WHERE voucher_id = ? AND user_id = ? AND status = 'Đã dùng'",
            [voucher.id, userId]
        );
        userInfo = {
            orderCount: Number(ordStat.total),
            completedCount: Number(ordStat.completed),
            usedByUser: Number(useStat.total)
        };
    }

    const discountAmount = evaluateVoucher(voucher, subtotal, userInfo);

    const [upd] = await conn.query(
        `UPDATE Vouchers
            SET used_count = used_count + 1
          WHERE voucher_id = ? AND (usage_limit IS NULL OR used_count < usage_limit)`,
        [voucher.id]
    );
    if (upd.affectedRows === 0) {
        throw new OrderError(422, "USAGE_LIMIT_REACHED", "Mã giảm giá đã hết lượt sử dụng.");
    }

    return { voucherId: voucher.id, discountAmount };
}

/**
 * Tạo đơn hàng mới (Guest hoặc Customer) trong 1 transaction nguyên tử.
 */
async function createOrder(body, user = null) {
    const input = normalizeCheckoutInput(body, user);
    const conn = await getPool().getConnection();

    try {
        await conn.beginTransaction();

        // 1. Server tự tính lại toàn bộ giá sản phẩm, cấu hình hộp và phí ship từ MySQL
        const quote = await quoteCart(
            {
                items: input.items,
                province: input.shipping.province,
                userId: input.userId
            },
            conn
        );

        // 2. Khóa tồn kho & trừ kho thực tế
        await lockAndDeductStock(conn, quote._resolved);

        // 3. Khóa & áp voucher (nếu có)
        const { voucherId, discountAmount } = await lockAndApplyVoucher(conn, {
            code: input.voucherCode,
            subtotal: quote.subtotal,
            userId: input.userId
        });

        const shippingFee = Number(quote.shippingFee || 0);
        const totalAmount = Math.max(0, quote.subtotal - discountAmount + shippingFee);

        // 4. Lưu Orders
        const orderNote = [
            input.note,
            !input.userId && input.recipient.email ? `Email Guest: ${input.recipient.email}` : null
        ]
            .filter(Boolean)
            .join(" | ") || null;

        const [orderRes] = await conn.query(
            `INSERT INTO Orders (user_id, voucher_id, total_amount, discount_amount, status, note)
             VALUES (?, ?, ?, ?, 'Chờ xác nhận', ?)`,
            [input.userId, voucherId, totalAmount, discountAmount, orderNote]
        );
        const orderId = orderRes.insertId;

        // 5. Ghi nhận VoucherUsages (nếu có user_id và voucher_id)
        if (voucherId && input.userId) {
            await conn.query(
                `INSERT INTO VoucherUsages (voucher_id, user_id, order_id, discount_amount, status)
                 VALUES (?, ?, ?, ?, 'Đã dùng')`,
                [voucherId, input.userId, orderId, discountAmount]
            );
        }

        // 6. Lưu từng dòng Order_Items & Order_Item_Contents (giữ nguyên cấu hình hộp tự phối)
        for (const line of quote._resolved) {
            if (line.type === "custom") {
                await snapshotToOrder(conn, orderId, line);
            } else {
                const productId = line.type === "product" ? line.id : null;
                const comboId = line.type === "combo" ? line.id : null;
                await conn.query(
                    `INSERT INTO Order_Items
                       (order_id, product_id, combo_id, quantity, unit_price, is_custom,
                        card_product_id, card_message, card_price)
                     VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)`,
                    [
                        orderId,
                        productId,
                        comboId,
                        line.quantity,
                        line.unitPrice,
                        line.card ? line.card.productId : null,
                        line.cardMessage || null,
                        line.card ? line.cardPrice : null
                    ]
                );
            }
        }

        // 7. Lưu Shipping
        await conn.query(
            `INSERT INTO Shipping (order_id, receiver_name, phone, address, shipping_fee, status)
             VALUES (?, ?, ?, ?, ?, 'Đang chuẩn bị')`,
            [orderId, input.recipient.name, input.recipient.phone, input.shipping.fullAddress, shippingFee]
        );

        // 8. Lưu Payments
        await conn.query(
            `INSERT INTO Payments (order_id, method, amount, status)
             VALUES (?, ?, ?, 'Chờ thanh toán')`,
            [orderId, input.paymentMethod, totalAmount]
        );

        // 9. Sinh token tra cứu an toàn cho Guest (chỉ lưu SHA-256 hash trong DB)
        let guestLookupToken = null;
        if (!input.userId) {
            guestLookupToken = crypto.randomBytes(32).toString("hex");
            const tokenHash = hashToken(guestLookupToken);
            await conn.query(
                `INSERT INTO GuestOrderTokens (order_id, token_hash, expires_at)
                 VALUES (?, ?, DATE_ADD(NOW(), INTERVAL ? DAY))`,
                [orderId, tokenHash, GUEST_TOKEN_TTL_DAYS]
            );
        }

        await conn.commit();

        return {
            orderId,
            orderCode: `ST-${String(orderId).padStart(6, "0")}`,
            isGuest: !input.userId,
            guestLookupToken,
            status: "Chờ xác nhận",
            paymentMethod: input.paymentMethod,
            subtotal: quote.subtotal,
            discountAmount,
            shippingFee,
            totalAmount
        };
    } catch (err) {
        await conn.rollback();
        throw err;
    } finally {
        conn.release();
    }
}

/**
 * Tra cứu chi tiết đơn hàng (cho Customer sở hữu đơn, Admin, hoặc Guest có token hợp lệ).
 */
async function getOrderDetail(orderId, { user = null, guestToken = "" } = {}) {
    const pool = getPool();

    const [orders] = await pool.query(
        `SELECT o.order_id, o.user_id, o.voucher_id, o.total_amount, o.discount_amount,
                o.status, o.order_date, o.note,
                s.receiver_name, s.phone, s.address, s.carrier, s.tracking_code,
                s.shipping_fee, s.status AS shipping_status, s.delivered_at,
                p.method AS payment_method, p.status AS payment_status, p.paid_at,
                v.code AS voucher_code
           FROM Orders o
           LEFT JOIN Shipping s ON s.order_id = o.order_id
           LEFT JOIN Payments p ON p.order_id = o.order_id
           LEFT JOIN Vouchers v ON v.voucher_id = o.voucher_id
          WHERE o.order_id = ?`,
        [orderId]
    );

    if (!orders.length) {
        throw new OrderError(404, "ORDER_NOT_FOUND", "Không tìm thấy đơn hàng.");
    }

    const order = orders[0];
    const isAdmin = user && (user.role === "Admin" || user.role === "Quản trị viên");
    const isOwner = user && user.user_id && Number(order.user_id) === Number(user.user_id);

    if (!isAdmin && !isOwner) {
        if (!guestToken) {
            throw new OrderError(401, "TOKEN_REQUIRED", "Cần đăng nhập hoặc cung cấp mã tra cứu đơn hàng.");
        }
        const [tokens] = await pool.query(
            `SELECT token_id FROM GuestOrderTokens
              WHERE order_id = ? AND token_hash = ? AND expires_at > NOW()`,
            [orderId, hashToken(guestToken)]
        );
        if (!tokens.length) {
            throw new OrderError(403, "INVALID_GUEST_TOKEN", "Mã tra cứu đơn hàng không hợp lệ hoặc đã hết hạn.");
        }
    }

    const [items] = await pool.query(
        `SELECT oi.order_item_id, oi.product_id, oi.combo_id, oi.giftbox_id,
                oi.quantity, oi.unit_price, oi.is_custom, oi.box_price, oi.card_price, oi.card_message,
                p.name AS product_name, p.image_url AS product_image,
                c.name AS combo_name, c.image_url AS combo_image,
                gb.name AS box_name, gb.image_url AS box_image,
                cp.name AS card_name
           FROM Order_Items oi
           LEFT JOIN Products p ON p.product_id = oi.product_id
           LEFT JOIN Combos c ON c.combo_id = oi.combo_id
           LEFT JOIN GiftBoxes gb ON gb.giftbox_id = oi.giftbox_id
           LEFT JOIN Products cp ON cp.product_id = oi.card_product_id
          WHERE oi.order_id = ?
          ORDER BY oi.order_item_id`,
        [orderId]
    );

    const customIds = items.filter((i) => i.is_custom).map((i) => i.order_item_id);
    let contentsByItem = new Map();
    if (customIds.length) {
        const [contents] = await pool.query(
            `SELECT oic.order_item_id, oic.product_id, oic.quantity, oic.unit_price, p.name
               FROM Order_Item_Contents oic
               JOIN Products p ON p.product_id = oic.product_id
              WHERE oic.order_item_id IN (?)`,
            [customIds]
        );
        for (const c of contents) {
            const list = contentsByItem.get(c.order_item_id) || [];
            list.push({
                productId: c.product_id,
                name: c.name,
                quantity: c.quantity,
                unitPrice: Number(c.unit_price)
            });
            contentsByItem.set(c.order_item_id, list);
        }
    }

    return {
        orderId: order.order_id,
        orderCode: `ST-${String(order.order_id).padStart(6, "0")}`,
        status: order.status,
        orderDate: order.order_date,
        note: order.note,
        voucherCode: order.voucher_code || null,
        discountAmount: Number(order.discount_amount || 0),
        shippingFee: Number(order.shipping_fee || 0),
        totalAmount: Number(order.total_amount || 0),
        recipient: {
            name: order.receiver_name,
            phone: order.phone,
            address: order.address
        },
        shipping: {
            carrier: order.carrier,
            trackingCode: order.tracking_code,
            status: order.shipping_status,
            deliveredAt: order.delivered_at
        },
        payment: {
            method: order.payment_method,
            status: order.payment_status,
            paidAt: order.paid_at
        },
        items: items.map((i) => ({
            orderItemId: i.order_item_id,
            type: i.is_custom ? "custom" : i.combo_id ? "combo" : "product",
            name: i.is_custom ? i.box_name : i.combo_name || i.product_name,
            image: i.is_custom ? i.box_image : i.combo_image || i.product_image,
            quantity: i.quantity,
            unitPrice: Number(i.unit_price),
            lineTotal: Number(i.unit_price) * i.quantity,
            card: i.card_name ? { name: i.card_name, price: Number(i.card_price || 0) } : null,
            cardMessage: i.card_message || null,
            contents: i.is_custom ? contentsByItem.get(i.order_item_id) || [] : undefined
        }))
    };
}

/**
 * Danh sách đơn hàng của Customer đang đăng nhập.
 */
async function listCustomerOrders(userId) {
    const pool = getPool();
    const [rows] = await pool.query(
        `SELECT o.order_id, o.total_amount, o.discount_amount, o.status, o.order_date,
                p.method AS payment_method, p.status AS payment_status,
                s.shipping_fee
           FROM Orders o
           LEFT JOIN Payments p ON p.order_id = o.order_id
           LEFT JOIN Shipping s ON s.order_id = o.order_id
          WHERE o.user_id = ?
          ORDER BY o.order_date DESC, o.order_id DESC`,
        [userId]
    );
    return rows.map((r) => ({
        orderId: r.order_id,
        orderCode: `ST-${String(r.order_id).padStart(6, "0")}`,
        status: r.status,
        orderDate: r.order_date,
        totalAmount: Number(r.total_amount),
        discountAmount: Number(r.discount_amount || 0),
        shippingFee: Number(r.shipping_fee || 0),
        paymentMethod: r.payment_method,
        paymentStatus: r.payment_status
    }));
}

module.exports = {
    createOrder,
    getOrderDetail,
    listCustomerOrders,
    hashToken
};