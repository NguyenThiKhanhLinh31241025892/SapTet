const { getPool } = require("../../db");

// Mốc nghỉ Tết Nguyên Đán 2027 (mùng 1 = 06/02/2027). Chỉnh nếu leader chốt khác.
const TET = {
    holidayStart: "2027-02-04",
    holidayEnd: "2027-02-12",
    resumeDate: "2027-02-13"
};

const PROVINCE_ALIASES = {
    hcm: "hochiminh",
    tphcm: "hochiminh",
    saigon: "hochiminh"
};

// Lỗi nghiệp vụ: controller sẽ đọc status và code để trả về cho FE
class ShippingError extends Error {
    constructor(status, code, message) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

// "TP. Hồ Chí Minh" -> "hochiminh" (bỏ dấu, bỏ "Tỉnh/TP.", không phân biệt hoa thường)
function normalizeProvince(text) {
    const s = String(text || "")
        .toLowerCase()
        .replace(/đ/g, "d")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\b(tinh|thanh pho|tp)\b/g, "")
        .replace(/[^a-z0-9]/g, "");

    return PROVINCE_ALIASES[s] || s;
}

function todayVN() {
    return new Date().toLocaleDateString("en-CA", {
        timeZone: "Asia/Ho_Chi_Minh"
    });
}

function addDays(iso, days) {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
}

function isValidDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
        return false;
    }

    const d = new Date(`${iso}T00:00:00Z`);

    return !Number.isNaN(d.getTime()) &&
        d.toISOString().slice(0, 10) === iso;
}

function formatVN(iso) {
    const [y, m, d] = iso.split("-");
    return `${d}/${m}/${y}`;
}

// Danh sách vùng hỗ trợ (cho dropdown ở Checkout)
async function getSupportedRegions() {
    const [rows] = await getPool().query(
        `SELECT province, zone_code, zone_name, fee,
                free_ship_threshold, est_days_min, est_days_max
         FROM ShippingFees
         WHERE is_supported = 1
         ORDER BY zone_code, province`
    );

    return rows;
}

// Hàm dùng chung: API phí ship và API tạo đơn hàng (task 44) đều gọi hàm này
async function calculateShipping({ province, subtotal, deliveryDate }) {
    if (!province || !String(province).trim()) {
        throw new ShippingError(
            400,
            "PROVINCE_REQUIRED",
            "Vui lòng chọn tỉnh/thành phố."
        );
    }

    const amount = subtotal === undefined || subtotal === null
        ? 0
        : Number(subtotal);

    if (!Number.isFinite(amount) || amount < 0) {
        throw new ShippingError(
            400,
            "INVALID_SUBTOTAL",
            "Giá trị đơn hàng không hợp lệ."
        );
    }

    const today = todayVN();

    if (deliveryDate === undefined || deliveryDate === null || deliveryDate === "") {
        deliveryDate = null;
    } else {
        if (!isValidDate(deliveryDate)) {
            throw new ShippingError(
                400,
                "INVALID_DELIVERY_DATE",
                "Ngày giao phải có dạng YYYY-MM-DD."
            );
        }

        if (deliveryDate < today) {
            throw new ShippingError(
                400,
                "INVALID_DELIVERY_DATE",
                "Ngày giao không được ở quá khứ."
            );
        }
    }

    const [rows] = await getPool().query("SELECT * FROM ShippingFees");
    const key = normalizeProvince(province);
    const row = rows.find(r => normalizeProvince(r.province) === key);

    if (!row || !row.is_supported) {
        throw new ShippingError(
            422,
            "AREA_NOT_SUPPORTED",
            "Rất tiếc, hiện chưa hỗ trợ giao hàng đến khu vực này."
        );
    }

    const freeShip = amount >= row.free_ship_threshold;
    const fee = freeShip ? 0 : row.fee;

    // Cảnh báo Tết: ngày giao (khách chọn hoặc dự kiến) rơi vào kỳ nghỉ
    const earliestArrival = addDays(today, row.est_days_max);
    const target = deliveryDate || earliestArrival;
    let tetWarning = null;

    if (target >= TET.holidayStart && target <= TET.holidayEnd) {
        tetWarning = {
            code: "TET_HOLIDAY",
            message:
                `Ngày giao ${formatVN(target)} trùng kỳ nghỉ Tết ` +
                `(${formatVN(TET.holidayStart)} - ${formatVN(TET.holidayEnd)}). ` +
                `Đơn sẽ được giao từ ${formatVN(TET.resumeDate)}.`,
            suggestedDate: TET.resumeDate
        };
    }

    return {
        province: row.province,
        zone: { code: row.zone_code, name: row.zone_name },
        fee,
        baseFee: row.fee,
        freeShip,
        freeShipThreshold: row.free_ship_threshold,
        amountToFreeShip: freeShip ? 0 : row.free_ship_threshold - amount,
        estimatedDays: { min: row.est_days_min, max: row.est_days_max },
        earliestArrival,
        tetWarning
    };
}

module.exports = {
    ShippingError,
    calculateShipping,
    getSupportedRegions
};