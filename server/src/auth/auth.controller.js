const authService = require("./auth.service");

const {
    COOKIE_NAME
} = require("../middleware/auth.middleware");

function cookieOptions() {
    const isProduction =
        process.env.NODE_ENV === "production";

    return {
        httpOnly: true,

        // Production chạy HTTPS trên Render
        secure: isProduction,

        // Cho phép Cookie sử dụng trong cross-site request
        sameSite: isProduction ? "none" : "lax",

        path: "/"
    };
}

// POST /api/auth/register
async function register(req, res) {
    const user = await authService.register(req.body);

    return res.status(201).json({
        success: true,
        message: "Đăng ký thành công.",
        data: { user }
    });
}

// POST /api/auth/login
async function login(req, res) {
    const result = await authService.login(req.body);

    const remember = req.body?.remember === true;

    const options = cookieOptions();

    // Ghi nhớ đăng nhập trong tối đa 8 giờ
    if (remember) {
        options.maxAge = 8 * 60 * 60 * 1000;
    }

    res.cookie(
        COOKIE_NAME,
        result.sessionToken,
        options
    );

    return res.status(200).json({
        success: true,
        message: "Đăng nhập thành công.",
        data: {
            user: result.user,
            csrfToken: result.csrfToken
        }
    });
}

// POST /api/auth/google
async function googleLogin(req, res) {
    const result = await authService.loginWithGoogle(req.body?.credential);

    const options = cookieOptions();
    options.maxAge = 8 * 60 * 60 * 1000;

    res.cookie(
        COOKIE_NAME,
        result.sessionToken,
        options
    );

    return res.status(200).json({
        success: true,
        message: "Đăng nhập Google thành công.",
        data: {
            user: result.user,
            csrfToken: result.csrfToken
        }
    });
}

// GET /api/auth/me
async function me(req, res) {
    return res.status(200).json({
        success: true,
        message: "Phiên đăng nhập hợp lệ.",
        data: {
            user: req.auth.user,
            csrfToken: req.auth.csrfToken
        }
    });
}

// POST /api/auth/logout
async function logout(req, res) {
    await authService.logout(
        req.auth.sessionHash
    );

    res.clearCookie(
        COOKIE_NAME,
        cookieOptions()
    );

    return res.status(200).json({
        success: true,
        message: "Đăng xuất thành công.",
        data: {
            loggedOut: true
        }
    });
}

module.exports = {
    register,
    login,
    googleLogin,
    me,
    logout
};