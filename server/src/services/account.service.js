const { getPool } = require("../../db");

let cachedHasBirthday = null;

async function hasBirthdayColumn(pool) {
  if (cachedHasBirthday !== null) return cachedHasBirthday;
  try {
    const [rows] = await pool.query(
      `SELECT COLUMN_NAME
         FROM INFORMATION_SCHEMA.COLUMNS
        WHERE TABLE_SCHEMA = DATABASE()
          AND TABLE_NAME = 'Users'
          AND COLUMN_NAME = 'birthday'
        LIMIT 1`
    );
    cachedHasBirthday = rows.length > 0;
  } catch {
    cachedHasBirthday = false;
  }
  return cachedHasBirthday;
}

function formatDateInput(value) {
  if (!value) return "";
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const str = String(value).trim();
  return /^\d{4}-\d{2}-\d{2}/.test(str) ? str.slice(0, 10) : "";
}

async function getProfile(userId) {
  const pool = getPool();
  const withBirthday = await hasBirthdayColumn(pool);
  const selectFields = withBirthday
    ? "user_id, full_name, email, phone, address, birthday, role, created_at"
    : "user_id, full_name, email, phone, address, role, created_at";

  const [rows] = await pool.query(
    `SELECT ${selectFields} FROM Users WHERE user_id = ? LIMIT 1`,
    [userId]
  );

  const user = rows[0];
  if (!user) return null;

  return {
    id: user.user_id,
    fullName: user.full_name || "",
    email: user.email || "",
    phone: user.phone || "",
    birthday: withBirthday ? formatDateInput(user.birthday) : "",
    address: user.address || "",
    role: user.role,
    createdAt: user.created_at
  };
}

function validateProfilePayload(body = {}) {
  const fullName = String(body.fullName ?? body.name ?? "").trim();
  const phone = String(body.phone ?? "").trim();
  const birthday = String(body.birthday ?? "").trim();
  const address = String(body.address ?? "").trim();

  if (fullName.length < 2 || fullName.length > 100) {
    const err = new Error("Họ và tên phải từ 2 đến 100 ký tự.");
    err.status = 400;
    err.code = "INVALID_FULL_NAME";
    throw err;
  }

  if (phone && !/^[0-9+\s().-]{8,15}$/.test(phone)) {
    const err = new Error("Số điện thoại không hợp lệ (8–15 ký tự số).");
    err.status = 400;
    err.code = "INVALID_PHONE";
    throw err;
  }

  if (birthday && !/^\d{4}-\d{2}-\d{2}$/.test(birthday)) {
    const err = new Error("Ngày sinh không đúng định dạng YYYY-MM-DD.");
    err.status = 400;
    err.code = "INVALID_BIRTHDAY";
    throw err;
  }

  if (address.length > 255) {
    const err = new Error("Địa chỉ nhận hàng tối đa 255 ký tự.");
    err.status = 400;
    err.code = "INVALID_ADDRESS";
    throw err;
  }

  return {
    fullName,
    phone: phone || null,
    birthday: birthday || null,
    address: address || null
  };
}

async function updateProfile(userId, body) {
  const payload = validateProfilePayload(body);
  const pool = getPool();
  const withBirthday = await hasBirthdayColumn(pool);

  if (withBirthday) {
    await pool.query(
      `UPDATE Users
          SET full_name = ?, phone = ?, address = ?, birthday = ?
        WHERE user_id = ?`,
      [payload.fullName, payload.phone, payload.address, payload.birthday, userId]
    );
  } else {
    await pool.query(
      `UPDATE Users
          SET full_name = ?, phone = ?, address = ?
        WHERE user_id = ?`,
      [payload.fullName, payload.phone, payload.address, userId]
    );
  }

  return getProfile(userId);
}

/**
 * Chuẩn hóa trạng thái đơn hàng về 5 nhóm hiển thị cho khách hàng:
 * - pending_payment: Chờ thanh toán
 * - pending_delivery: Chờ giao
 * - shipping: Đang giao
 * - completed: Hoàn thành
 * - cancelled: Đã hủy (hiển thị trong tab Tất cả)
 */
