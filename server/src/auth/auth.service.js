const bcrypt = require("bcryptjs");
const { OAuth2Client } = require("google-auth-library");

const {
    randomBytes,
    createHash
} = require("node:crypto");

const model = require("./auth.model");

const {
    AuthError,
    validateRegister,
    validateLogin
} = require("./auth.validation");

const BCRYPT_ROUNDS = 12;
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

// Hash giả dùng để hạn chế khác biệt thời gian
// kiểm tra giữa email tồn tại và không tồn tại
const DUMMY_HASH = bcrypt.hashSync(
    randomBytes(32).toString("hex"),
    BCRYPT_ROUNDS
);

function publicUser(user) {
    const roles = {
        "Khách hàng": "customer",
        "Quản trị viên": "admin"
    };

    const role = roles[user.role];

    if (!role) {
        throw new AuthError(
            403,
            "INVALID_ROLE",
            "Vai trò tài khoản không hợp lệ."
        );
    }

    return {
        id: user.user_id,
        fullName: user.full_name,
        email: user.email,
        role
    };
}

function hashToken(token) {
    return createHash("sha256")
        .update(token)
        .digest();
}

// Đăng ký
async function register(body) {
    const {
        fullName,
        email,
        password
    } = validateRegister(body);

    const existing = await model.findUserByEmail(email);

    if (existing) {
        throw new AuthError(
            409,
            "EMAIL_EXISTS",
            "Email đã được sử dụng."
        );
    }

    const passwordHash = await bcrypt.hash(
        password,
        BCRYPT_ROUNDS
    );

    try {
        const user = await model.createCustomer(
            fullName,
            email,
            passwordHash
        );

        return publicUser(user);
    } catch (error) {
        // Xử lý cả trường hợp đăng ký đồng thời
        if (
            error.code === "ER_DUP_ENTRY" ||
            error.errno === 1062
        ) {
            throw new AuthError(
                409,
                "EMAIL_EXISTS",
                "Email đã được sử dụng."
            );
        }

        throw error;
    }
}

// Đăng nhập
async function login(body) {
    const { email, password } = validateLogin(body);

    const user = await model.findUserByEmail(email);

    // Tài khoản seed cũ có thể không chứa bcrypt hash
    const validHash =
        typeof user?.password_hash === "string" &&
        /^\$2[aby]\$\d{2}\$[./A-Za-z0-9]{53}$/
            .test(user.password_hash);

    const passwordMatches = await bcrypt.compare(
        password,
        validHash ? user.password_hash : DUMMY_HASH
    );

    if (!user || !validHash || !passwordMatches) {
        throw new AuthError(
            401,
            "INVALID_CREDENTIALS",
            "Email hoặc mật khẩu không đúng."
        );
    }

    if (!Number(user.is_active)) {
        throw new AuthError(
            403,
            "ACCOUNT_DISABLED",
            "Tài khoản đã bị khóa."
        );
    }

    const safeUser = publicUser(user);

    const sessionToken =
        randomBytes(32).toString("hex");

    const csrfToken =
        randomBytes(32).toString("hex");

    const created = await model.createSession(
        hashToken(sessionToken),
        user.user_id,
        csrfToken,
        user.password_hash
    );
    if (!created) {
        throw new AuthError(401, "INVALID_CREDENTIALS", "Email hoặc mật khẩu không đúng.");
    }

    return {
        user: safeUser,
        sessionToken,
        csrfToken
    };
}

// Đăng nhập bằng Google
async function loginWithGoogle(credential) {
    if (!process.env.GOOGLE_CLIENT_ID) {
        throw new AuthError(
            500,
            "OAUTH_NOT_CONFIGURED",
            "Máy chủ chưa cấu hình Google OAuth."
        );
    }

    if (typeof credential !== "string" || !credential.trim()) {
        throw new AuthError(
            400,
            "INVALID_GOOGLE_TOKEN",
            "Thiếu mã xác thực từ Google."
        );
    }

    let payload;
    try {
        const ticket = await googleClient.verifyIdToken({
            idToken: credential,
            audience: process.env.GOOGLE_CLIENT_ID
        });
        payload = ticket.getPayload();
    } catch (error) {
        throw new AuthError(
            401,
            "INVALID_GOOGLE_TOKEN",
            "Phiên xác thực Google không hợp lệ hoặc đã hết hạn."
        );
    }

    const email = String(payload?.email || "").trim().toLowerCase();
    if (!email || !payload?.email_verified) {
        throw new AuthError(
            401,
            "UNVERIFIED_GOOGLE_EMAIL",
            "Tài khoản Google chưa xác minh email."
        );
    }

    let user = await model.findUserByEmail(email);

    // Nếu chưa có tài khoản thì tự động tạo khách hàng mới
    if (!user) {
        const fullName = String(payload.name || email.split("@")[0]).trim().slice(0, 100);
        const randomPasswordHash = await bcrypt.hash(
            randomBytes(32).toString("hex"),
            BCRYPT_ROUNDS
        );

        try {
            const created = await model.createCustomer(
                fullName,
                email,
                randomPasswordHash
            );
            user = { ...created, is_active: 1 };
        } catch (error) {
            if (error.code === "ER_DUP_ENTRY" || error.errno === 1062) {
                user = await model.findUserByEmail(email);
            } else {
                throw error;
            }
        }
    }

    if (!Number(user.is_active)) {
        throw new AuthError(
            403,
            "ACCOUNT_DISABLED",
            "Tài khoản đã bị khóa."
        );
    }

    const safeUser = publicUser(user);
    const sessionToken = randomBytes(32).toString("hex");
    const csrfToken = randomBytes(32).toString("hex");

    await model.createSession(
        hashToken(sessionToken),
        user.user_id,
        csrfToken
    );

    return {
        user: safeUser,
        sessionToken,
        csrfToken
    };
}

// Đọc phiên đăng nhập
async function getSession(token) {
    if (
        typeof token !== "string" ||
        !/^[a-f0-9]{64}$/.test(token)
    ) {
        return null;
    }

    const sessionHash = hashToken(token);

    const session = await model.findSession(sessionHash);

    if (!session) {
        return null;
    }

    return {
        user: publicUser(session),
        csrfToken: session.csrf_token,
        sessionHash
    };
}

async function logout(sessionHash) {
    await model.revokeSession(sessionHash);
}

module.exports = {
    register,
    login,
    loginWithGoogle,
    getSession,
    logout
};