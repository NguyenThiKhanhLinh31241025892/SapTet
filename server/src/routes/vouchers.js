const express = require("express");

const { optionalOrderAuth } = require("../middleware/order-auth");
const {
    getAvailableVouchers,
    validateVoucher,
    redeemVoucher,
    releaseVoucher
} = require("../controllers/vouchers.controller");

const router = express.Router();

// Lấy danh sách voucher khả dụng để khách chọn
router.get("/", optionalOrderAuth, getAvailableVouchers);

// Kiểm tra mã (không đổi lượt dùng): giỏ hàng, trang thanh toán
router.post("/validate", optionalOrderAuth, validateVoucher);

// Áp mã vào đơn đã tạo và trừ lượt dùng
router.post("/redeem", optionalOrderAuth, redeemVoucher);

// Trả lượt dùng khi hủy đơn hoặc gỡ mã
router.post("/release", optionalOrderAuth, releaseVoucher);

module.exports = router;