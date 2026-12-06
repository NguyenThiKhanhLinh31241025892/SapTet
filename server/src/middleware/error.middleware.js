function notFound(req, res) {
    return res.status(404).json({
        success: false,
        message: "API endpoint not found",
        error: {
            code: "NOT_FOUND"
        }
    });
}

function errorHandler(err, req, res, next) {
    if (res.headersSent) {
        return next(err);
    }

    const status =
        err.type === "entity.parse.failed"
            ? 400
            : 500;

    console.error(
        "API error:",
        err.code || err.type || "UNKNOWN_ERROR"
    );

    return res.status(status).json({
        success: false,
        message: status === 400
            ? "Invalid JSON request"
            : "Internal server error",
        error: {
            code: status === 400
                ? "INVALID_JSON"
                : "INTERNAL_ERROR"
        }
    });
}

module.exports = {
    notFound,
    errorHandler
};