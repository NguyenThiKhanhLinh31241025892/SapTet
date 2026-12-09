const { getPool } = require("../../db");

// Vai trò quản trị trong bảng Users
const ADMIN_ROLE = "Quản trị viên";

// Người dùng đã đăng nhập do lớp đăng nhập của nhóm gắn vào request
// (req.user hoặc req.session.user). Nếu auth của nhóm lưu ở chỗ khác thì sửa hàm này.
function getSessionUser(req) {
    return (req.auth && req.auth.user) || req.user || (req.session && req.session.user) || null;
}

function deny(res, status, code, message, detail) {
    return res.status(status).json({
        success: false,
        message,
        error: { code, detail }
    });
}

// Chỉ cho quản trị viên đi tiếp. Vai trò luôn được đọc lại từ bảng Users,
// không tin vào vai trò lưu trong session.
async function requireAdmin(req, res, next) {
    const sessionUser = getSessionUser(req);
    const userId = sessionUser &&
        (sessionUser.user_id ?? sessionUser.userId ?? sessionUser.id);

    if (!userId) {
        return deny(
            res,
            401,
            "UNAUTHENTICATED",
            "Authentication required",
            "Vui lòng đăng nhập bằng tài khoản quản trị."
        );
    }

    try {
        const [rows] = await getPool().query(
            "SELECT user_id, role FROM Users WHERE user_id = ? LIMIT 1",
            [userId]
        );

        if (rows.length === 0 || rows[0].role !== ADMIN_ROLE) {
            return deny(
                res,
                403,
                "FORBIDDEN",
                "Admin permission required",
                "Bạn không có quyền quản trị."
            );
        }

        req.adminUser = { id: rows[0].user_id, role: rows[0].role };

        return next();
    } catch (error) {
        return next(error);
    }
}

module.exports = {
    ADMIN_ROLE,
    requireAdmin
};