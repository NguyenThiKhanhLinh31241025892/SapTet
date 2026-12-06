const productService = require("../services/products");

// Mã lỗi cho thấy MySQL chưa sẵn sàng (cùng cách trả lỗi với Health API)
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

// Tham số sai trả 400, MySQL lỗi trả 503, còn lại chuyển cho errorHandler
function handleError(error, res, next) {
    if (error.status === 400) {
        return res.status(400).json({
            success: false,
            message: "Invalid query parameter",
            error: {
                code: "INVALID_QUERY",
                detail: error.message
            }
        });
    }

    if (DATABASE_ERROR_CODES.has(error.code)) {
        console.error("Products API:", error.code);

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

// Danh sách: tìm kiếm, sắp xếp, lọc, phân trang
async function getProducts(req, res, next) {
    try {
        const result = await productService.listProducts(req.query);

        return sendSuccess(res, "Products retrieved", result);
    } catch (error) {
        return handleError(error, res, next);
    }
}

// Các giá trị có thể chọn trong bộ lọc
async function getProductFilters(req, res, next) {
    try {
        const options = await productService.getFilterOptions(req.query);

        return sendSuccess(res, "Product filters retrieved", options);
    } catch (error) {
        return handleError(error, res, next);
    }
}

// Chi tiết một sản phẩm theo mã (SP-001, TH-001, CB-001, GB-001)
async function getProductDetail(req, res, next) {
    try {
        const product = await productService.getProductByCode(
            req.params.code
        );

        if (!product) {
            return res.status(404).json({
                success: false,
                message: "Product not found",
                error: {
                    code: "PRODUCT_NOT_FOUND"
                }
            });
        }

        return sendSuccess(res, "Product retrieved", product);
    } catch (error) {
        return handleError(error, res, next);
    }
}

module.exports = {
    getProducts,
    getProductFilters,
    getProductDetail
};