-- =====================================================================
-- admin-products.sql - Chuẩn bị database cho trang Admin quản lý sản phẩm
-- Chạy 1 lần trong MySQL Workbench (chạy lại được, không lỗi, không mất dữ liệu).
--   1. Tạo bảng Categories (danh mục/nhóm) từ các danh mục đang dùng.
--   2. Thêm cột is_active cho GiftBoxes để có thể "ẩn" mẫu hộp.
-- =====================================================================
USE sap_tet;
SET NAMES utf8mb4;

-- 1. Danh mục / nhóm sản phẩm (Products.category và Combos.category lưu theo TÊN danh mục)
CREATE TABLE IF NOT EXISTS Categories (
  category_id INT AUTO_INCREMENT PRIMARY KEY,
  name        VARCHAR(50)  NOT NULL,
  description VARCHAR(255) NULL,
  is_active   BOOLEAN      NOT NULL DEFAULT TRUE,
  is_system   BOOLEAN      NOT NULL DEFAULT FALSE,
  created_at  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_categories_name UNIQUE (name)
) ENGINE=InnoDB;

-- Đưa các danh mục đang có vào bảng Categories
INSERT IGNORE INTO Categories (name)
SELECT DISTINCT category FROM Products WHERE category IS NOT NULL AND category <> ''
UNION
SELECT DISTINCT category FROM Combos WHERE category IS NOT NULL AND category <> '';

-- 'Thiệp' là danh mục hệ thống (dùng để nhận biết thiệp), không được đổi tên hay xóa
INSERT IGNORE INTO Categories (name, description, is_system)
VALUES ('Thiệp', 'Thiệp chúc đi kèm hộp quà', TRUE);

UPDATE Categories SET is_system = TRUE WHERE category_id > 0 AND name = 'Thiệp';

-- 2. GiftBoxes.is_active (chỉ thêm khi chưa có)
SET @has_col = (
  SELECT COUNT(*) FROM information_schema.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'GiftBoxes' AND COLUMN_NAME = 'is_active'
);
SET @ddl = IF(@has_col = 0,
  'ALTER TABLE GiftBoxes ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE',
  'SELECT ''GiftBoxes.is_active đã có'' AS ghi_chu');
PREPARE stmt FROM @ddl;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;