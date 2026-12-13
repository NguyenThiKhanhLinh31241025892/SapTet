// Đọc phiên đăng nhập bằng cookie cho API đơn hàng / thanh toán (Guest vẫn đi qua được).
const { getSession } = require("../auth/auth.service");
const { COOKIE_NAME, requireCsrf } = require("./auth.middleware");

async function optionalOrderAuth(req, res, next) {
    try {
        const token = req.cookies && req.cookies[COOKIE_NAME];
        const session = token ? await getSession(token) : null;
        req.auth = session || null;
        const u = session && session.user;
        if (u) {
            const role = String(u.role || "").toLowerCase();
            const isAdmin = role === "admin" || role === "quản trị viên";
            req.user = { ...u, user_id: Number(u.id || u.user_id), role: isAdmin ? "Admin" : "Customer" };
        } else {
            req.user = null; // cookie hết hạn hoặc sai: coi như Guest, không chặn mua hàng
        }
        return next();
    } catch (err) {
        return next(err);
    }
}

// Người đã đăng nhập mà thay đổi dữ liệu thì bắt buộc có CSRF; Guest không cần
function csrfIfLoggedIn(req, res, next) {
    return req.auth ? requireCsrf(req, res, next) : next();
}

module.exports = { optionalOrderAuth, csrfIfLoggedIn };