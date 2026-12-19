// Kiểm thử service/model với DB và nhà cung cấp email giả lập.
// Không cần DB thật, không gửi email, không sử dụng secret production.
// Chạy: cd server && node --test scripts/test-password-reset.js
const { test } = require("node:test");
const assert = require("node:assert/strict");
const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");

process.env.RESEND_API_KEY = "test-only-not-a-real-key";
process.env.PASSWORD_RESET_FROM = "test@example.invalid";
process.env.PASSWORD_RESET_PEPPER = "a".repeat(64);

let now = 3600;
let user = { user_id: 1, email: "customer@example.invalid", role: "Khách hàng", is_active: 1, password_hash: "old-hash" };
let row = null;
let revoked = false;
const sent = [];
const fakeConnection = {
    async beginTransaction() {},
    async commit() {},
    async rollback() {},
    release() {},
    async execute(sql, args = []) {
        const q = sql.replace(/\s+/g, " ").trim();
        if (q.startsWith("SELECT user_id, email FROM Users")) {
            return [[args[0] === user.email && user.is_active && user.role === "Khách hàng" ? user : null].filter(Boolean)];
        }
        if (q.startsWith("SELECT *,") && q.includes("Password_Reset_Challenges")) {
            return [row ? [{ ...row, cooling_down: now - row.requested_at < 60,
                in_window: now - row.window_started_at < 3600, otp_valid: row.otp_expires_at > now,
                reset_valid: row.reset_expires_at > now }] : []];
        }
        if (q.startsWith("INSERT INTO Password_Reset_Challenges")) {
            row = { user_id: args[0], otp_hash: args[1], otp_expires_at: now + 300,
                requested_at: now, window_started_at: now, requests_in_window: 1, attempts: 0 };
        } else if (q.startsWith("UPDATE Password_Reset_Challenges SET otp_hash = ?")) {
            Object.assign(row, { otp_hash: args[0], otp_expires_at: now + 300, attempts: 0,
                reset_token_hash: null, reset_expires_at: null, requested_at: now,
                window_started_at: args[1] ? row.window_started_at : now, requests_in_window: args[2] });
        } else if (q.includes("SET attempts = attempts + 1")) {
            row.attempts++;
        } else if (q.includes("reset_token_hash = ?") && q.includes("SET otp_hash = NULL")) {
            Object.assign(row, { otp_hash: null, otp_expires_at: null,
                reset_token_hash: args[0], reset_expires_at: now + 600 });
        } else if (q.startsWith("UPDATE Users SET password_hash")) {
            user.password_hash = args[0];
        } else if (q.startsWith("UPDATE Sessions SET revoked_at")) {
            revoked = true;
        } else if (q.startsWith("UPDATE Password_Reset_Challenges SET otp_hash = NULL")) {
            Object.assign(row, { otp_hash: null, otp_expires_at: null, reset_token_hash: null, reset_expires_at: null });
        } else {
            throw new Error("Unexpected SQL: " + q);
        }
        return [[{ affectedRows: 1 }]];
    }
};
require.cache[require.resolve("../db")] = { exports: { getPool: () => ({ getConnection: async () => fakeConnection }) } };
global.fetch = async (url, options) => {
    assert.equal(url, "https://api.resend.com/emails");
    const body = JSON.parse(options.body);
    sent.push({ email: body.to[0], otp: body.text.match(/Mã xác minh của bạn: (\d{6})/)[1] });
    return { ok: true };
};
const service = require("../src/auth/password-reset.service");
const email = user.email;
const rejectCode = async (promise, code) => assert.rejects(promise, error => error.code === code);
const sha = value => crypto.createHash("sha256").update(value).digest();

