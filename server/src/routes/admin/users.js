const express = require("express");
const router = express.Router();
const { getPool } = require("../../../db");
const { requireAuth, requireCsrf } = require("../../middleware/auth.middleware");
const { requireAdmin } = require("../../middleware/admin.middleware");

// Bắt buộc đăng nhập & có quyền Quản trị viên (kiểm tra trực tiếp trên DB)
router.use(requireAuth, requireAdmin);

// 1. Danh sách người dùng (tìm kiếm theo tên/email/SĐT, lọc theo vai trò & trạng thái)
// TUYỆT ĐỐI KHÔNG SELECT password_hash
router.get("/", async (req, res, next) => {
    try {
        const q = String(req.query.q || "").trim();
        const role = String(req.query.role || "").trim();
        const status = String(req.query.status || "all").trim();

        const conditions = [];
        const params = [];

        if (q) {
            conditions.push("(full_name LIKE ? OR email LIKE ? OR phone LIKE ?)");
            const keyword = `%${q}%`;
            params.push(keyword, keyword, keyword);
        }

        if (role && role !== "all") {
            conditions.push("role = ?");
            params.push(role);
        }

        if (status === "active") {
            conditions.push("is_active = TRUE");
        } else if (status === "locked") {
            conditions.push("is_active = FALSE");
        }

        const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
        const pool = getPool();

        const [rows] = await pool.query(
            `SELECT user_id, full_name, email, phone, address, role, is_active, created_at
             FROM Users
             ${whereClause}
             ORDER BY created_at DESC, user_id DESC`,
            params
        );

        res.json({
            success: true,
            data: {
                items: rows,
                total: rows.length
            }
        });
    } catch (err) {
        next(err);
    }
});

// 2. Chi tiết 1 người dùng + thống kê đơn hàng cơ bản (KHÔNG trả về password_hash)
router.get("/:id", async (req, res, next) => {
    try {
        const userId = Number(req.params.id);
        if (!Number.isInteger(userId) || userId <= 0) {
            return res.status(400).json({
                success: false,
                message: "ID người dùng không hợp lệ."
            });
        }

        const pool = getPool();
        const [users] = await pool.query(
            `SELECT user_id, full_name, email, phone, address, role, is_active, created_at
             FROM Users
             WHERE user_id = ?
             LIMIT 1`,
            [userId]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy người dùng."
            });
        }

        const [orderStats] = await pool.query(
            `SELECT COUNT(*) AS total_orders,
                    COALESCE(SUM(CASE WHEN status != 'Đã hủy' THEN total_amount ELSE 0 END), 0) AS total_spent
             FROM Orders
             WHERE user_id = ?`,
            [userId]
        );

        res.json({
            success: true,
            data: {
                ...users[0],
                stats: {
                    total_orders: Number(orderStats[0]?.total_orders || 0),
                    total_spent: Number(orderStats[0]?.total_spent || 0)
                }
            }
        });
    } catch (err) {
        next(err);
    }
});

// 3. Khóa / Mở khóa tài khoản người dùng (KHÔNG cho phép tự khóa chính mình hoặc sửa role)
router.patch("/:id/status", requireCsrf, async (req, res, next) => {
    try {
        const targetUserId = Number(req.params.id);
        if (!Number.isInteger(targetUserId) || targetUserId <= 0) {
            return res.status(400).json({
                success: false,
                message: "ID người dùng không hợp lệ."
            });
        }

        // Chặn tuyệt đối việc tự nâng quyền nếu client cố tình gửi lên trường role
        if (req.body && Object.prototype.hasOwnProperty.call(req.body, "role")) {
            return res.status(403).json({
                success: false,
                message: "Không được phép thay đổi vai trò (quyền) của tài khoản."
            });
        }

        if (typeof req.body?.isActive !== "boolean") {
            return res.status(400).json({
                success: false,
                message: "Trạng thái isActive phải là kiểu boolean (true/false)."
            });
        }

        // Không cho phép admin tự khóa chính tài khoản đang đăng nhập của mình
        if (req.adminUser && Number(req.adminUser.id) === targetUserId && req.body.isActive === false) {
            return res.status(400).json({
                success: false,
                message: "Bạn không thể tự khóa tài khoản Quản trị viên của chính mình."
            });
        }

        const pool = getPool();
        const [rows] = await pool.query(
            "SELECT user_id, full_name, email, role, is_active FROM Users WHERE user_id = ? LIMIT 1",
            [targetUserId]
        );

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy người dùng."
            });
        }

        const nextActive = req.body.isActive;
        await pool.query(
            "UPDATE Users SET is_active = ? WHERE user_id = ?",
            [nextActive, targetUserId]
        );

        // Nếu khóa tài khoản -> thu hồi toàn bộ phiên đăng nhập hiện tại của user đó
        if (!nextActive) {
            await pool.query(
                "UPDATE Sessions SET revoked_at = NOW() WHERE user_id = ? AND revoked_at IS NULL",
                [targetUserId]
            );
        }

        res.json({
            success: true,
            data: {
                user_id: targetUserId,
                full_name: rows[0].full_name,
                email: rows[0].email,
                role: rows[0].role,
                is_active: nextActive
            }
        });
    } catch (err) {
        next(err);
    }
});

module.exports = router;