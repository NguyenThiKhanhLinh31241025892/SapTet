const express = require("express");
const { rateLimit } = require("express-rate-limit");

const controller = require("./auth.controller");
const passwordReset = require("./password-reset.service");

const {
    AuthError
} = require("./auth.validation");

const {
    requireAuth,
    requireCsrf,
    requireTrustedOrigin
} = require("../middleware/auth.middleware");

const router = express.Router();

// Không cache phản hồi Authentication
router.use((req, res, next) => {
    res.set("Cache-Control", "no-store");
    next();
});

function createLimiter(limit) {
    return rateLimit({
        windowMs: 15 * 60 * 1000,
        limit,
        standardHeaders: "draft-7",
        legacyHeaders: false,
        message: {
            success: false,
            message: "Thao tác quá nhiều. Vui lòng thử lại sau.",
            error: {
                code: "TOO_MANY_REQUESTS"
            }
        }
    });
}

function requireJson(req, res, next) {
    if (!req.is("application/json")) {
        return res.status(415).json({
            success: false,
            message: "Yêu cầu phải sử dụng JSON.",
            error: {
                code: "UNSUPPORTED_MEDIA_TYPE"
            }
        });
    }

    return next();
}

// Trả về Client ID công khai cho Frontend khởi tạo nút Google
router.get("/google-config", (req, res) => {
    return res.status(200).json({
        success: true,
        data: {
            clientId: process.env.GOOGLE_CLIENT_ID || ""
        }
    });
});

router.post(
    "/register",
    requireTrustedOrigin,
    requireJson,
    createLimiter(15),
    controller.register
);

router.post(
    "/login",
    requireTrustedOrigin,
    requireJson,
    createLimiter(20),
    controller.login
);

router.post(
    "/google",
    requireTrustedOrigin,
    requireJson,
    createLimiter(20),
    controller.googleLogin
);

// Khôi phục mật khẩu cho Customer. Rate limit theo IP và theo tài khoản (trong DB).
router.post("/forgot-password", requireTrustedOrigin, requireJson, createLimiter(10), async (req, res) => {
    await passwordReset.requestOtp(req.body);
    return res.json({
        success: true,
        message: "Nếu email có thể khôi phục mật khẩu, mã OTP sẽ được gửi.",
        data: {}
    });
});

router.post("/verify-otp", requireTrustedOrigin, requireJson, createLimiter(20), async (req, res) => {
    const data = await passwordReset.verifyOtp(req.body);
    return res.json({ success: true, data });
});

router.post("/reset-password", requireTrustedOrigin, requireJson, createLimiter(10), async (req, res) => {
    await passwordReset.resetPassword(req.body);
    return res.json({ success: true, message: "Đặt lại mật khẩu thành công.", data: {} });
});

router.get(
    "/me",
    requireAuth,
    controller.me
);

router.post(
    "/logout",
    requireTrustedOrigin,
    requireAuth,
    requireCsrf,
    controller.logout
);

// Xử lý lỗi nghiệp vụ của Auth
router.use((err, req, res, next) => {
    if (res.headersSent) {
        return next(err);
    }

    if (err instanceof AuthError) {
        return res.status(err.status).json({
            success: false,
            message: err.message,
            error: {
                code: err.code
            }
        });
    }

    // Chuyển lỗi hệ thống cho middleware hiện có
    return next(err);
});

module.exports = router;