-- =====================================================================
-- verify.sql - Kiểm tra dữ liệu sau khi chạy schema.sql + seed.sql
-- Chạy từng câu (hoặc cả file) trong MySQL Workbench rồi chụp màn hình kết quả.
-- =====================================================================
USE sap_tet;

-- 1. Đếm số lượng (kỳ vọng: combo 12-15, món lẻ 20, hộp 3, thiệp 3)
SELECT 'Combo'  AS loai, COUNT(*) AS so_luong FROM Combos
UNION ALL SELECT 'Món lẻ', COUNT(*) FROM Products WHERE category <> 'Thiệp'
UNION ALL SELECT 'Mẫu hộp', COUNT(*) FROM GiftBoxes
UNION ALL SELECT 'Thiệp',  COUNT(*) FROM Products WHERE category = 'Thiệp';

-- 2. Số dòng của từng bảng
SELECT 'Users' AS bang, COUNT(*) AS so_dong FROM Users
UNION ALL SELECT 'Products', COUNT(*) FROM Products
UNION ALL SELECT 'Combos', COUNT(*) FROM Combos
UNION ALL SELECT 'Combo_Products', COUNT(*) FROM Combo_Products
UNION ALL SELECT 'GiftBoxes', COUNT(*) FROM GiftBoxes
UNION ALL SELECT 'GiftBox_Items', COUNT(*) FROM GiftBox_Items
UNION ALL SELECT 'Vouchers', COUNT(*) FROM Vouchers
UNION ALL SELECT 'Orders', COUNT(*) FROM Orders
UNION ALL SELECT 'Order_Items', COUNT(*) FROM Order_Items
UNION ALL SELECT 'Payments', COUNT(*) FROM Payments
UNION ALL SELECT 'Reviews', COUNT(*) FROM Reviews;

-- 3. Mọi món lẻ/combo/hộp đều có giá > 0 và tồn kho > 0 (kỳ vọng: 0 dòng lỗi)
SELECT 'Products' AS bang, COUNT(*) AS dong_loi FROM Products WHERE price <= 0 OR stock <= 0
UNION ALL SELECT 'Combos', COUNT(*) FROM Combos WHERE price <= 0 OR stock <= 0
UNION ALL SELECT 'GiftBoxes', COUNT(*) FROM GiftBoxes WHERE price <= 0 OR stock <= 0;

-- 4. 5 thuộc tính bộ lọc không được thiếu (kỳ vọng: 0 dòng lỗi)
SELECT 'Products' AS bang, COUNT(*) AS dong_thieu_thuoc_tinh FROM Products
WHERE category <> 'Thiệp'
  AND (category IS NULL OR taste IS NULL OR recipient IS NULL
       OR is_vegetarian IS NULL OR shelf_life_days IS NULL)
UNION ALL
SELECT 'Combos', COUNT(*) FROM Combos
WHERE category IS NULL OR taste IS NULL OR recipient IS NULL
   OR is_vegetarian IS NULL OR shelf_life_days IS NULL;

-- 5. Xem thử dữ liệu có thể dùng cho bộ lọc
SELECT category, COUNT(*) AS so_mon FROM Products WHERE category <> 'Thiệp' GROUP BY category;
SELECT name, price, stock, category, taste, recipient, is_vegetarian, shelf_life_days
FROM Combos ORDER BY combo_id;

-- 6. Mỗi combo gồm những món nào (kiểm tra quan hệ Combos - Combo_Products - Products)
SELECT c.name AS combo, GROUP_CONCAT(p.name ORDER BY p.product_id SEPARATOR ', ') AS thanh_phan
FROM Combos c
JOIN Combo_Products cp ON cp.combo_id = c.combo_id
JOIN Products p ON p.product_id = cp.product_id
GROUP BY c.combo_id, c.name;

-- 7. Dữ liệu DEMO phải có nhãn [DEMO] (kỳ vọng: 0 dòng thiếu nhãn)
SELECT 'Users' AS bang, COUNT(*) AS thieu_nhan FROM Users WHERE full_name NOT LIKE '[DEMO]%'
UNION ALL SELECT 'Orders', COUNT(*) FROM Orders WHERE note NOT LIKE '[DEMO]%'
UNION ALL SELECT 'Reviews', COUNT(*) FROM Reviews WHERE comment NOT LIKE '[DEMO]%'
UNION ALL SELECT 'Payments', COUNT(*) FROM Payments
  WHERE transaction_code IS NOT NULL AND transaction_code NOT LIKE 'DEMO-%';

-- 8. Tổng tiền đơn hàng khớp chi tiết (kỳ vọng: 0 dòng lệch)
SELECT o.order_id, o.total_amount,
       SUM(oi.quantity * oi.unit_price) - COALESCE(o.discount_amount, 0) AS tinh_lai
FROM Orders o JOIN Order_Items oi ON oi.order_id = o.order_id
GROUP BY o.order_id, o.total_amount, o.discount_amount
HAVING o.total_amount <> tinh_lai;

-- 9. Liệt kê các khóa ngoại (để chụp "quan hệ" nếu cần)
SELECT table_name, constraint_name, referenced_table_name
FROM information_schema.referential_constraints
WHERE constraint_schema = 'sap_tet'
ORDER BY table_name, constraint_name;

-- 10. Mã sản phẩm / combo / hộp quà: không trống, không trùng (kỳ vọng: 0 dòng lỗi)
SELECT 'Products' AS bang, COUNT(*) AS dong_loi FROM Products
WHERE product_code IS NULL OR product_code = ''
   OR product_code IN (SELECT product_code FROM Products GROUP BY product_code HAVING COUNT(*) > 1)
UNION ALL
SELECT 'Combos', COUNT(*) FROM Combos
WHERE combo_code IS NULL OR combo_code = ''
   OR combo_code IN (SELECT combo_code FROM Combos GROUP BY combo_code HAVING COUNT(*) > 1)
UNION ALL
SELECT 'GiftBoxes', COUNT(*) FROM GiftBoxes
WHERE box_code IS NULL OR box_code = ''
   OR box_code IN (SELECT box_code FROM GiftBoxes GROUP BY box_code HAVING COUNT(*) > 1);

-- 11. Xem thử các mã
SELECT product_code, name FROM Products ORDER BY product_id;
SELECT combo_code, name FROM Combos ORDER BY combo_id;
SELECT box_code, name FROM GiftBoxes ORDER BY giftbox_id;