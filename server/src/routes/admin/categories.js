const express = require("express");
const router = express.Router();
const { getPool } = require("../../../db");
const { requireAuth, requireCsrf } = require("../../middleware/auth.middleware");
const { requireAdmin } = require("../../middleware/admin.middleware");

router.use(requireAuth, requireAdmin);

// Lấy danh sách danh mục
router.get("/", async (req, res, next) => {
    try {
        const pool = getPool();
        const [rows] = await pool.query(
            "SELECT category_id, name, description, is_system, is_active FROM Categories ORDER BY is_system DESC, category_id ASC"
        );
        res.json({ success: true, data: { items: rows } });
    } catch (err) {
        next(err);
    }
});

// Thêm danh mục mới
router.post("/", requireCsrf, async (req, res, next) => {
    try {
        const name = String(req.body?.name || "").trim();
        const description = req.body?.description ? String(req.body.description).trim() : null;
        if (!name) {
            return res.status(400).json({ success: false, message: "Tên danh mục không được để trống." });
        }

        const pool = getPool();
        const [result] = await pool.query(
            "INSERT INTO Categories (name, description, is_system, is_active) VALUES (?, ?, FALSE, TRUE)",
            [name, description]
        );
        res.status(201).json({
            success: true,
            data: { category_id: result.insertId, name, description, is_system: 0, is_active: 1 }
        });
    } catch (err) {
        if (err.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ success: false, message: "Tên danh mục này đã tồn tại." });
        }
        next(err);
    }
});

// Ẩn / Hiện danh mục (Chặn sửa danh mục hệ thống 'Thiệp')
router.patch("/:id", requireCsrf, async (req, res, next) => {
    try {
        const id = Number(req.params.id);
        const isActive = Boolean(req.body?.isActive);
        const pool = getPool();

        const [rows] = await pool.query("SELECT name, is_system FROM Categories WHERE category_id = ?", [id]);
        if (!rows.length) {
            return res.status(404).json({ success: false, message: "Không tìm thấy danh mục." });
        }
        if (rows[0].is_system || rows[0].name === "Thiệp") {
            return res.status(403).json({ success: false, message: "Không được ẩn hoặc sửa danh mục hệ thống." });
        }

        await pool.query("UPDATE Categories SET is_active = ? WHERE category_id = ?", [isActive, id]);
        res.json({ success: true, data: { category_id: id, is_active: isActive } });
    } catch (err) {
        next(err);
    }
});

module.exports = router;