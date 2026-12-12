
const express = require("express");

const {
    getRecommendations
} = require("../services/recommendations");

const router = express.Router();

// GET /api/recommendations?remainingBudget=120000
router.get("/", async (req, res, next) => {
    res.set("Cache-Control", "no-store");

    try {
        const rawBudget = req.query.remainingBudget;

        // Kiểm tra ngân sách gửi lên
        if (
            typeof rawBudget !== "string" ||
            !/^\d{1,12}$/.test(rawBudget)
        ) {
            return res.status(400).json({
                success: false,
                message: "Ngân sách còn lại phải là số nguyên không âm.",
                error: {
                    code: "INVALID_BUDGET"
                }
            });
        }

        const remainingBudget = Number(rawBudget);

        const result = await getRecommendations(
            remainingBudget
        );

        return res.status(200).json({
            success: true,
            message: result.count > 0
                ? "Gợi ý sản phẩm thành công."
                : "Không có sản phẩm phù hợp với ngân sách còn lại.",
            data: result
        });

    } catch (error) {
        return next(error);
    }
});

module.exports = router;