test("Luồng quên mật khẩu, giới hạn, hết hạn và token dùng một lần (DB/email giả lập)", async t => {
    await t.test("Email không tồn tại, Admin hoặc tài khoản khoá không gửi mail và không tiết lộ tài khoản", async () => {
        assert.equal(await service.requestOtp({ email: "missing@example.invalid" }), undefined);
        user.role = "Quản trị viên";
        assert.equal(await service.requestOtp({ email }), undefined);
        user.role = "Khách hàng";
        user.is_active = 0;
        assert.equal(await service.requestOtp({ email }), undefined);
        user.is_active = 1;
        assert.equal(sent.length, 0);
    });
    await t.test("OTP hợp lệ có 6 chữ số, chỉ lưu hash; gửi lại trước 60s bị giới hạn", async () => {
        await service.requestOtp({ email: "  CUSTOMER@example.invalid " });
        assert.equal(sent.length, 1);
        assert.match(sent[0].otp, /^\d{6}$/);
        assert.equal(row.otp_hash.length, 32);
        assert.notDeepEqual(row.otp_hash, Buffer.from(sent[0].otp));
        await service.requestOtp({ email });
        assert.equal(sent.length, 1);
    });
    await t.test("Sai OTP 5 lần thì mã bị chặn, kể cả khi nhập đúng", async () => {
        const wrong = sent[0].otp === "000000" ? "000001" : "000000";
        for (let i = 0; i < 5; i++) await rejectCode(service.verifyOtp({ email, otp: wrong }), "INVALID_OTP");
        assert.equal(row.attempts, 5);
        await rejectCode(service.verifyOtp({ email, otp: sent[0].otp }), "INVALID_OTP");
    });
    await t.test("OTP hết hạn sau 5 phút", async () => {
        now += 61;
        await service.requestOtp({ email });
        const expired = sent.at(-1).otp;
        now += 301;
        await rejectCode(service.verifyOtp({ email, otp: expired }), "INVALID_OTP");
    });
    await t.test("OTP chỉ dùng một lần, không nhận token nếu bỏ qua OTP", async () => {
        await rejectCode(service.resetPassword({ email, newPassword: "new-password-2026", resetToken: "f".repeat(64) }), "INVALID_RESET_TOKEN");
        await service.requestOtp({ email });
        const otp = sent.at(-1).otp;
        const { resetToken } = await service.verifyOtp({ email, otp });
        assert.match(resetToken, /^[a-f0-9]{64}$/);
        assert.deepEqual(row.reset_token_hash, sha(resetToken));
        assert.equal(row.otp_hash, null);
        await rejectCode(service.verifyOtp({ email, otp }), "INVALID_OTP");
        await rejectCode(service.resetPassword({ email, newPassword: "short", resetToken }), "INVALID_PASSWORD");
        now += 601;
        await rejectCode(service.resetPassword({ email, newPassword: "new-password-2026", resetToken }), "INVALID_RESET_TOKEN");
    });
    await t.test("Đặt lại hợp lệ: bcrypt, thu hồi phiên và từ chối dùng lại token", async () => {
        await service.requestOtp({ email });
        const { resetToken } = await service.verifyOtp({ email, otp: sent.at(-1).otp });
        const newPassword = "new-password-2026";
        await service.resetPassword({ email, newPassword, resetToken });
        assert.equal(await bcrypt.compare(newPassword, user.password_hash), true);
        assert.equal(revoked, true);
        assert.equal(row.reset_token_hash, null);
        await rejectCode(service.resetPassword({ email, newPassword, resetToken }), "INVALID_RESET_TOKEN");
    });
    await t.test("Tối đa 5 lần phát OTP/giờ, kể cả khi đã reset thành công", async () => {
        now += 61;
        await service.requestOtp({ email });
        assert.equal(sent.length, 5);
        now += 61;
        await service.requestOtp({ email });
        assert.equal(sent.length, 5);
    });
    await t.test("Thiếu cấu hình email không giả vờ gửi OTP", async () => {
        const before = sent.length;
        delete process.env.RESEND_API_KEY;
        await rejectCode(service.requestOtp({ email }), "PASSWORD_RESET_UNAVAILABLE");
        assert.equal(sent.length, before);
    });
});
