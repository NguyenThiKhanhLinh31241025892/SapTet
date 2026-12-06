const express = require("express");

const {
    getProducts,
    getProductFilters,
    getProductDetail
} = require("../controllers/products.controller");

const router = express.Router();

// GET /api/products?type=combo&q=mứt&sort=price_asc&taste=Ngọt
router.get("/", getProducts);

// GET /api/products/filters?type=item  (phải đứng trước /:code)
router.get("/filters", getProductFilters);

// GET /api/products/CB-001
router.get("/:code", getProductDetail);

module.exports = router;