function resolveCustomerOrderStatus(row) {
  const orderStatus = String(row.order_status || "").trim();
  const paymentStatus = String(row.payment_status || "").trim();
  const shippingStatus = String(row.shipping_status || "").trim();

  if (orderStatus === "Đã hủy") {
    return { key: "cancelled", label: "Đã hủy" };
  }
  if (orderStatus === "Hoàn tất" || shippingStatus === "Đã giao") {
    return { key: "completed", label: "Hoàn thành" };
  }
  if (orderStatus === "Đang giao" || shippingStatus === "Đang giao") {
    return { key: "shipping", label: "Đang giao" };
  }
  if (paymentStatus === "Chờ thanh toán") {
    return { key: "pending_payment", label: "Chờ thanh toán" };
  }
  return { key: "pending_delivery", label: "Chờ giao" };
}

async function getCustomerOrders(userId, statusFilter = "all") {
  const pool = getPool();

  const [orderRows] = await pool.query(
    `SELECT
        o.order_id,
        o.user_id,
        o.total_amount,
        o.discount_amount,
        o.status AS order_status,
        o.order_date,
        o.note,
        v.code AS voucher_code,
        p.method AS payment_method,
        p.status AS payment_status,
        p.amount AS payment_amount,
        p.paid_at,
        s.receiver_name,
        s.phone AS shipping_phone,
        s.address AS shipping_address,
        s.carrier,
        s.tracking_code,
        s.shipping_fee,
        s.status AS shipping_status,
        s.delivered_at
      FROM Orders o
      LEFT JOIN Vouchers v ON v.voucher_id = o.voucher_id
      LEFT JOIN Payments p ON p.order_id = o.order_id
      LEFT JOIN Shipping s ON s.order_id = o.order_id
     WHERE o.user_id = ?
     ORDER BY o.order_date DESC, o.order_id DESC`,
    [userId]
  );

  if (orderRows.length === 0) {
    return {
      orders: [],
      counts: {
        all: 0,
        pending_payment: 0,
        pending_delivery: 0,
        shipping: 0,
        completed: 0
      }
    };
  }

  const orderIds = orderRows.map(r => r.order_id);

  const [itemRows] = await pool.query(
    `SELECT
        oi.order_item_id,
        oi.order_id,
        oi.product_id,
        oi.combo_id,
        oi.giftbox_id,
        oi.quantity,
        oi.unit_price,
        oi.is_custom,
        oi.card_message,
        oi.box_price,
        oi.card_price,
        pr.name AS product_name,
        pr.product_code,
        pr.image_url AS product_image,
        cb.name AS combo_name,
        cb.combo_code,
        cb.image_url AS combo_image,
        gb.name AS giftbox_name,
        gb.box_code,
        gb.image_url AS giftbox_image,
        cd.name AS card_name
      FROM Order_Items oi
      LEFT JOIN Products pr ON pr.product_id = oi.product_id
      LEFT JOIN Combos cb ON cb.combo_id = oi.combo_id
      LEFT JOIN GiftBoxes gb ON gb.giftbox_id = oi.giftbox_id
      LEFT JOIN Products cd ON cd.product_id = oi.card_product_id
     WHERE oi.order_id IN (?)
     ORDER BY oi.order_item_id ASC`,
    [orderIds]
  );

  const customItemIds = itemRows
    .filter(item => Number(item.is_custom) === 1)
    .map(item => item.order_item_id);

  const contentsByItemId = new Map();
  if (customItemIds.length > 0) {
    const [contentRows] = await pool.query(
      `SELECT
          oic.order_item_id,
          oic.product_id,
          oic.quantity,
          oic.unit_price,
          p.name AS product_name,
          p.product_code
        FROM Order_Item_Contents oic
        JOIN Products p ON p.product_id = oic.product_id
       WHERE oic.order_item_id IN (?)`,
      [customItemIds]
    );

    for (const c of contentRows) {
      if (!contentsByItemId.has(c.order_item_id)) {
        contentsByItemId.set(c.order_item_id, []);
      }
      contentsByItemId.get(c.order_item_id).push({
        productId: c.product_id,
        code: c.product_code,
        name: c.product_name,
        quantity: Number(c.quantity),
        unitPrice: Number(c.unit_price)
      });
    }
  }

  const itemsByOrderId = new Map();
  for (const row of itemRows) {
    if (!itemsByOrderId.has(row.order_id)) {
      itemsByOrderId.set(row.order_id, []);
    }

    const isCustom = Number(row.is_custom) === 1;
    let itemType = "product";
    let itemName = row.product_name || "Sản phẩm quà Tết";
    let itemCode = row.product_code || "";
    let imageUrl = row.product_image || "images/logo-sap-tet.png";

    if (row.combo_id) {
      itemType = "combo";
      itemName = row.combo_name || "Combo quà Tết";
      itemCode = row.combo_code || "";
      imageUrl = row.combo_image || "images/logo-sap-tet.png";
    } else if (row.giftbox_id) {
      itemType = isCustom ? "custom_box" : "giftbox";
      itemName = isCustom
        ? `Hộp tự thiết kế (${row.giftbox_name || "Hộp quà"})`
        : (row.giftbox_name || "Hộp quà Tết");
      itemCode = row.box_code || "";
      imageUrl = row.giftbox_image || "images/logo-sap-tet.png";
    }

    itemsByOrderId.get(row.order_id).push({
      orderItemId: row.order_item_id,
      type: itemType,
      code: itemCode,
      name: itemName,
      imageUrl,
      quantity: Number(row.quantity),
      unitPrice: Number(row.unit_price),
      subtotal: Number(row.unit_price) * Number(row.quantity),
      isCustom,
      cardName: row.card_name || null,
      cardMessage: row.card_message || null,
      contents: contentsByItemId.get(row.order_item_id) || []
    });
  }

  const counts = {
    all: 0,
    pending_payment: 0,
    pending_delivery: 0,
    shipping: 0,
    completed: 0
  };

  const formattedOrders = orderRows.map(row => {
    const statusObj = resolveCustomerOrderStatus(row);
    counts.all += 1;
    if (Object.prototype.hasOwnProperty.call(counts, statusObj.key)) {
      counts[statusObj.key] += 1;
    }

    return {
      orderId: row.order_id,
      orderCode: `ST-${String(row.order_id).padStart(5, "0")}`,
      orderDate: row.order_date,
      statusKey: statusObj.key,
      statusLabel: statusObj.label,
      rawOrderStatus: row.order_status,
      totalAmount: Number(row.total_amount),
      discountAmount: Number(row.discount_amount || 0),
      voucherCode: row.voucher_code || null,
      note: row.note || "",
      payment: {
        method: row.payment_method || "COD",
        status: row.payment_status || "Chờ thanh toán",
        amount: Number(row.payment_amount ?? row.total_amount),
        paidAt: row.paid_at || null
      },
      shipping: row.receiver_name
        ? {
            receiverName: row.receiver_name,
            phone: row.shipping_phone,
            address: row.shipping_address,
            carrier: row.carrier || "Giao hàng tiêu chuẩn",
            trackingCode: row.tracking_code || null,
            shippingFee: Number(row.shipping_fee || 0),
            status: row.shipping_status || "Đang chuẩn bị",
            deliveredAt: row.delivered_at || null
          }
        : null,
      items: itemsByOrderId.get(row.order_id) || []
    };
  });

  const normalizedFilter = String(statusFilter || "all").trim();
  const filteredOrders =
    normalizedFilter === "all"
      ? formattedOrders
      : formattedOrders.filter(o => o.statusKey === normalizedFilter);

  return {
    orders: filteredOrders,
    counts
  };
}

module.exports = {
  getProfile,
  updateProfile,
  getCustomerOrders
};