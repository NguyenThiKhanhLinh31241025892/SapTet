const express = require("express");
const router = express.Router();
const { requireAuth, requireCsrf } = require("../../middleware/auth.middleware");
const { requireAdmin } = require("../../middleware/admin.middleware");
const adminProducts = require("../../services/admin-products");

// 1. Dùng thẳng requireAuth của nhóm (tự đọc session/cookie gắn req.user) -> sau đó tới requireAdmin
router.use(requireAuth, requireAdmin);

function handleError(err, res, next) {
    if (err instanceof adminProducts.AdminError) {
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

// Danh sách (món lẻ, thiệp, combo, vỏ hộp - gồm cả đã ẩn)
router.get("/", async (req, res, next) => {
    try {
        const result = await adminProducts.listProducts(req.query);
        res.json({ success: true, data: result });
    } catch (err) {
        handleError(err, res, next);
    }
});

// Chi tiết 1 sản phẩm (kèm thành phần combo & references)
router.get("/:code", async (req, res, next) => {
    try {
        const product = await adminProducts.getProduct(req.params.code);
        res.json({ success: true, data: product });
    } catch (err) {
        handleError(err, res, next);
    }
});

// Thêm mới (có requireCsrf bảo vệ theo đúng chuẩn auth.routes.js của nhóm)
router.post("/", requireCsrf, async (req, res, next) => {
    try {
        const created = await adminProducts.createProduct(req.body);
        res.status(201).json({ success: true, data: created });
    } catch (err) {
        handleError(err, res, next);
    }
});

// Cập nhật thông tin, giá, tồn kho, thành phần combo
router.put("/:code", requireCsrf, async (req, res, next) => {
    try {
        const updated = await adminProducts.updateProduct(req.params.code, req.body);
        res.json({ success: true, data: updated });
    } catch (err) {
        handleError(err, res, next);
    }
});

// Ẩn / Ngừng bán hoặc Mở bán lại (isActive: true/false)
router.patch("/:code/status", requireCsrf, async (req, res, next) => {
    try {
        const updated = await adminProducts.setStatus(req.params.code, req.body.isActive);
        res.json({ success: true, data: updated });
    } catch (err) {
        handleError(err, res, next);
    }
});

// Xóa vĩnh viễn (tự chặn 409 nếu đã dính đơn hàng/giỏ hàng/review/combo/hộp)
router.delete("/:code", requireCsrf, async (req, res, next) => {
    try {
        const result = await adminProducts.deleteProduct(req.params.code);
        res.json({ success: true, data: result });
    } catch (err) {
        handleError(err, res, next);
    }
});

module.exports = router;