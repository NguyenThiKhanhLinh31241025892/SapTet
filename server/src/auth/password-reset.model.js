const { timingSafeEqual } = require("node:crypto");
const { getPool } = require("../../db");

const MAX_ATTEMPTS = 5;
const MAX_REQUESTS_PER_HOUR = 5;

// Khoá hàng Users trước, rồi hàng reset, cho cả 3 thao tác.
// Transaction bảo đảm chỉ một lần xác minh/tiêu thụ token thành công.
async function withCustomer(email, work) {
    const connection = await getPool().getConnection();
    try {
        await connection.beginTransaction();
        const [users] = await connection.execute(
            `SELECT user_id, email FROM Users
             WHERE email = ? AND is_active = TRUE AND role = 'Khách hàng'
             LIMIT 1 FOR UPDATE`, [email]
        );
        const user = users[0];
        let result = null;
        if (user) {
            const [rows] = await connection.execute(
                `SELECT *,
                    (requested_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 60 SECOND)) AS cooling_down,
                    (window_started_at > DATE_SUB(UTC_TIMESTAMP(), INTERVAL 1 HOUR)) AS in_window,
                    (otp_expires_at > UTC_TIMESTAMP()) AS otp_valid,
                    (reset_expires_at > UTC_TIMESTAMP()) AS reset_valid
                 FROM Password_Reset_Challenges WHERE user_id = ? FOR UPDATE`, [user.user_id]
            );
            result = await work(connection, user, rows[0]);
        }
        await connection.commit();
        return result;
    } catch (error) {
        await connection.rollback();
        throw error;
    } finally {
        connection.release();
    }
}

function hashesMatch(a, b) {
    return Buffer.isBuffer(a) && Buffer.isBuffer(b) &&
        a.length === 32 && b.length === 32 && timingSafeEqual(a, b);
}

// Chỉ một yêu cầu/60 giây và tối đa 5 mã/giờ cho mỗi tài khoản,
// kể cả khi gọi từ nhiều địa chỉ IP hoặc khởi động lại server.
async function issue(email, otpHash) {
    return withCustomer(email, async (db, user, row) => {
        if (row && (Number(row.cooling_down) ||
            (Number(row.in_window) && Number(row.requests_in_window) >= MAX_REQUESTS_PER_HOUR))) return null;
        if (!row) {
            await db.execute(
                `INSERT INTO Password_Reset_Challenges
                   (user_id, otp_hash, otp_expires_at, requested_at, window_started_at)
                 VALUES (?, ?, DATE_ADD(UTC_TIMESTAMP(), INTERVAL 5 MINUTE),
                         UTC_TIMESTAMP(), UTC_TIMESTAMP())`,
                [user.user_id, otpHash]
            );
        } else {
            await db.execute(
                `UPDATE Password_Reset_Challenges
                 SET otp_hash = ?, otp_expires_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 5 MINUTE),
                     attempts = 0, reset_token_hash = NULL, reset_expires_at = NULL,
                     requested_at = UTC_TIMESTAMP(),
                     window_started_at = IF(?, window_started_at, UTC_TIMESTAMP()),
                     requests_in_window = ?
                 WHERE user_id = ?`,
                [otpHash, Number(row.in_window) ? 1 : 0,
                    Number(row.in_window) ? Number(row.requests_in_window) + 1 : 1, user.user_id]
            );
        }
        return { email: user.email };
    });
}

// OTP dùng một lần. Sai mã cũng phải commit số lần thử.
async function verify(email, otpHash, tokenHash) {
    return Boolean(await withCustomer(email, async (db, user, row) => {
        if (!row || !row.otp_hash || !Number(row.otp_valid) || Number(row.attempts) >= MAX_ATTEMPTS) {
            return false;
        }
        if (!hashesMatch(row.otp_hash, otpHash)) {
            await db.execute(
                "UPDATE Password_Reset_Challenges SET attempts = attempts + 1 WHERE user_id = ?", [user.user_id]
            );
            return false;
        }
        await db.execute(
            `UPDATE Password_Reset_Challenges
             SET otp_hash = NULL, otp_expires_at = NULL,
                 reset_token_hash = ?, reset_expires_at = DATE_ADD(UTC_TIMESTAMP(), INTERVAL 10 MINUTE)
             WHERE user_id = ?`, [tokenHash, user.user_id]
        );
        return true;
    }));
}

// Chỉ token hợp lệ mới đổi mật khẩu, đồng thời thu hồi mọi phiên hiện có.
// Giữ thông tin hạn mức gửi mã để reset thành công không làm mất rate limit.
async function consume(email, tokenHash, makePasswordHash) {
    return Boolean(await withCustomer(email, async (db, user, row) => {
        if (!row || !Number(row.reset_valid) || !hashesMatch(row.reset_token_hash, tokenHash)) return false;
        const passwordHash = await makePasswordHash();
        await db.execute("UPDATE Users SET password_hash = ? WHERE user_id = ?", [passwordHash, user.user_id]);
        await db.execute(
            "UPDATE Sessions SET revoked_at = UTC_TIMESTAMP() WHERE user_id = ? AND revoked_at IS NULL",
            [user.user_id]
        );
        await db.execute(
            `UPDATE Password_Reset_Challenges
             SET otp_hash = NULL, otp_expires_at = NULL,
                 reset_token_hash = NULL, reset_expires_at = NULL
             WHERE user_id = ?`, [user.user_id]
        );
        return true;
    }));
}

module.exports = { issue, verify, consume };
