const express = require("express");

const {
    validateVoucher,
    redeemVoucher,
    releaseVoucher
} = require("../controllers/vouchers.controller");

const router = express.Router();

// Kiểm tra mã (không đổi lượt dùng): giỏ hàng, trang thanh toán
router.post("/validate", validateVoucher);

// Áp mã vào đơn đã tạo và trừ lượt dùng
router.post("/redeem", redeemVoucher);

// Trả lượt dùng khi hủy đơn hoặc gỡ mã
router.post("/release", releaseVoucher);

module.exports = router;