-- CHỈ CHẠY 1 LẦN. Đã chạy trên TiDB chung ngày 14/12/2026.
-- Chạy lại sẽ đẩy toàn bộ SP-% thành OLD-% và ngừng bán.
-- Đã có sao lưu: Products/GiftBoxes/Combo_Products_backup_1214.
SET NAMES utf8mb4;
USE sap_tet;

-- ===== PHẦN 0: Sao lưu thêm Combo_Products (Products, GiftBoxes đã sao lưu) =====
DROP TABLE IF EXISTS Combo_Products_backup_1214;
CREATE TABLE Combo_Products_backup_1214 LIKE Combo_Products;
INSERT INTO Combo_Products_backup_1214 SELECT * FROM Combo_Products;

-- ===== PHẦN 1: Bảng tạm (chạy ngoài transaction vì CREATE TABLE tự commit) =====
DROP TABLE IF EXISTS tmp_products_v2;
DROP TABLE IF EXISTS tmp_map;
DROP TABLE IF EXISTS tmp_combo_fix;

CREATE TABLE tmp_products_v2 (
  code VARCHAR(30), name VARCHAR(100), description VARCHAR(255), price DECIMAL(12,2), stock INT,
  category VARCHAR(50), taste VARCHAR(30), recipient VARCHAR(30), is_vegetarian TINYINT(1),
  shelf_life_days INT, length_cm DECIMAL(5,1), width_cm DECIMAL(5,1), height_cm DECIMAL(5,1)
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO tmp_products_v2 VALUES
('SP-001','Mứt gừng dẻo','Gừng tươi sên đường, dẻo nhẹ, cay ấm đặc trưng ngày Tết',79000,120,'Mứt','Ngọt cay','Gia đình',1,180,14,10,5),
('SP-002','Mứt dừa non','Dừa non sên đường, sợi dày, thơm mùi dừa',75000,150,'Mứt','Ngọt','Gia đình',1,150,20,13,4),
('SP-003','Mứt bí xanh','Bí đao cắt miếng sên đường, giòn nhẹ, ít ngọt',70000,100,'Mứt','Ngọt thanh','Người lớn tuổi',1,150,15,10,5),
('SP-004','Mứt quất sấy','Quất chín sấy dẻo, vị chua ngọt hài hòa',85000,80,'Mứt','Chua ngọt','Bạn bè',1,180,8,8,9),
('SP-005','Hạt điều rang muối','Hạt điều nguyên vỏ lụa rang muối, giòn béo',165000,200,'Hạt','Béo mặn','Gia đình',1,180,10,10,13),
('SP-006','Hạt macca Úc','Macca tách vỏ, rang nhẹ, béo bùi',229000,90,'Hạt','Béo bùi','Đối tác',1,240,10,10,12),
('SP-007','Hạnh nhân rang','Hạnh nhân nguyên hạt rang không muối, tốt cho sức khỏe',160000,110,'Hạt','Bùi nhẹ','Bạn bè',1,270,21,14,5),
('SP-008','Hạt dẻ cười','Hạt dẻ cười rang muối nhẹ, tách vỏ sẵn một nửa',199000,70,'Hạt','Béo mặn','Đối tác',1,270,12,12,7),
('SP-009','Hạt dưa đỏ','Hạt dưa rang nhuộm đỏ truyền thống, giòn thơm',60000,180,'Hạt','Mặn nhẹ','Gia đình',1,120,20,13,4),
('SP-010','Nho khô','Nho khô không hạt, mềm dẻo, ngọt tự nhiên',89000,130,'Trái cây sấy','Ngọt','Gia đình',1,270,19,12,4),
('SP-011','Xoài sấy dẻo','Xoài cát chín sấy dẻo, giữ vị chua ngọt tự nhiên',85000,140,'Trái cây sấy','Chua ngọt','Bạn bè',1,180,19,12,3.5),
('SP-012','Chà là Medjool','Chà là quả lớn, thịt dày mềm, ngọt đậm như caramel',195000,60,'Trái cây sấy','Ngọt đậm','Đối tác',1,270,18,12,5),
('SP-013','Bánh quy bơ','Bánh quy bơ giòn tan, thơm mùi bơ sữa',110000,160,'Bánh','Ngọt béo','Gia đình',0,120,16,16,6),
('SP-014','Bánh pía mini','Bánh pía nhân đậu xanh sầu riêng, vỏ nhiều lớp',110000,100,'Bánh','Ngọt béo','Người lớn tuổi',0,30,20,11,6),
('SP-015','Cookie yến mạch','Cookie yến mạch nho khô, ít đường',92000,120,'Bánh','Ngọt nhẹ','Bạn bè',0,90,16,12,5),
('SP-016','Kẹo dẻo trái cây','Kẹo dẻo vị xoài, dâu, cam, bọc đường mịn',65000,200,'Kẹo','Ngọt chua','Gia đình',0,270,18,12,4),
('SP-017','Socola đen 70%','Socola đen 70% cacao, vị đắng nhẹ, hậu ngọt',129000,90,'Kẹo','Đắng nhẹ','Đối tác',0,365,18,9,2.5),
('SP-018','Kẹo lạc','Kẹo lạc mè giòn, đường mạch nha, hương vị tuổi thơ',55000,170,'Kẹo','Ngọt bùi','Người lớn tuổi',1,120,16,10,4),
('SP-019','Trà sen','Trà xanh ướp hương sen tươi, thơm thanh tao',289000,50,'Trà','Thanh nhẹ','Đối tác',1,540,8,8,11),
('SP-020','Trà ô long','Ô long búp non, vị chát nhẹ hậu ngọt',180000,80,'Trà','Chát nhẹ','Bạn bè',1,540,13,9,6),
('SP-021','Trà hoa cúc','Hoa cúc sấy khô nguyên bông, thanh nhiệt',85000,100,'Trà','Thanh nhẹ','Người lớn tuổi',1,365,9,9,11),
('SP-022','Cà phê rang xay','Robusta và Arabica rang vừa, đậm vị',139000,90,'Cà phê','Đắng đậm','Bạn bè',1,365,20,12,6),
('SP-023','Mật ong rừng','Mật ong rừng nguyên chất, màu hổ phách',259000,60,'Đặc sản','Ngọt','Gia đình',0,730,16,6,6),
('SP-024','Khô gà lá chanh','Gà xé sợi tẩm ướp lá chanh, cay nhẹ',125000,100,'Khô','Mặn cay','Bạn bè',0,90,13,10,6);

-- Dòng cũ (product_id) -> mã mới. Cùng món thì giữ nguyên id để combo, review, đơn hàng vẫn đúng.
CREATE TABLE tmp_map (old_id INT, new_code VARCHAR(30)) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO tmp_map VALUES
(1,'SP-001'),(2,'SP-002'),(3,'SP-003'),(6,'SP-005'),(7,'SP-006'),(8,'SP-009'),(11,'SP-010'),
(12,'SP-012'),(13,'SP-013'),(16,'SP-017'),(17,'SP-019'),(18,'SP-020'),(19,'SP-023'),(20,'SP-021');

-- Combo đang chứa món đã bỏ -> thay bằng món gần nghĩa nhất
CREATE TABLE tmp_combo_fix (combo_id INT, old_id INT, new_code VARCHAR(30)) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
INSERT INTO tmp_combo_fix VALUES
(1,14,'SP-018'),
(2,10,'SP-007'),
(5,4,'SP-004'),(5,5,'SP-011'),
(6,10,'SP-008'),
(7,9,'SP-015'),(7,14,'SP-018'),(7,15,'SP-016'),
(8,4,'SP-004'),
(9,15,'SP-018'),
(10,5,'SP-004'),
(12,9,'SP-015'),(12,14,'SP-018'),(12,15,'SP-016');

-- ===== PHẦN 2: Cập nhật dữ liệu (trong transaction, CHƯA commit) =====
START TRANSACTION;

-- 2.1 Đổi mã tạm để không đụng khóa duy nhất khi hoán đổi mã
UPDATE Products SET product_code = CONCAT('TMP-', product_id) WHERE product_code LIKE 'SP-%';

-- 2.2 Cập nhật 14 dòng cũ sang món mới
UPDATE Products p
JOIN tmp_map m ON m.old_id = p.product_id
JOIN tmp_products_v2 v ON v.code = m.new_code
SET p.product_code = v.code, p.name = v.name, p.description = v.description, p.price = v.price,
    p.stock = v.stock, p.category = v.category, p.is_active = 1,
    p.image_url = CONCAT('images/products/sp', CAST(SUBSTRING(v.code, 4) AS UNSIGNED), '-showcase.webp.png'),
    p.image_top_url = CONCAT('images/showcase/topdown/sp', CAST(SUBSTRING(v.code, 4) AS UNSIGNED), '-topdown.webp.png'),
    p.taste = v.taste, p.recipient = v.recipient, p.is_vegetarian = v.is_vegetarian,
    p.shelf_life_days = v.shelf_life_days, p.length_cm = v.length_cm, p.width_cm = v.width_cm, p.height_cm = v.height_cm;

-- 2.3 Các dòng cũ không còn trong danh sách mới: ngừng bán (giữ lại để đơn cũ không hỏng)
UPDATE Products SET product_code = CONCAT('OLD-', product_id), is_active = 0, stock = 0
WHERE product_code LIKE 'TMP-%';

-- 2.4 Thêm 10 món mới
INSERT INTO Products (product_code, name, description, price, stock, category, image_url, is_active, taste, recipient,
                      is_vegetarian, shelf_life_days, image_top_url, length_cm, width_cm, height_cm, color_hex, shape, slot_cols, slot_rows)
SELECT v.code, v.name, v.description, v.price, v.stock, v.category,
       CONCAT('images/products/sp', CAST(SUBSTRING(v.code, 4) AS UNSIGNED), '-showcase.webp.png'), 1,
       v.taste, v.recipient, v.is_vegetarian, v.shelf_life_days,
       CONCAT('images/showcase/topdown/sp', CAST(SUBSTRING(v.code, 4) AS UNSIGNED), '-topdown.webp.png'),
       v.length_cm, v.width_cm, v.height_cm, '#C9A227', 'rectangle', 1, 1
FROM tmp_products_v2 v
WHERE v.code NOT IN (SELECT product_code FROM Products);

-- 2.5 Combo: thay các món đã bỏ
UPDATE Combo_Products cp
JOIN tmp_combo_fix f ON f.combo_id = cp.combo_id AND f.old_id = cp.product_id
JOIN Products np ON np.product_code = f.new_code
SET cp.product_id = np.product_id;

-- 2.6 Ba hộp quà mới (giữ giftbox_id 1, 2, 3)
UPDATE GiftBoxes SET name='Hộp Phúc Lộc', description='Vỏ hộp màu đỏ, chất liệu giấy cứng cán màng, nắp từ tính, chứa 6 ô',
  price=120000, size='Nhỏ', theme='Truyền thống', image_url='images/showcase/boxes/filler-burgundy.webp.png',
  stock=60, capacity_slots=6, length_cm=30, width_cm=20, height_cm=8, color_hex='#B3261E', shape='rectangle',
  grid_cols=3, grid_rows=2, is_active=1 WHERE box_code='GB-001';
UPDATE GiftBoxes SET name='Hộp Kim Ngân', description='Vỏ hộp màu vàng gold, chất liệu giấy cứng ép nhũ vàng, lót nhung, chứa 9 ô',
  price=180000, size='Vừa', theme='Sang trọng', image_url='images/showcase/boxes/filler-gold.webp.png',
  stock=50, capacity_slots=9, length_cm=35, width_cm=25, height_cm=10, color_hex='#D4A017', shape='rectangle',
  grid_cols=3, grid_rows=3, is_active=1 WHERE box_code='GB-002';
UPDATE GiftBoxes SET name='Hộp Thanh Bình', description='Vỏ hộp màu xanh ngọc, chất liệu gỗ MDF sơn mờ, nắp trượt, chứa 12 ô',
  price=260000, size='Lớn', theme='Thanh lịch', image_url='images/showcase/boxes/filler-green.webp.png',
  stock=40, capacity_slots=12, length_cm=40, width_cm=30, height_cm=12, color_hex='#3E8E7E', shape='rectangle',
  grid_cols=4, grid_rows=3, is_active=1 WHERE box_code='GB-003';

-- 2.7 Ba mẫu thiệp
UPDATE Products SET name='Xuân An Khang', image_url='images/showcase/cards/card01-front.webp.png', length_cm=12, width_cm=8, height_cm=0.2 WHERE product_code='TH-001';
UPDATE Products SET name='Xuân Như Ý',   image_url='images/showcase/cards/card02-front.webp.png', length_cm=12, width_cm=8, height_cm=0.2 WHERE product_code='TH-002';
UPDATE Products SET name='Xuân Phú Quý', image_url='images/showcase/cards/card03-front.webp.png', length_cm=12, width_cm=8, height_cm=0.2 WHERE product_code='TH-003';
UPDATE Combos SET description = 'Mứt gừng, mứt dừa và kẹo lạc cho khay bánh mứt đầu năm' WHERE combo_id = 1;
UPDATE Combos SET description = 'Hạt điều, hạnh nhân và nho khô giàu dinh dưỡng' WHERE combo_id = 2;
UPDATE Combos SET description = 'Mứt gừng, mứt dừa, mứt bí xanh, mứt quất và xoài sấy dẻo' WHERE combo_id = 5;
UPDATE Combos SET description = 'Hạt điều, macca, hạt dưa đỏ và hạt dẻ cười' WHERE combo_id = 6;
UPDATE Combos SET description = 'Kẹo lạc, kẹo dẻo trái cây, sô-cô-la đen và cookie yến mạch' WHERE combo_id = 7;
UPDATE Combos SET description = 'Mứt quất sấy, trà sen và mật ong rừng' WHERE combo_id = 8;
UPDATE Combos SET description = 'Bánh quy bơ, kẹo lạc, sô-cô-la đen và trà hoa cúc' WHERE combo_id = 9;
UPDATE Combos SET description = 'Mứt bí xanh, hạt dưa đỏ, cookie yến mạch và kẹo cho cả nhà' WHERE combo_id = 12;

SELECT combo_id, combo_code, name, description FROM Combos ORDER BY combo_id;
-- ===== PHẦN 3: KIỂM TRA, rồi tự chạy COMMIT; hoặc ROLLBACK nếu sai =====
SELECT product_code, name, price, category, is_active FROM Products ORDER BY product_code;
SELECT cp.combo_id, p.product_code, p.name
FROM Combo_Products cp JOIN Products p ON p.product_id = cp.product_id
ORDER BY cp.combo_id, cp.slot_row, cp.slot_col;
SELECT 'combo_con_mon_ngung_ban' AS kiem_tra, COUNT(*) AS so_dong
FROM Combo_Products cp JOIN Products p ON p.product_id = cp.product_id WHERE p.is_active = 0
UNION ALL
SELECT 'giftbox_items_con_mon_ngung_ban', COUNT(*)
FROM GiftBox_Items g JOIN Products p ON p.product_id = g.product_id WHERE p.is_active = 0;

-- COMMIT;     -- đúng hết thì bỏ dấu -- và chạy
-- ROLLBACK;   -- sai thì chạy dòng này, dữ liệu trở về như cũ


-- Sau khi COMMIT xong, dọn bảng tạm:
-- DROP TABLE tmp_products_v2; DROP TABLE tmp_map; DROP TABLE tmp_combo_fix;