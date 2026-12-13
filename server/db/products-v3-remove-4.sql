
-- CHỈ CHẠY 1 LẦN. Đã chạy trên TiDB chung ngày 14/12/2026.
-- Ẩn SP-021..024 (không có ảnh), thay món trong combo 8, 9, 10, 13 và hộp GB-002.

USE sap_tet;

-- ==========================================
-- BƯỚC 1: THAY MÓN TRONG COMBO 8, 9 VÀ GB-002
-- ==========================================

START TRANSACTION;

UPDATE Combo_Products
SET product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-012')
WHERE combo_id = 8
  AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-023');

UPDATE Combo_Products
SET product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-020')
WHERE combo_id = 9
  AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-021');

UPDATE GiftBox_Items
SET product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-012')
WHERE giftbox_id = (SELECT giftbox_id FROM GiftBoxes WHERE box_code = 'GB-002')
  AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-023');

UPDATE Combos
SET description = 'Mứt quất sấy, trà sen và chà là Medjool'
WHERE combo_id = 8;

UPDATE Combos
SET description = 'Bánh quy bơ, kẹo lạc, sô-cô-la đen và trà ô long'
WHERE combo_id = 9;

-- Kiểm tra combo 8, 9
SELECT cp.combo_id, p.product_code
FROM Combo_Products cp
JOIN Products p ON p.product_id = cp.product_id
WHERE cp.combo_id IN (8, 9)
ORDER BY cp.combo_id;

-- Kiểm tra hộp GB-002
SELECT g.box_code, p.product_code
FROM GiftBox_Items gi
JOIN GiftBoxes g ON g.giftbox_id = gi.giftbox_id
JOIN Products p ON p.product_id = gi.product_id
WHERE g.box_code = 'GB-002';

-- ==========================================
-- BƯỚC 2: THAY MÓN TRONG COMBO 10, 13
-- ==========================================

START TRANSACTION;

UPDATE Combo_Products
SET product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-020')
WHERE combo_id IN (10, 13)
  AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-021');

UPDATE Combo_Products
SET product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-012')
WHERE combo_id = 13
  AND product_id = (SELECT product_id FROM Products WHERE product_code = 'SP-023');

UPDATE Combos
SET description = 'Mứt, trà sen và trà ô long thuần chay'
WHERE combo_id = 10;

UPDATE Combos
SET description = 'Chà là Medjool, trà sen và trà ô long'
WHERE combo_id = 13;

SELECT cp.combo_id, p.product_code
FROM Combo_Products cp
JOIN Products p ON p.product_id = cp.product_id
WHERE cp.combo_id IN (10, 13)
ORDER BY cp.combo_id, p.product_code;

-- ==========================================
-- BƯỚC 3: ẨN 4 MÓN SP-021..SP-024
-- ==========================================

START TRANSACTION;

UPDATE Products
SET is_active = 0, stock = 0
WHERE product_code IN ('SP-021', 'SP-022', 'SP-023', 'SP-024');

SELECT COUNT(*) AS so_mon_dang_ban
FROM Products
WHERE is_active = 1 AND product_code LIKE 'SP-%';

SELECT 'combo_con_mon_an' AS kiem_tra, COUNT(*) AS so_dong
FROM Combo_Products cp
JOIN Products p ON p.product_id = cp.product_id
WHERE p.is_active = 0

UNION ALL

SELECT 'hop_con_mon_an', COUNT(*)
FROM GiftBox_Items gi
JOIN Products p ON p.product_id = gi.product_id
WHERE p.is_active = 0;
