// server/src/controllers/pricing.controller.js
const { getPool } = require("../../db");
const { quoteCart, publicLine } = require("../services/pricing");
const { resolveCustomBox } = require("../services/custom-box");

// Lỗi nghiệp vụ (CustomBoxError / VoucherError / ShippingError) đều có status + code
function sendError(res, err) {
    const status = err.status || err.statusCode || 500;
    if (status >= 400 && status < 500) {
        return res.status(status).json({
            success: false,
            message: err.detail || err.message,
            error: { code: err.code || "BAD_REQUEST" }
        });
    }
    console.error("Pricing API error:", err.code || err.message);
    return res.status(500).json({
        success: false,
        message: "Lỗi hệ thống khi tính giá.",
        error: { code: "INTERNAL_ERROR" }
    });
}

// POST /api/custom-box/quote  -> giá 1 hộp tự phối (trang customize)
async function quoteCustomBox(req, res) {
    try {
        const resolved = await resolveCustomBox(getPool(), req.body);
        return res.json({ success: true, data: publicLine(resolved) });
    } catch (err) {
        return sendError(res, err);
    }
}

// POST /api/pricing/quote  -> giá cả giỏ + voucher + ship (cart / checkout)
async function quoteCartHandler(req, res) {
    try {
        const { _resolved, ...data } = await quoteCart(req.body);
        return res.json({ success: true, data });
    } catch (err) {
        return sendError(res, err);
    }
}

module.exports = { quoteCustomBox, quoteCartHandler, sendError };
