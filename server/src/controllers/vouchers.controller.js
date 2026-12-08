const voucherService = require("../services/vouchers");

const { VoucherError } = voucherService;

// Mã lỗi cho thấy MySQL chưa sẵn sàng (giống Health API)
const DATABASE_ERROR_CODES = new Set([
    "ECONNREFUSED",
    "ETIMEDOUT",
    "PROTOCOL_CONNECTION_LOST",
    "ER_ACCESS_DENIED_ERROR",
    "ER_BAD_DB_ERROR",
    "ER_NO_SUCH_TABLE",
    "ER_BAD_FIELD_ERROR",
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

// Lỗi nghiệp vụ trả đúng mã HTTP, MySQL lỗi trả 503, còn lại chuyển errorHandler
function handleError(error, res, next) {
    if (error instanceof VoucherError) {
        return res.status(error.status).json({
            success: false,
            message: error.message,
            error: {
                code: error.code,
                detail: error.detail
            }
        });
    }

    if (DATABASE_ERROR_CODES.has(error.code)) {
        console.error("Vouchers API:", error.code);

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

// POST /api/vouchers/validate  { code, orderAmount, userId? }
async function validateVoucher(req, res, next) {
    try {
        const result = await voucherService.validateVoucher(req.body || {});

        return sendSuccess(res, "Voucher is valid", result);
    } catch (error) {
        return handleError(error, res, next);
    }
}

// POST /api/vouchers/redeem  { code, userId, orderId }
async function redeemVoucher(req, res, next) {
    try {
        const result = await voucherService.redeemVoucher(req.body || {});

        return sendSuccess(res, "Voucher redeemed", result);
    } catch (error) {
        return handleError(error, res, next);
    }
}

// POST /api/vouchers/release  { orderId }
async function releaseVoucher(req, res, next) {
    try {
        const result = await voucherService.releaseVoucher(req.body || {});

        return sendSuccess(
            res,
            result.released
                ? "Voucher usage released"
                : "No voucher usage to release",
            result
        );
    } catch (error) {
        return handleError(error, res, next);
    }
}

module.exports = {
    validateVoucher,
    redeemVoucher,
    releaseVoucher
};