// server/src/routes/cart.js
const express = require("express");
const crypto = require("node:crypto");
const router = express.Router();
const cartController = require("../controllers/cart.controller");
const authModule = require("../middleware/auth.middleware");

// Ưu tiên dùng middleware của nhóm nếu đã có hàm bên trong
const existingAuthFn =
    typeof authModule === "function"
        ? authModule
        : Object.values(authModule || {}).find((fn) => typeof fn === "function");

// Hàm dự phòng giải mã JWT trực tiếp từ header Authorization (HS256)
function verifyBearerJwt(req, res, next) {
    if (existingAuthFn) {
        return existingAuthFn(req, res, next);
    }

    const authHeader = req.headers.authorization || "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Vui lòng đăng nhập để sử dụng giỏ hàng tài khoản."
        });
    }

    try {
        const parts = token.split(".");
        if (parts.length !== 3) throw new Error("Token sai định dạng");

        const [headerB64, payloadB64, signatureB64] = parts;
        const secret = process.env.JWT_SECRET || "sap_tet_secret_key";
        const expectedSig = crypto
            .createHmac("sha256", secret)
            .update(`${headerB64}.${payloadB64}`)
            .digest("base64url");

        if (signatureB64 !== expectedSig) {
            return res.status(401).json({ success: false, message: "Phiên đăng nhập không hợp lệ." });
        }

        const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
        if (payload.exp && Date.now() >= payload.exp * 1000) {
            return res.status(401).json({ success: false, message: "Phiên đăng nhập đã hết hạn." });
        }

        req.user = payload;
        next();
    } catch {
        return res.status(401).json({ success: false, message: "Xác thực đăng nhập thất bại." });
    }
}

function requireCustomerRole(req, res, next) {
    const userId = req.user?.user_id || req.user?.id || req.user?.sub;
    if (!userId) {
        return res.status(401).json({ success: false, message: "Vui lòng đăng nhập để sử dụng giỏ hàng tài khoản." });
    }
    if (req.user.role && req.user.role !== "Khách hàng" && req.user.role !== "Customer") {
        return res.status(403).json({ success: false, message: "Tài khoản quản trị không có giỏ hàng mua sắm." });
    }
    req.user.user_id = Number(userId);
    next();
}

router.use(verifyBearerJwt, requireCustomerRole);

router.get("/", cartController.getCart);
router.post("/items", cartController.addItem);
router.patch("/items/:id", cartController.updateQuantity);
router.delete("/items/:id", cartController.removeItem);
router.post("/sync", cartController.syncCart);

module.exports = router;