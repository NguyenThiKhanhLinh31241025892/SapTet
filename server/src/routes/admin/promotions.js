const express = require("express");
const router = express.Router();
const { requireAuth, requireCsrf } = require("../../middleware/auth.middleware");
const { requireAdmin } = require("../../middleware/admin.middleware");
const adminPromotions = require("../../services/admin-promotions");

// Bắt buộc đăng nhập & có quyền Quản trị viên
router.use(requireAuth, requireAdmin);

function handleError(err, res, next) {
    if (err instanceof adminPromotions.AdminPromotionError) {
        return res.status(err.status).json({
            success: false,
            message: err.message,
            error: {
                code: err.code,
                detail: err.detail,
                ...err.extra
            }
        });
    }
    return next(err);
}

// Danh sách mã & chương trình khuyến mãi
router.get("/", async (req, res, next) => {
    try {
        const result = await adminPromotions.listPromotions(req.query);
        res.json({ success: true, data: result });
    } catch (err) {
        handleError(err, res, next);
    }
});

// Chi tiết 1 mã
router.get("/:id", async (req, res, next) => {
    try {
        const item = await adminPromotions.getPromotion(req.params.id);
        res.json({ success: true, data: item });
    } catch (err) {
        handleError(err, res, next);
    }
});

// Tạo mã khuyến mãi mới
router.post("/", requireCsrf, async (req, res, next) => {
    try {
        const created = await adminPromotions.createPromotion(req.body);
        res.status(201).json({ success: true, data: created });
    } catch (err) {
        handleError(err, res, next);
    }
});

// Cập nhật điều kiện, thời hạn, lượt dùng
router.put("/:id", requireCsrf, async (req, res, next) => {
    try {
        const updated = await adminPromotions.updatePromotion(req.params.id, req.body);
        res.json({ success: true, data: updated });
    } catch (err) {
        handleError(err, res, next);
    }
});

// Khóa / Mở khóa mã (isActive: true/false)
router.patch("/:id/status", requireCsrf, async (req, res, next) => {
    try {
        const updated = await adminPromotions.setStatus(req.params.id, req.body.isActive);
        res.json({ success: true, data: updated });
    } catch (err) {
        handleError(err, res, next);
    }
});

// Xóa mã (chỉ cho xóa khi chưa từng được dùng)
router.delete("/:id", requireCsrf, async (req, res, next) => {
    try {
        const result = await adminPromotions.deletePromotion(req.params.id);
        res.json({ success: true, data: result });
    } catch (err) {
        handleError(err, res, next);
    }
});

module.exports = router;