const bcrypt = require("bcryptjs");
const { randomInt, randomBytes, createHash, createHmac } = require("node:crypto");
const model = require("./password-reset.model");
const mail = require("./password-reset.mail");
const { AuthError, normalizeEmail, validateEmail, validatePassword } = require("./auth.validation");

function getEmail(body) {
    const email = normalizeEmail(body?.email);
    validateEmail(email);
    return email;
}

function getPepper() {
    const pepper = process.env.PASSWORD_RESET_PEPPER || "";
    if (!/^[a-f0-9]{64}$/i.test(pepper) || !mail.isConfigured()) {
        throw new AuthError(503, "PASSWORD_RESET_UNAVAILABLE",
            "Chức năng khôi phục mật khẩu chưa được cấu hình. Vui lòng thử lại sau.");
    }
    return Buffer.from(pepper, "hex");
}

function hashOtp(email, otp, pepper) {
    return createHmac("sha256", pepper).update(email).update(":").update(otp).digest();
}
const hashToken = token => createHash("sha256").update(token).digest();
const invalidOtp = () => new AuthError(400, "INVALID_OTP",
    "Mã OTP không hợp lệ, đã hết hạn hoặc đã vượt số lần thử. Vui lòng gửi lại mã.");
const invalidToken = () => new AuthError(400, "INVALID_RESET_TOKEN",
    "Phiên đặt lại mật khẩu không hợp lệ hoặc đã hết hạn. Vui lòng yêu cầu mã mới.");

// Thông báo giống nhau với email chưa đăng ký, tài khoản khoá, Admin và
// yêu cầu đang bị giới hạn. Không trả OTP hoặc thông tin tài khoản về FE.
async function requestOtp(body) {
    const email = getEmail(body);
    const pepper = getPepper();
    const otp = String(randomInt(0, 1000000)).padStart(6, "0");
    const [issued] = await Promise.all([
        model.issue(email, hashOtp(email, otp, pepper)),
        new Promise(resolve => setTimeout(resolve, 300))
    ]);
    if (issued) {
        // Không chờ nhà cung cấp email trong HTTP phản hồi để giảm khác biệt
        // thời gian giữa email tồn tại và không tồn tại.
        void mail.sendOtp(issued.email, otp).catch(() => {
            console.warn("[Password reset] Email delivery failed; request a new code.");
        });
    }
}

async function verifyOtp(body) {
    const email = getEmail(body);
    const pepper = getPepper();
    const otp = typeof body?.otp === "string" ? body.otp.trim() : "";
    if (!/^\d{6}$/.test(otp)) throw invalidOtp();
    const resetToken = randomBytes(32).toString("hex");
    const verified = await model.verify(email, hashOtp(email, otp, pepper), hashToken(resetToken));
    if (!verified) throw invalidOtp();
    return { resetToken };
}

async function resetPassword(body) {
    const email = getEmail(body);
    getPepper();
    validatePassword(body?.newPassword);
    const token = typeof body?.resetToken === "string" ? body.resetToken : "";
    if (!/^[a-f0-9]{64}$/.test(token)) throw invalidToken();
    const changed = await model.consume(email, hashToken(token),
        () => bcrypt.hash(body.newPassword, 12));
    if (!changed) throw invalidToken();
}

module.exports = { requestOtp, verifyOtp, resetPassword };
