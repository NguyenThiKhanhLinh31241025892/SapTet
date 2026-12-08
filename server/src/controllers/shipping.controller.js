const shippingService = require("../services/shipping");

// Mã lỗi cho thấy MySQL chưa sẵn sàng (giống Products API)
const DATABASE_ERROR_CODES = new Set([
    "ECONNREFUSED",
    "ETIMEDOUT",
    "PROTOCOL_CONNECTION_LOST",
    "ER_ACCESS_DENIED_ERROR",
    "ER_BAD_DB_ERROR",
    "ER_NO_SUCH_TABLE",
    "PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED",
    "DB_CONFIG_MISSING",
    "DB_TLS_REQUIRED"
]);

function sendSuccess(res, message, data) {
    return res.status(200).json({
        success: true,
        message,
        data
    });
}

// Lỗi nghiệp vụ (400/422) -> trả cho FE; MySQL lỗi -> 503; còn lại -> errorHandler
function handleError(error, res, next) {
    if (error instanceof shippingService.ShippingError) {
        return res.status(error.status).json({
            success: false,
            message: error.status === 422
                ? "Shipping area not supported"
                : "Invalid shipping request",
            error: {
                code: error.code,
                detail: error.message
            }
        });
    }

    if (DATABASE_ERROR_CODES.has(error.code)) {
        console.error("Shipping API:", error.code);

        return res.status(503).json({
            success: false,
            message: "Database unavailable",
            error: {
                code: "DATABASE_UNAVAILABLE"
            }
        });
    }

    return next(error);
}

// GET /api/shipping/regions
async function getRegions(req, res, next) {
    try {
        const regions = await shippingService.getSupportedRegions();

        return sendSuccess(res, "Shipping regions retrieved", regions);
    } catch (error) {
        return handleError(error, res, next);
    }
}

// POST /api/shipping/quote  { province, subtotal, deliveryDate? }
async function quoteShipping(req, res, next) {
    try {
        const result = await shippingService.calculateShipping(
            req.body || {}
        );

        return sendSuccess(res, "Shipping fee calculated", result);
    } catch (error) {
        return handleError(error, res, next);
    }
}

module.exports = {
    getRegions,
    quoteShipping
};