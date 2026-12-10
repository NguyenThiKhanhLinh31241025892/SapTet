const express = require("express");
const rateLimit = require("express-rate-limit");
const { generateChatbotAdvice } = require("../services/chatbot");

const router = express.Router();

// Middleware giới hạn request chống spam Gemini API (tối đa 15 lượt / phút / IP)
const chatbotLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: 15,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, res) => {
        return res.status(429).json({
            success: false,
            message: "Bạn đang gửi tin nhắn quá nhanh. Vui lòng thử lại sau 1 phút hoặc xem trực tiếp sản phẩm qua bộ lọc.",
            error: {
                code: "RATE_LIMIT_EXCEEDED"
            },
            data: {
                filterUrl: "products.html"
            }
        });
    }
});

// Middleware kiểm tra đầu vào & chặn dữ liệu nhạy cảm
function validateChatbotRequest(req, res, next) {
    const body = req.body || {};
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!message) {
        return res.status(400).json({
            success: false,
            message: "Vui lòng nhập nội dung câu hỏi tư vấn.",
            error: {
                code: "EMPTY_MESSAGE"
            }
        });
    }

    if (message.length > 500) {
        return res.status(400).json({
            success: false,
            message: "Nội dung câu hỏi tối đa 500 ký tự.",
            error: {
                code: "MESSAGE_TOO_LONG"
            }
        });
    }

    req.chatbotInput = {
        message,
        history: Array.isArray(body.history) ? body.history : []
    };

    return next();
}

// POST /api/chatbot
router.post("/", chatbotLimiter, validateChatbotRequest, async (req, res, next) => {
    try {
        const result = await generateChatbotAdvice(req.chatbotInput);

        return res.status(200).json({
            success: true,
            data: result
        });
    } catch (err) {
        return next(err);
    }
});

module.exports = router;