// server/src/routes/cart.js
const express = require("express");
const router = express.Router();
const cartController = require("../controllers/cart.controller");
const { requireAuth } = require("../middleware/auth.middleware");

// Giỏ hàng chỉ dành cho Customer đã đăng nhập (session cookie)
function requireCustomerRole(req, res, next) {
    const user = req.auth?.user;
    if (!user?.id) {
        return res.status(401).json({
            success: false,
            message: "Vui lòng đăng nhập để sử dụng giỏ hàng tài khoản."
        });
    }
    if (user.role !== "customer") {
        return res.status(403).json({
            success: false,
            message: "Tài khoản quản trị không có giỏ hàng mua sắm."
        });
    }
    req.user = { ...user, user_id: Number(user.id) };
    next();
}

router.use(requireAuth, requireCustomerRole);

router.get("/", cartController.getCart);
router.post("/items", cartController.addItem);
router.patch("/items/:id", cartController.updateQuantity);
router.delete("/items/:id", cartController.removeItem);
router.post("/sync", cartController.syncCart);

module.exports = router;