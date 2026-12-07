const express = require("express");

const {
    getRegions,
    quoteShipping
} = require("../controllers/shipping.controller");

const router = express.Router();

// GET /api/shipping/regions
router.get("/regions", getRegions);

// POST /api/shipping/quote
router.post("/quote", quoteShipping);

module.exports = router;