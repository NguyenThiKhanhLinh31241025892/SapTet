const express = require("express");
const path = require("node:path");
const cors = require("cors");

require("dotenv").config({
    path: path.join(__dirname, ".env"),
    quiet: true
});

const healthRoutes = require("./src/routes/health.routes");
const productRoutes = require("./src/routes/products");

const {
    notFound,
    errorHandler
} = require("./src/middleware/error.middleware");

const {
    closeDatabase
} = require("./db");

const app = express();

const PORT = Number(process.env.PORT || 3000);

app.disable("x-powered-by");

// Cho phép CORS kèm credentials để api-client.js gọi API mượt mà
app.use(cors({
    origin: function (origin, callback) {
        if (!origin || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
            return callback(null, true);
        }
        return callback(new Error("Not allowed by CORS"));
    },
    credentials: true
}));

// Cho phép API đọc dữ liệu JSON
app.use(express.json({
    limit: "1mb"
}));

// Đăng ký Health API
app.use("/api/health", healthRoutes);

// Đăng ký Products API
app.use("/api/products", productRoutes);

// Xử lý API không tồn tại và lỗi
app.use(notFound);
app.use(errorHandler);

// Chạy Backend cục bộ
const server = app.listen(
    PORT,
    "127.0.0.1",
    (error) => {
        if (error) {
            console.error(
                "Server startup failed:",
                error.code,
                error.message
            );
            process.exit(1);
        }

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