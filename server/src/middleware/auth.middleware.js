
const { timingSafeEqual } = require("node:crypto");

const {
    getSession
} = require("../auth/auth.service");

const COOKIE_NAME = "saptet_session";

function fail(res, status, code, message) {
    return res.status(status).json({
        success: false,
        message,
        error: { code }
    });
}

// Bắt buộc đăng nhập
async function requireAuth(req, res, next) {
    const token = req.cookies?.[COOKIE_NAME];

    const session = await getSession(token);

    if (!session) {
        return fail(
            res,
            401,
            "UNAUTHORIZED",
            "Vui lòng đăng nhập."
        );
    }

    req.auth = session;

    return next();
}

// Dùng cho các API cho phép cả Guest và Customer
async function optionalAuth(req, res, next) {
    const token = req.cookies?.[COOKIE_NAME];

    if (!token) {
        req.auth = null;
        return next();
    }

    return requireAuth(req, res, next);
}

// Kiểm tra Customer
function requireCustomer(req, res, next) {
    if (!req.auth) {
        return fail(
            res, 401,
            "UNAUTHORIZED",
            "Vui lòng đăng nhập."
        );
    }

    if (req.auth.user.role !== "customer") {
        return fail(
            res, 403,
            "FORBIDDEN",
            "Không có quyền truy cập."
        );
    }

    return next();
}

// Kiểm tra nguồn gửi yêu cầu
function requireTrustedOrigin(req, res, next) {
    const origin = req.get("Origin");

    const allowedOrigins =
        req.app.locals.allowedOrigins || [];

    // Terminal/API testing có thể không gửi Origin
    if (
        origin &&
        !allowedOrigins.includes(origin)
    ) {
        return fail(
            res,
            403,
            "INVALID_ORIGIN",
            "Nguồn yêu cầu không được phép."
        );
    }

    return next();
}

// Bảo vệ yêu cầu thay đổi dữ liệu
function requireCsrf(req, res, next) {
    const received = req.get("X-CSRF-Token");
    const expected = req.auth?.csrfToken;

    if (
        typeof received !== "string" ||
        typeof expected !== "string" ||
        !/^[a-f0-9]{64}$/.test(received) ||
        !/^[a-f0-9]{64}$/.test(expected) ||
        !timingSafeEqual(
            Buffer.from(received, "hex"),
            Buffer.from(expected, "hex")
        )
    ) {
        return fail(
            res,
            403,
            "INVALID_CSRF_TOKEN",
            "Yêu cầu không hợp lệ."
        );
    }

    return next();
}

module.exports = {
    COOKIE_NAME,
    requireAuth,
    optionalAuth,
    requireCustomer,
    requireTrustedOrigin,
    requireCsrf
};
