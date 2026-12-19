
const { getPool } = require("../../db");

// Tìm người dùng bằng email
async function findUserByEmail(email) {
    const [rows] = await getPool().execute(
        `SELECT user_id, full_name, email,
                password_hash, role, is_active
         FROM Users
         WHERE email = ?
         LIMIT 1`,
        [email]
    );

    return rows[0] || null;
}

// Tạo tài khoản Customer
async function createCustomer(
    fullName,
    email,
    passwordHash
) {
    const [result] = await getPool().execute(
        `INSERT INTO Users
            (full_name, email, password_hash, role)
         VALUES (?, ?, ?, ?)`,
        [
            fullName,
            email,
            passwordHash,
            "Khách hàng"
        ]
    );

    return {
        user_id: result.insertId,
        full_name: fullName,
        email,
        role: "Khách hàng"
    };
}

// Lưu phiên đăng nhập
async function createSession(
    sessionHash,
    userId,
    csrfToken,
    expectedPasswordHash
) {
    const sql = `INSERT INTO Sessions
            (session_hash, user_id, csrf_token, created_at, expires_at)
         VALUES (?, ?, ?, UTC_TIMESTAMP(), DATE_ADD(UTC_TIMESTAMP(), INTERVAL 8 HOUR))`;
    if (expectedPasswordHash === undefined) {
        await getPool().execute(sql, [sessionHash, userId, csrfToken]);
        return true;
    }
    // Không tạo phiên mới bằng mật khẩu cũ nếu reset diễn ra cùng lúc.
    // Dùng cùng thứ tự khoá Users -> Sessions như transaction reset mật khẩu.
    const connection = await getPool().getConnection();
    try {
        await connection.beginTransaction();
        const [rows] = await connection.execute(
            "SELECT password_hash, is_active FROM Users WHERE user_id = ? FOR UPDATE", [userId]
        );
        const user = rows[0];
        if (!user || !Number(user.is_active) || user.password_hash !== expectedPasswordHash) {
            await connection.rollback();
            return false;
        }
        await connection.execute(sql, [sessionHash, userId, csrfToken]);
        await connection.commit();
        return true;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

// Tìm phiên còn hiệu lực và tài khoản chưa bị khóa
async function findSession(sessionHash) {
    const [rows] = await getPool().execute(
        `SELECT
            s.csrf_token,
            u.user_id,
            u.full_name,
            u.email,
            u.role
         FROM Sessions s
         INNER JOIN Users u
            ON s.user_id = u.user_id
         WHERE s.session_hash = ?
           AND s.revoked_at IS NULL
           AND s.expires_at > UTC_TIMESTAMP()
           AND u.is_active = TRUE
         LIMIT 1`,
        [sessionHash]
    );

    return rows[0] || null;
}

// Thu hồi phiên hiện tại
async function revokeSession(sessionHash) {
    await getPool().execute(
        `UPDATE Sessions
         SET revoked_at = UTC_TIMESTAMP()
         WHERE session_hash = ?
           AND revoked_at IS NULL`,
        [sessionHash]
    );
}

module.exports = {
    findUserByEmail,
    createCustomer,
    createSession,
    findSession,
    revokeSession
};
