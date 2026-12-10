-- =====================================================================
-- showcase-migration.sql - Thêm dữ liệu Showcase 2D/3D vào database ĐÃ CÓ
-- Giữ nguyên dữ liệu hiện tại (voucher, đơn DEMO...). CHỈ CHẠY 1 LẦN:
-- chạy lại sẽ báo "Duplicate column name" vì cột đã được thêm.
-- Cần MySQL 8.0.16 trở lên (ràng buộc CHECK).
-- Nội dung: PHẦN 1 thêm cột, PHẦN 2 điền dữ liệu (giống cuối seed.sql).
-- =====================================================================
USE sap_tet;
SET NAMES utf8mb4;

-- ======================== PHẦN 1: THÊM CỘT ===========================
ALTER TABLE Products
  ADD COLUMN image_top_url     VARCHAR(255)  NULL,
  ADD COLUMN texture_front_url VARCHAR(255)  NULL,
  ADD COLUMN texture_top_url   VARCHAR(255)  NULL,
  ADD COLUMN length_cm         DECIMAL(5,1)  NULL,
  ADD COLUMN width_cm          DECIMAL(5,1)  NULL,
  ADD COLUMN height_cm         DECIMAL(5,1)  NULL,
  ADD COLUMN color_hex         CHAR(7)       NULL,
  ADD COLUMN shape             VARCHAR(20)   NULL,
  ADD COLUMN slot_cols         TINYINT UNSIGNED NULL,
  ADD COLUMN slot_rows         TINYINT UNSIGNED NULL,
  ADD CONSTRAINT chk_products_size  CHECK ((length_cm IS NULL OR length_cm > 0) AND (width_cm IS NULL OR width_cm > 0) AND (height_cm IS NULL OR height_cm > 0)),
  ADD CONSTRAINT chk_products_color CHECK (color_hex IS NULL OR color_hex REGEXP '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT chk_products_shape CHECK (shape IS NULL OR shape IN ('rectangle', 'square', 'circle', 'bag')),
  ADD CONSTRAINT chk_products_slot CHECK ((slot_cols IS NULL AND slot_rows IS NULL) OR (slot_cols >= 1 AND slot_rows >= 1));

ALTER TABLE Combos
  ADD COLUMN image_top_url     VARCHAR(255)  NULL,
  ADD COLUMN texture_front_url VARCHAR(255)  NULL,
  ADD COLUMN texture_top_url   VARCHAR(255)  NULL,
  ADD COLUMN length_cm         DECIMAL(5,1)  NULL,
  ADD COLUMN width_cm          DECIMAL(5,1)  NULL,
  ADD COLUMN height_cm         DECIMAL(5,1)  NULL,
  ADD COLUMN color_hex         CHAR(7)       NULL,
  ADD COLUMN shape             VARCHAR(20)   NULL,
  ADD COLUMN slot_cols         TINYINT UNSIGNED NULL,
  ADD COLUMN slot_rows         TINYINT UNSIGNED NULL,
  ADD CONSTRAINT chk_combos_size  CHECK ((length_cm IS NULL OR length_cm > 0) AND (width_cm IS NULL OR width_cm > 0) AND (height_cm IS NULL OR height_cm > 0)),
  ADD CONSTRAINT chk_combos_color CHECK (color_hex IS NULL OR color_hex REGEXP '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT chk_combos_shape CHECK (shape IS NULL OR shape IN ('rectangle', 'square', 'circle', 'bag')),
  ADD CONSTRAINT chk_combos_slot CHECK ((slot_cols IS NULL AND slot_rows IS NULL) OR (slot_cols >= 1 AND slot_rows >= 1));

ALTER TABLE GiftBoxes
  ADD COLUMN image_top_url     VARCHAR(255)  NULL,
  ADD COLUMN texture_front_url VARCHAR(255)  NULL,
  ADD COLUMN texture_top_url   VARCHAR(255)  NULL,
  ADD COLUMN length_cm         DECIMAL(5,1)  NULL,
  ADD COLUMN width_cm          DECIMAL(5,1)  NULL,
  ADD COLUMN height_cm         DECIMAL(5,1)  NULL,
  ADD COLUMN color_hex         CHAR(7)       NULL,
  ADD COLUMN shape             VARCHAR(20)   NULL,
  ADD COLUMN grid_cols         TINYINT UNSIGNED NULL,
  ADD COLUMN grid_rows         TINYINT UNSIGNED NULL,
  ADD CONSTRAINT chk_giftboxes_size  CHECK ((length_cm IS NULL OR length_cm > 0) AND (width_cm IS NULL OR width_cm > 0) AND (height_cm IS NULL OR height_cm > 0)),
  ADD CONSTRAINT chk_giftboxes_color CHECK (color_hex IS NULL OR color_hex REGEXP '^#[0-9A-Fa-f]{6}$'),
  ADD CONSTRAINT chk_giftboxes_shape CHECK (shape IS NULL OR shape IN ('rectangle', 'square', 'circle', 'bag')),
  ADD CONSTRAINT chk_giftboxes_grid CHECK ((grid_cols IS NULL AND grid_rows IS NULL) OR (grid_cols >= 1 AND grid_rows >= 1));

ALTER TABLE Combo_Products
  ADD COLUMN slot_col TINYINT UNSIGNED NULL,
  ADD COLUMN slot_row TINYINT UNSIGNED NULL,
  ADD CONSTRAINT chk_cp_slot CHECK ((slot_col IS NULL AND slot_row IS NULL) OR (slot_col >= 1 AND slot_row >= 1));

-- ===================== PHẦN 2: ĐIỀN DỮ LIỆU ==========================
-- Đường dẫn PNG/texture là đường dẫn dự kiến (images/showcase/...), cần có file ảnh thật khớp tên.
-- Kích thước tính bằng cm; shape: rectangle, square, circle, bag.
-- Products: 20 món lẻ + 3 thiệp
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-001.png', texture_front_url = 'images/showcase/texture/SP-001-front.png', texture_top_url = 'images/showcase/texture/SP-001-top.png', length_cm = 7, width_cm = 7, height_cm = 9, color_hex = '#D9A441', shape = 'circle', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-001';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-002.png', texture_front_url = 'images/showcase/texture/SP-002-front.png', texture_top_url = 'images/showcase/texture/SP-002-top.png', length_cm = 7, width_cm = 7, height_cm = 9, color_hex = '#F2E6C9', shape = 'circle', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-002';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-003.png', texture_front_url = 'images/showcase/texture/SP-003-front.png', texture_top_url = 'images/showcase/texture/SP-003-top.png', length_cm = 7, width_cm = 7, height_cm = 9, color_hex = '#E8E2C0', shape = 'circle', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-003';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-004.png', texture_front_url = 'images/showcase/texture/SP-004-front.png', texture_top_url = 'images/showcase/texture/SP-004-top.png', length_cm = 7, width_cm = 7, height_cm = 9, color_hex = '#E9D9A6', shape = 'circle', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-004';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-005.png', texture_front_url = 'images/showcase/texture/SP-005-front.png', texture_top_url = 'images/showcase/texture/SP-005-top.png', length_cm = 7, width_cm = 7, height_cm = 9, color_hex = '#E98B2A', shape = 'circle', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-005';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-006.png', texture_front_url = 'images/showcase/texture/SP-006-front.png', texture_top_url = 'images/showcase/texture/SP-006-top.png', length_cm = 8, width_cm = 3, height_cm = 12, color_hex = '#C98B4B', shape = 'bag', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-006';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-007.png', texture_front_url = 'images/showcase/texture/SP-007-front.png', texture_top_url = 'images/showcase/texture/SP-007-top.png', length_cm = 8, width_cm = 3, height_cm = 12, color_hex = '#B07C54', shape = 'bag', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-007';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-008.png', texture_front_url = 'images/showcase/texture/SP-008-front.png', texture_top_url = 'images/showcase/texture/SP-008-top.png', length_cm = 8, width_cm = 3, height_cm = 12, color_hex = '#A33A2B', shape = 'bag', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-008';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-009.png', texture_front_url = 'images/showcase/texture/SP-009-front.png', texture_top_url = 'images/showcase/texture/SP-009-top.png', length_cm = 8, width_cm = 3, height_cm = 12, color_hex = '#8C6A3F', shape = 'bag', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-009';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-010.png', texture_front_url = 'images/showcase/texture/SP-010-front.png', texture_top_url = 'images/showcase/texture/SP-010-top.png', length_cm = 8, width_cm = 3, height_cm = 12, color_hex = '#7A5A3A', shape = 'bag', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-010';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-011.png', texture_front_url = 'images/showcase/texture/SP-011-front.png', texture_top_url = 'images/showcase/texture/SP-011-top.png', length_cm = 8, width_cm = 3, height_cm = 11, color_hex = '#5B2A5E', shape = 'bag', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-011';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-012.png', texture_front_url = 'images/showcase/texture/SP-012-front.png', texture_top_url = 'images/showcase/texture/SP-012-top.png', length_cm = 8, width_cm = 3, height_cm = 11, color_hex = '#5C3317', shape = 'bag', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-012';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-013.png', texture_front_url = 'images/showcase/texture/SP-013-front.png', texture_top_url = 'images/showcase/texture/SP-013-top.png', length_cm = 8, width_cm = 8, height_cm = 4, color_hex = '#E6B655', shape = 'square', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-013';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-014.png', texture_front_url = 'images/showcase/texture/SP-014-front.png', texture_top_url = 'images/showcase/texture/SP-014-top.png', length_cm = 8, width_cm = 6, height_cm = 4, color_hex = '#F5EBDD', shape = 'rectangle', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-014';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-015.png', texture_front_url = 'images/showcase/texture/SP-015-front.png', texture_top_url = 'images/showcase/texture/SP-015-top.png', length_cm = 8, width_cm = 3, height_cm = 11, color_hex = '#C79A5A', shape = 'bag', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-015';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-016.png', texture_front_url = 'images/showcase/texture/SP-016-front.png', texture_top_url = 'images/showcase/texture/SP-016-top.png', length_cm = 8, width_cm = 4, height_cm = 1.5, color_hex = '#3B2417', shape = 'rectangle', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-016';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-017.png', texture_front_url = 'images/showcase/texture/SP-017-front.png', texture_top_url = 'images/showcase/texture/SP-017-top.png', length_cm = 7, width_cm = 7, height_cm = 10, color_hex = '#E8A0B4', shape = 'circle', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-017';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-018.png', texture_front_url = 'images/showcase/texture/SP-018-front.png', texture_top_url = 'images/showcase/texture/SP-018-top.png', length_cm = 7, width_cm = 7, height_cm = 10, color_hex = '#5E7F4F', shape = 'circle', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-018';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-019.png', texture_front_url = 'images/showcase/texture/SP-019-front.png', texture_top_url = 'images/showcase/texture/SP-019-top.png', length_cm = 7, width_cm = 7, height_cm = 11, color_hex = '#D79B1B', shape = 'circle', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-019';
UPDATE Products SET image_top_url = 'images/showcase/topdown/SP-020.png', texture_front_url = 'images/showcase/texture/SP-020-front.png', texture_top_url = 'images/showcase/texture/SP-020-top.png', length_cm = 7, width_cm = 7, height_cm = 9, color_hex = '#F2C94C', shape = 'square', slot_cols = 1, slot_rows = 1 WHERE product_code = 'SP-020';
UPDATE Products SET image_top_url = 'images/showcase/topdown/TH-001.png', texture_front_url = 'images/showcase/texture/TH-001-front.png', texture_top_url = 'images/showcase/texture/TH-001-top.png', length_cm = 15, width_cm = 10, height_cm = 0.3, color_hex = '#C0392B', shape = 'rectangle' WHERE product_code = 'TH-001';
UPDATE Products SET image_top_url = 'images/showcase/topdown/TH-002.png', texture_front_url = 'images/showcase/texture/TH-002-front.png', texture_top_url = 'images/showcase/texture/TH-002-top.png', length_cm = 15, width_cm = 10, height_cm = 0.3, color_hex = '#E9DCC3', shape = 'rectangle' WHERE product_code = 'TH-002';
UPDATE Products SET image_top_url = 'images/showcase/topdown/TH-003.png', texture_front_url = 'images/showcase/texture/TH-003-front.png', texture_top_url = 'images/showcase/texture/TH-003-top.png', length_cm = 15, width_cm = 10, height_cm = 0.3, color_hex = '#B3261E', shape = 'rectangle' WHERE product_code = 'TH-003';

-- Combos: kích thước ngoài và số ô chiếm trong hộp (cũng là lưới bên trong combo)
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-001.png', texture_front_url = 'images/showcase/texture/CB-001-front.png', texture_top_url = 'images/showcase/texture/CB-001-top.png', length_cm = 24, width_cm = 8, height_cm = 12, color_hex = '#B3261E', shape = 'rectangle', slot_cols = 3, slot_rows = 1 WHERE combo_code = 'CB-001';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-002.png', texture_front_url = 'images/showcase/texture/CB-002-front.png', texture_top_url = 'images/showcase/texture/CB-002-top.png', length_cm = 24, width_cm = 8, height_cm = 12, color_hex = '#8C6A3F', shape = 'rectangle', slot_cols = 3, slot_rows = 1 WHERE combo_code = 'CB-002';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-003.png', texture_front_url = 'images/showcase/texture/CB-003-front.png', texture_top_url = 'images/showcase/texture/CB-003-top.png', length_cm = 24, width_cm = 8, height_cm = 12, color_hex = '#C9A227', shape = 'rectangle', slot_cols = 3, slot_rows = 1 WHERE combo_code = 'CB-003';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-004.png', texture_front_url = 'images/showcase/texture/CB-004-front.png', texture_top_url = 'images/showcase/texture/CB-004-top.png', length_cm = 24, width_cm = 8, height_cm = 12, color_hex = '#5E7F4F', shape = 'rectangle', slot_cols = 3, slot_rows = 1 WHERE combo_code = 'CB-004';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-005.png', texture_front_url = 'images/showcase/texture/CB-005-front.png', texture_top_url = 'images/showcase/texture/CB-005-top.png', length_cm = 24, width_cm = 16, height_cm = 12, color_hex = '#B3261E', shape = 'rectangle', slot_cols = 3, slot_rows = 2 WHERE combo_code = 'CB-005';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-006.png', texture_front_url = 'images/showcase/texture/CB-006-front.png', texture_top_url = 'images/showcase/texture/CB-006-top.png', length_cm = 16, width_cm = 16, height_cm = 12, color_hex = '#8C6A3F', shape = 'square', slot_cols = 2, slot_rows = 2 WHERE combo_code = 'CB-006';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-007.png', texture_front_url = 'images/showcase/texture/CB-007-front.png', texture_top_url = 'images/showcase/texture/CB-007-top.png', length_cm = 16, width_cm = 16, height_cm = 12, color_hex = '#E58AA3', shape = 'square', slot_cols = 2, slot_rows = 2 WHERE combo_code = 'CB-007';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-008.png', texture_front_url = 'images/showcase/texture/CB-008-front.png', texture_top_url = 'images/showcase/texture/CB-008-top.png', length_cm = 24, width_cm = 8, height_cm = 12, color_hex = '#C9A227', shape = 'rectangle', slot_cols = 3, slot_rows = 1 WHERE combo_code = 'CB-008';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-009.png', texture_front_url = 'images/showcase/texture/CB-009-front.png', texture_top_url = 'images/showcase/texture/CB-009-top.png', length_cm = 16, width_cm = 16, height_cm = 12, color_hex = '#C9A227', shape = 'square', slot_cols = 2, slot_rows = 2 WHERE combo_code = 'CB-009';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-010.png', texture_front_url = 'images/showcase/texture/CB-010-front.png', texture_top_url = 'images/showcase/texture/CB-010-top.png', length_cm = 24, width_cm = 16, height_cm = 12, color_hex = '#6E8B3D', shape = 'rectangle', slot_cols = 3, slot_rows = 2 WHERE combo_code = 'CB-010';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-011.png', texture_front_url = 'images/showcase/texture/CB-011-front.png', texture_top_url = 'images/showcase/texture/CB-011-top.png', length_cm = 16, width_cm = 16, height_cm = 12, color_hex = '#C9A227', shape = 'square', slot_cols = 2, slot_rows = 2 WHERE combo_code = 'CB-011';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-012.png', texture_front_url = 'images/showcase/texture/CB-012-front.png', texture_top_url = 'images/showcase/texture/CB-012-top.png', length_cm = 24, width_cm = 16, height_cm = 12, color_hex = '#B3261E', shape = 'rectangle', slot_cols = 3, slot_rows = 2 WHERE combo_code = 'CB-012';
UPDATE Combos SET image_top_url = 'images/showcase/topdown/CB-013.png', texture_front_url = 'images/showcase/texture/CB-013-front.png', texture_top_url = 'images/showcase/texture/CB-013-top.png', length_cm = 24, width_cm = 8, height_cm = 12, color_hex = '#5E7F4F', shape = 'rectangle', slot_cols = 3, slot_rows = 1 WHERE combo_code = 'CB-013';

-- GiftBoxes: kích thước hộp và lưới ô chứa bên trong
UPDATE GiftBoxes SET image_top_url = 'images/showcase/topdown/GB-001.png', texture_front_url = 'images/showcase/texture/GB-001-front.png', texture_top_url = 'images/showcase/texture/GB-001-top.png', length_cm = 34, width_cm = 18, height_cm = 14, color_hex = '#B3261E', shape = 'rectangle', grid_cols = 4, grid_rows = 2 WHERE box_code = 'GB-001';
UPDATE GiftBoxes SET image_top_url = 'images/showcase/topdown/GB-002.png', texture_front_url = 'images/showcase/texture/GB-002-front.png', texture_top_url = 'images/showcase/texture/GB-002-top.png', length_cm = 36, width_cm = 26, height_cm = 15, color_hex = '#7A1F2B', shape = 'rectangle', grid_cols = 4, grid_rows = 3 WHERE box_code = 'GB-002';
UPDATE GiftBoxes SET image_top_url = 'images/showcase/topdown/GB-003.png', texture_front_url = 'images/showcase/texture/GB-003-front.png', texture_top_url = 'images/showcase/texture/GB-003-top.png', length_cm = 50, width_cm = 34, height_cm = 16, color_hex = '#D4A017', shape = 'rectangle', grid_cols = 6, grid_rows = 4 WHERE box_code = 'GB-003';

-- Combo_Products: ô (cột, hàng) của từng món trong lưới của combo, xếp theo thứ tự thành phần
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-001') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-001');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-001') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-002');
UPDATE Combo_Products SET slot_col = 3, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-001') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-014');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-002') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-006');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-002') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-010');
UPDATE Combo_Products SET slot_col = 3, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-002') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-011');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-003') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-007');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-003') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-012');
UPDATE Combo_Products SET slot_col = 3, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-003') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-016');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-004') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-017');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-004') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-018');
UPDATE Combo_Products SET slot_col = 3, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-004') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-013');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-005') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-001');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-005') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-002');
UPDATE Combo_Products SET slot_col = 3, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-005') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-003');
UPDATE Combo_Products SET slot_col = 1, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-005') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-004');
UPDATE Combo_Products SET slot_col = 2, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-005') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-005');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-006') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-006');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-006') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-007');
UPDATE Combo_Products SET slot_col = 1, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-006') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-008');
UPDATE Combo_Products SET slot_col = 2, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-006') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-010');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-007') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-014');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-007') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-015');
UPDATE Combo_Products SET slot_col = 1, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-007') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-016');
UPDATE Combo_Products SET slot_col = 2, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-007') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-009');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-008') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-004');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-008') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-017');
UPDATE Combo_Products SET slot_col = 3, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-008') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-019');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-009') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-013');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-009') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-015');
UPDATE Combo_Products SET slot_col = 1, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-009') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-016');
UPDATE Combo_Products SET slot_col = 2, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-009') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-020');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-010') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-001');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-010') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-003');
UPDATE Combo_Products SET slot_col = 3, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-010') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-005');
UPDATE Combo_Products SET slot_col = 1, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-010') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-017');
UPDATE Combo_Products SET slot_col = 2, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-010') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-020');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-011') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-007');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-011') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-012');
UPDATE Combo_Products SET slot_col = 1, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-011') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-018');
UPDATE Combo_Products SET slot_col = 2, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-011') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-016');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-012') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-003');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-012') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-008');
UPDATE Combo_Products SET slot_col = 3, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-012') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-009');
UPDATE Combo_Products SET slot_col = 1, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-012') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-014');
UPDATE Combo_Products SET slot_col = 2, slot_row = 2 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-012') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-015');
UPDATE Combo_Products SET slot_col = 1, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-013') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-019');
UPDATE Combo_Products SET slot_col = 2, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-013') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-017');
UPDATE Combo_Products SET slot_col = 3, slot_row = 1 WHERE combo_id = (SELECT combo_id FROM Combos WHERE combo_code = 'CB-013') AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-020');