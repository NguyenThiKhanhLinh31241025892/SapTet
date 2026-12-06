const mysql = require("mysql2/promise");
const path = require("node:path");
const fs = require("node:fs");

require("dotenv").config({
    path: path.join(__dirname, ".env"),
    quiet: true
});

let pool;

// Tạo và tái sử dụng nhóm kết nối MySQL
function getPool() {
    if (pool) {
        return pool;
    }

    const required = [
        "DB_HOST",
        "DB_USER",
        "DB_PASSWORD"
    ];

    for (const key of required) {
        if (!process.env[key]) {
            const error = new Error(
                `Missing database configuration: ${key}`
            );
            error.code = "DB_CONFIG_MISSING";
            throw error;
        }
    }

    const host = process.env.DB_HOST;

    const isLocal = [
        "localhost",
        "127.0.0.1",
        "::1"
    ].includes(host);

    const useSSL = process.env.DB_SSL === "true";

    // Không gửi thông tin đăng nhập
    // đến database từ xa qua kết nối không mã hóa
    if (!isLocal && !useSSL) {
        const error = new Error(
            "Remote database requires TLS"
        );
        error.code = "DB_TLS_REQUIRED";
        throw error;
    }

    const config = {
        host,
        port: Number(process.env.DB_PORT || 3306),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        waitForConnections: true,
        connectionLimit: 5,
        queueLimit: 10,
        connectTimeout: 10000
    };

    if (process.env.DB_NAME) {
        config.database = process.env.DB_NAME;
    }
        // Chỉ dùng cho MySQL chạy trên máy mình (localhost):
    // cho phép lấy khóa mã hóa mật khẩu khi chưa dùng TLS
    if (isLocal && !useSSL && process.env.DB_ALLOW_PUBLIC_KEY === "true") {
        config.allowPublicKeyRetrieval = true;
    }

    if (useSSL) {
        config.ssl = {
            rejectUnauthorized: true,
            verifyIdentity: true
        };

        if (process.env.DB_SSL_CA_PATH) {
            config.ssl.ca = fs.readFileSync(
                path.resolve(
                    __dirname,
                    process.env.DB_SSL_CA_PATH
                )
            );
        }
    }

    pool = mysql.createPool(config);

    return pool;
}

// Kiểm tra MySQL có phản hồi không
async function checkDatabase() {
    const [rows] = await getPool().query(
        "SELECT 1 AS connection_ok"
    );

    return rows[0].connection_ok === 1;
}

// Đóng kết nối khi không cần sử dụng
async function closeDatabase() {
    if (pool) {
        await pool.end();
        pool = undefined;
    }
}

module.exports = {
    getPool,
    checkDatabase,
    closeDatabase
};