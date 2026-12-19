
// Kiểm tra dữ liệu Authentication

class AuthError extends Error {
    constructor(status, code, message) {
        super(message);
        this.status = status;
        this.code = code;
    }
}

function normalizeEmail(email) {
    return typeof email === "string"
        ? email.trim().toLowerCase()
        : "";
}

function validateEmail(email) {
    if (
        email.length > 100 ||
        !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    ) {
        throw new AuthError(
            400,
            "INVALID_EMAIL",
            "Email không hợp lệ."
        );
    }
}

function validatePassword(password) {
    if (
        typeof password !== "string" ||
        password.length < 12 ||
        Buffer.byteLength(password, "utf8") > 72
    ) {
        throw new AuthError(
            400,
            "INVALID_PASSWORD",
            "Mật khẩu cần ít nhất 12 ký tự và không quá 72 byte."
        );
    }
}

function validateRegister(body) {
    const fullName =
        typeof body?.fullName === "string"
            ? body.fullName.trim()
            : "";

    const email = normalizeEmail(body?.email);
    const password = body?.password;

    if (!fullName || fullName.length > 100) {
        throw new AuthError(
            400,
            "INVALID_NAME",
            "Họ tên không hợp lệ."
        );
    }

    validateEmail(email);

    validatePassword(password);

    // Không nhận role từ Frontend
    return { fullName, email, password };
}

function validateLogin(body) {
    const email = normalizeEmail(body?.email);
    const password = body?.password;

    validateEmail(email);

    if (
        typeof password !== "string" ||
        !password ||
        Buffer.byteLength(password, "utf8") > 72
    ) {
        throw new AuthError(
            400,
            "INVALID_PASSWORD",
            "Mật khẩu không hợp lệ."
        );
    }

    return { email, password };
}

module.exports = {
    AuthError,
    normalizeEmail,
    validateEmail,
    validatePassword,
    validateRegister,
    validateLogin
};
