// server/src/routes/pricing.js
// Công khai (Guest dùng được): server chỉ ĐỌC DB và trả giá, không ghi gì.
const express = require("express");
const c = require("../controllers/pricing.controller");

const customBoxRouter = express.Router();
customBoxRouter.post("/quote", c.quoteCustomBox);

const pricingRouter = express.Router();
pricingRouter.post("/quote", c.quoteCartHandler);

module.exports = { customBoxRouter, pricingRouter };
