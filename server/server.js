const express = require("express");
const path = require("node:path");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const voucherRoutes = require("./src/routes/vouchers");

// Đọc biến môi trường
require("dotenv").config({
    path: path.join(__dirname, ".env"),
    quiet: true
});

// Import Routes
const healthRoutes = require("./src/routes/health.routes");
const productRoutes = require("./src/routes/products");
const recommendationRoutes = require("./src/routes/recommendations");
const authRoutes = require("./src/auth/auth.routes");
const shippingRoutes = require("./src/routes/shipping");

// Import Middleware
const {
    notFound,
    errorHandler
} = require("./src/middleware/error.middleware");
const {
    requireAuth
} = require("./src/middleware/auth.middleware");

// Import Database
const {
    closeDatabase
} = require("./db");

// Khởi tạo Express
const app = express();

// Cấu hình Local và Render
const PORT = Number(process.env.PORT || 8080);

const HOST = process.env.HOST ||
    (process.env.RENDER === "true"
        ? "0.0.0.0"
        : "127.0.0.1");

app.disable("x-powered-by");

// Danh sách Frontend được phép gọi API

// ==========================================
// CORS CONFIGURATION - SAP TET
// ==========================================

const defaultAllowedOrigins = [
    // Production - GitHub Pages
    "https://nguyenthikhanhlinh31241025892.github.io",

    // Local development
    "http://127.0.0.1:5500",
    "http://127.0.0.1:3002",
    "http://localhost:5500",
    "http://localhost:3002"
];

// Đọc thêm các domain được khai báo trên Render
const environmentOrigins = (
    process.env.FRONTEND_ORIGINS || ""
)
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);

// Gộp danh sách, tránh trùng lặp
const allowedOrigins = new Set([
    ...defaultAllowedOrigins,
    ...environmentOrigins
]);

app.locals.allowedOrigins = [...allowedOrigins];

// Cấu hình CORS
app.use(cors({
    origin: function (origin, callback) {

        // Cho phép request không có Origin
        // Ví dụ: server-to-server hoặc health check
        if (!origin) {
            return callback(null, true);
        }

        if (allowedOrigins.has(origin)) {
            return callback(null, true);
        }

        console.warn(
            "[CORS] Blocked origin:",
            origin
        );

        return callback(null, false);
    },

    credentials: true,

    methods: [
        "GET",
        "POST",
        "PUT",
        "PATCH",
        "DELETE",
        "OPTIONS"
    ],

    allowedHeaders: [
        "Content-Type",
        "Authorization",
        "X-CSRF-Token",
        "X-Order-Token"
    ]
}));


// Cho phép API đọc dữ liệu JSON
app.use(express.json({
    limit: "1mb"
}));

app.use(cookieParser());

// Đăng ký Health API
app.use("/api/health", healthRoutes);

// Đăng ký Products API
app.use("/api/products", productRoutes);
app.use("/api/recommendations", recommendationRoutes);
const reviewRoutes = require("./src/routes/reviews");
app.use("/api/reviews", reviewRoutes);
app.use("/api/vouchers", voucherRoutes);
app.use("/api/auth", authRoutes);

const accountRoutes = require("./src/routes/account");
app.use("/api/account", accountRoutes);

const cartRoutes = require("./src/routes/cart");
app.use("/api/cart", cartRoutes);
const orderRoutes = require("./src/routes/orders");
app.use("/api/orders", orderRoutes);
const paymentRoutes = require("./src/routes/payments");
app.use("/api/payments", paymentRoutes);

// Đăng ký Shipping API
app.use("/api/shipping", shippingRoutes);

// Đăng ký Tính giá hộp tự phối + báo giá giỏ hàng (Task 42)
const { customBoxRouter, pricingRouter } = require("./src/routes/pricing");
app.use("/api/custom-box", customBoxRouter);
app.use("/api/pricing", pricingRouter);

// Đăng ký Chatbot tư vấn từ MySQL (Task 53)
const chatbotRoutes = require("./src/routes/chatbot");
app.use("/api/chatbot", chatbotRoutes);

// Đăng ký Admin Quản lý sản phẩm & danh mục (gắn requireAuth để đọc cookie phiên đăng nhập)
const adminProductsRoutes = require("./src/routes/admin/products");
app.use("/api/admin/products", requireAuth, adminProductsRoutes);
const adminCategoriesRoutes = require("./src/routes/admin/categories");
app.use("/api/admin/categories", requireAuth, adminCategoriesRoutes);
const adminPromotionsRoutes = require("./src/routes/admin/promotions");
app.use("/api/admin/promotions", requireAuth, adminPromotionsRoutes);
const adminOrdersRoutes = require("./src/routes/admin/orders");
app.use("/api/admin/orders", requireAuth, adminOrdersRoutes);
const adminDashboardRoutes = require("./src/routes/admin/dashboard");
app.use("/api/admin/dashboard", requireAuth, adminDashboardRoutes);
const adminUsersRoutes = require("./src/routes/admin/users");
app.use("/api/admin/users", requireAuth, adminUsersRoutes);

// Phục vụ giao diện Frontend trực tiếp trên cùng cổng 8080 (chặn truy cập vào thư mục server)
app.use((req, res, next) => {
    if (req.path === "/server" || req.path.startsWith("/server/")) return next();
    express.static(path.join(__dirname, ".."))(req, res, next);
});

// Xử lý API không tồn tại và lỗi
app.use(notFound);
app.use(errorHandler);

// Khởi chạy Backend
const server = app.listen(
    PORT,
    HOST,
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
            `Sap Tet API: http://${HOST}:${PORT}`
        );

        console.log(
            `Environment: ${process.env.NODE_ENV || "development"}`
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