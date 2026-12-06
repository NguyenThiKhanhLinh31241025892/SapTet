const cors = require("cors");
const express = require("express");
const path = require("node:path");

require("dotenv").config({
    path: path.join(__dirname, ".env"),
    quiet: true
});

const healthRoutes = require(
    "./src/routes/health.routes"
);

const {
    notFound,
    errorHandler
} = require(
    "./src/middleware/error.middleware"
);

const {
    closeDatabase
} = require("./db");

const app = express();

const PORT = Number(process.env.PORT || 3000);

app.disable("x-powered-by");
const allowedOrigins = (
    process.env.FRONTEND_ORIGINS ||
    "http://127.0.0.1:5500"
).split(",").map(origin => origin.trim());

app.use(cors({
    origin: allowedOrigins,
    credentials: true,
    methods: [
        "GET",
        "POST",
        "PATCH",
        "DELETE",
        "OPTIONS"
    ],
    allowedHeaders: [
        "Content-Type",
        "X-CSRF-Token"
    ]
}));

// Cho phép API đọc dữ liệu JSON
app.use(express.json({
    limit: "1mb"
}));

// Đăng ký Health API
app.use("/api/health", healthRoutes);

// Xử lý API không tồn tại và lỗi
app.use(notFound);
app.use(errorHandler);

// Chạy Backend cục bộ
const server = app.listen(
    PORT,
    "127.0.0.1",
    () => {
        console.log(
            `Sap Tet API: http://127.0.0.1:${PORT}`
        );
    }
);

// Đóng Server và Database an toàn
function shutdown() {
    server.close(async () => {
        try {
            await closeDatabase();
        } finally {
            process.exit(0);
        }
    });
}

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);