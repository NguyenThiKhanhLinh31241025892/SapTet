const express = require("express");
const reviewService = require("../services/reviews.service");
const {
    optionalAuth,
    requireAuth,
    requireCustomer,
    requireTrustedOrigin,
    requireCsrf
} = require("../middleware/auth.middleware");

const router = express.Router();

function handleReviewError(error, res, next) {
    if (error instanceof reviewService.ReviewError) {
        return res.status(error.status).json({
            success: false,
            message: error.message,
            error: {
                code: error.code,
                fields: error.fields || undefined
            }
        });
    }
    return next(error);
}

// GET /api/reviews/:code - Đọc danh sách đánh giá + kiểm tra điều kiện đánh giá của user hiện tại
router.get("/:code", optionalAuth, async (req, res, next) => {
    try {
        const data = await reviewService.getReviewsByProductCode(
            req.params.code,
            req.auth?.user || null
        );
        return res.status(200).json({
            success: true,
            message: "Reviews retrieved",
            data
        });
    } catch (error) {
        return handleReviewError(error, res, next);
    }
});

// POST /api/reviews/:code - Customer đã mua hàng gửi đánh giá mới
router.post(
    "/:code",
    requireTrustedOrigin,
    requireAuth,
    requireCustomer,
    requireCsrf,
    async (req, res, next) => {
        try {
            const data = await reviewService.createReview(
                req.params.code,
                req.auth.user,
                req.body
            );
            return res.status(201).json({
                success: true,
                message: "Cảm ơn bạn! Đánh giá của bạn đã được ghi nhận.",
                data
            });
        } catch (error) {
            return handleReviewError(error, res, next);
        }
    }
);

module.exports = router;