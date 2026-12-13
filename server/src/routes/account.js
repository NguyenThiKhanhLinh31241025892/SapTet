const express = require("express");
const {
  requireAuth,
  requireCustomer,
  requireCsrf,
  requireTrustedOrigin
} = require("../middleware/auth.middleware");
const accountService = require("../services/account.service");

const router = express.Router();

// Không cache dữ liệu cá nhân & đơn hàng
router.use((req, res, next) => {
  res.set("Cache-Control", "no-store");
  next();
});

// GET /api/account/profile — Xem hồ sơ người dùng đang đăng nhập
router.get("/profile", requireAuth, async (req, res, next) => {
  try {
    const profile = await accountService.getProfile(req.auth.user.id);
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "Không tìm thấy thông tin tài khoản.",
        error: { code: "USER_NOT_FOUND" }
      });
    }
    return res.json({
      success: true,
      data: { profile }
    });
  } catch (error) {
    return next(error);
  }
});

// PUT /api/account/profile — Cập nhật hồ sơ người dùng đang đăng nhập
router.put(
  "/profile",
  requireTrustedOrigin,
  requireAuth,
  requireCsrf,
  async (req, res, next) => {
    try {
      if (!req.is("application/json")) {
        return res.status(415).json({
          success: false,
          message: "Yêu cầu phải sử dụng JSON.",
          error: { code: "UNSUPPORTED_MEDIA_TYPE" }
        });
      }

      const profile = await accountService.updateProfile(
        req.auth.user.id,
        req.body || {}
      );

      return res.json({
        success: true,
        message: "Cập nhật thông tin cá nhân thành công.",
        data: { profile }
      });
    } catch (error) {
      if (error.status) {
        return res.status(error.status).json({
          success: false,
          message: error.message,
          error: { code: error.code || "BAD_REQUEST" }
        });
      }
      return next(error);
    }
  }
);

// GET /api/account/orders?status=all|pending_payment|pending_delivery|shipping|completed
router.get(
  "/orders",
  requireAuth,
  requireCustomer,
  async (req, res, next) => {
    try {
      const allowedStatuses = new Set([
        "all",
        "pending_payment",
        "pending_delivery",
        "shipping",
        "completed"
      ]);
      const status = allowedStatuses.has(req.query.status)
        ? req.query.status
        : "all";

      const result = await accountService.getCustomerOrders(
        req.auth.user.id,
        status
      );

      return res.json({
        success: true,
        data: result
      });
    } catch (error) {
      return next(error);
    }
  }
);

module.exports = router;