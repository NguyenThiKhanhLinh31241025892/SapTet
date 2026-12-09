-- =====================================================================
-- seed.sql - Dữ liệu mẫu cho website Sắp Tết (chạy SAU schema.sql)
-- Gồm: 13 combo, 20 món lẻ, 3 mẫu hộp, 3 thiệp, 3 voucher.
-- Thiệp nằm trong bảng Products với category = 'Thiệp'.
-- Dữ liệu Users/Orders/Payments/Reviews là DEMO (nhãn [DEMO]),
-- chỉ dùng để Test/KPI, KHÔNG phải khách hàng hay đánh giá thật.
-- =====================================================================
USE sap_tet;
SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE Reviews; TRUNCATE TABLE Shipping; TRUNCATE TABLE Payments;
TRUNCATE TABLE Order_Item_Contents; TRUNCATE TABLE Cart_Item_Contents;
TRUNCATE TABLE Order_Items; TRUNCATE TABLE Orders; TRUNCATE TABLE Cart_Items;
TRUNCATE TABLE Carts; TRUNCATE TABLE GiftBox_Items; TRUNCATE TABLE Combo_Products;
TRUNCATE TABLE GiftBoxes; TRUNCATE TABLE Combos; TRUNCATE TABLE Products;
TRUNCATE TABLE Vouchers; TRUNCATE TABLE Users;
SET FOREIGN_KEY_CHECKS = 1;

-- Voucher khuyến mãi
INSERT INTO Vouchers (voucher_id, code, discount_type, discount_value, min_order_value, start_date, end_date, usage_limit) VALUES
  (1, 'TET10', 'Phần trăm', 10, 200000, '2026-12-01', '2027-02-28', 500),
  (2, 'FREESHIP', 'Số tiền', 30000, 300000, '2026-12-01', '2027-02-28', 300),
  (3, 'HOPQUA50', 'Số tiền', 50000, 800000, '2026-12-15', '2027-02-10', 100);

-- 20 món lẻ (id 1-20) + 3 thiệp (id 21-23)
INSERT INTO Products (product_id, product_code, name, description, price, stock, category, image_url, is_active, taste, recipient, is_vegetarian, shelf_life_days) VALUES
  (1, 'SP-001', 'Mứt gừng dẻo 250g', 'Mứt gừng dẻo cay nhẹ, sên đường thủ công', 65000, 120, 'Mứt Tết', '/images/products/p01.jpg', 1, 'Ngọt', 'Gia đình', 1, 90),
  (2, 'SP-002', 'Mứt dừa non 300g', 'Mứt dừa non sợi dai, vị ngọt thanh', 70000, 110, 'Mứt Tết', '/images/products/p02.jpg', 1, 'Ngọt', 'Gia đình', 1, 90),
  (3, 'SP-003', 'Mứt bí đao 250g', 'Mứt bí đao trắng giòn nhẹ', 55000, 100, 'Mứt Tết', '/images/products/p03.jpg', 1, 'Ngọt', 'Gia đình', 1, 90),
  (4, 'SP-004', 'Mứt hạt sen 250g', 'Hạt sen sên đường, truyền thống ngày Tết', 85000, 90, 'Mứt Tết', '/images/products/p04.jpg', 1, 'Ngọt', 'Người lớn tuổi', 1, 120),
  (5, 'SP-005', 'Mứt cà rốt 250g', 'Mứt cà rốt sợi màu cam tươi', 60000, 100, 'Mứt Tết', '/images/products/p05.jpg', 1, 'Ngọt', 'Gia đình', 1, 90),
  (6, 'SP-006', 'Hạt điều rang muối 250g', 'Hạt điều Bình Phước rang muối giòn', 95000, 150, 'Hạt dinh dưỡng', '/images/products/p06.jpg', 1, 'Mặn', 'Đối tác', 1, 180),
  (7, 'SP-007', 'Hạt macca nứt vỏ 200g', 'Macca Đắk Lắk nứt vỏ, béo bùi', 150000, 80, 'Hạt dinh dưỡng', '/images/products/p07.jpg', 1, 'Béo bùi', 'Đối tác', 1, 180),
  (8, 'SP-008', 'Hạt dưa đỏ 300g', 'Hạt dưa đỏ rang thơm, món nhâm nhi ngày Tết', 60000, 140, 'Hạt dinh dưỡng', '/images/products/p08.jpg', 1, 'Mặn', 'Gia đình', 1, 180),
  (9, 'SP-009', 'Hạt hướng dương vị dừa 250g', 'Hạt hướng dương tẩm vị dừa béo', 65000, 130, 'Hạt dinh dưỡng', '/images/products/p09.jpg', 1, 'Ngọt', 'Bạn bè', 1, 150),
  (10, 'SP-010', 'Hạt óc chó 200g', 'Óc chó tách vỏ, giàu dinh dưỡng', 130000, 70, 'Hạt dinh dưỡng', '/images/products/p10.jpg', 1, 'Béo bùi', 'Người lớn tuổi', 1, 180),
  (11, 'SP-011', 'Nho khô 200g', 'Nho khô không hạt, ngọt tự nhiên', 75000, 120, 'Trái cây sấy', '/images/products/p11.jpg', 1, 'Ngọt', 'Gia đình', 1, 240),
  (12, 'SP-012', 'Chà là Medjool 250g', 'Chà là Medjool mềm, ngọt đậm', 140000, 60, 'Trái cây sấy', '/images/products/p12.jpg', 1, 'Ngọt', 'Đối tác', 1, 180),
  (13, 'SP-013', 'Bánh quy bơ lạt 200g', 'Bánh quy bơ giòn tan, ít ngọt', 80000, 100, 'Bánh kẹo', '/images/products/p13.jpg', 1, 'Béo bùi', 'Bạn bè', 0, 120),
  (14, 'SP-014', 'Kẹo dừa Bến Tre 250g', 'Kẹo dừa dẻo thơm, đặc sản Bến Tre', 55000, 160, 'Bánh kẹo', '/images/products/p14.jpg', 1, 'Ngọt', 'Gia đình', 1, 120),
  (15, 'SP-015', 'Kẹo đậu phộng 200g', 'Kẹo đậu phộng giòn, mạch nha', 45000, 150, 'Bánh kẹo', '/images/products/p15.jpg', 1, 'Ngọt', 'Bạn bè', 1, 120),
  (16, 'SP-016', 'Sô-cô-la đen 70% 100g', 'Sô-cô-la đen 70% cacao, vị đắng nhẹ', 90000, 90, 'Bánh kẹo', '/images/products/p16.jpg', 1, 'Đắng nhẹ', 'Đồng nghiệp', 1, 270),
  (17, 'SP-017', 'Trà sen 100g', 'Trà ướp hương sen tự nhiên', 160000, 70, 'Trà & mật ong', '/images/products/p17.jpg', 1, 'Thanh nhẹ', 'Người lớn tuổi', 1, 360),
  (18, 'SP-018', 'Trà ô long 100g', 'Trà ô long Lâm Đồng, hậu ngọt', 180000, 60, 'Trà & mật ong', '/images/products/p18.jpg', 1, 'Thanh nhẹ', 'Đối tác', 1, 360),
  (19, 'SP-019', 'Mật ong rừng 250ml', 'Mật ong rừng nguyên chất', 170000, 80, 'Trà & mật ong', '/images/products/p19.jpg', 1, 'Ngọt', 'Người lớn tuổi', 0, 540),
  (20, 'SP-020', 'Trà hoa cúc sấy 80g', 'Hoa cúc sấy khô, dùng pha trà', 95000, 85, 'Trà & mật ong', '/images/products/p20.jpg', 1, 'Thanh nhẹ', 'Đồng nghiệp', 1, 360),
  (21, 'TH-001', 'Thiệp chúc Xuân hoa mai', 'Thiệp giấy mỹ thuật in hoa mai vàng, kèm phong bì', 15000, 200, 'Thiệp', '/images/products/p21.jpg', 1, NULL, NULL, NULL, NULL),
  (22, 'TH-002', 'Thiệp thư pháp giấy dó', 'Thiệp giấy dó in chữ thư pháp Phúc - Lộc - Thọ', 20000, 150, 'Thiệp', '/images/products/p22.jpg', 1, NULL, NULL, NULL, NULL),
  (23, 'TH-003', 'Thiệp lì xì Tết', 'Thiệp gập kiểu bao lì xì, có chỗ viết lời chúc', 12000, 250, 'Thiệp', '/images/products/p23.jpg', 1, NULL, NULL, NULL, NULL);

-- 13 combo; giá = tổng giá món lẻ trừ discount_percent, làm tròn nghìn
INSERT INTO Combos (combo_id, combo_code, name, description, price, discount_percent, image_url, is_active, stock, category, taste, recipient, is_vegetarian, shelf_life_days) VALUES
  (1, 'CB-001', 'Combo Khởi Xuân', 'Mứt gừng, mứt dừa và kẹo dừa cho khay bánh mứt đầu năm', 180000, 5, '/images/combos/c01.jpg', 1, 60, 'Truyền thống', 'Ngọt', 'Gia đình', 1, 90),
  (2, 'CB-002', 'Combo An Khang', 'Hạt điều, óc chó và nho khô giàu dinh dưỡng', 276000, 8, '/images/combos/c02.jpg', 1, 55, 'Dinh dưỡng', 'Béo bùi', 'Gia đình', 1, 180),
  (3, 'CB-003', 'Combo Thịnh Vượng', 'Macca, chà là và sô-cô-la đen, quà tặng đối tác', 342000, 10, '/images/combos/c03.jpg', 1, 40, 'Quà biếu', 'Béo bùi', 'Đối tác', 1, 180),
  (4, 'CB-004', 'Combo Trà Xuân', 'Trà sen, trà ô long và bánh quy bơ', 386000, 8, '/images/combos/c04.jpg', 1, 45, 'Trà & mật ong', 'Thanh nhẹ', 'Bạn bè', 0, 120),
  (5, 'CB-005', 'Combo Mứt Truyền Thống', 'Đủ 5 loại mứt Tết cổ truyền', 295000, 12, '/images/combos/c05.jpg', 1, 50, 'Truyền thống', 'Ngọt', 'Gia đình', 1, 90),
  (6, 'CB-006', 'Combo Hạt Dinh Dưỡng', 'Điều, macca, hạt dưa và óc chó', 392000, 10, '/images/combos/c06.jpg', 1, 45, 'Dinh dưỡng', 'Béo bùi', 'Gia đình', 1, 180),
  (7, 'CB-007', 'Combo Ngọt Ngào', 'Kẹo dừa, kẹo đậu phộng, sô-cô-la và hạt hướng dương', 242000, 5, '/images/combos/c07.jpg', 1, 70, 'Ngọt ngào', 'Ngọt', 'Bạn bè', 1, 120),
  (8, 'CB-008', 'Combo Biếu Ông Bà', 'Mứt hạt sen, trà sen và mật ong rừng', 374000, 10, '/images/combos/c08.jpg', 1, 35, 'Quà biếu', 'Ngọt', 'Người lớn tuổi', 0, 120),
  (9, 'CB-009', 'Combo Đồng Nghiệp Vui Xuân', 'Bánh quy, kẹo, sô-cô-la và trà hoa cúc', 285000, 8, '/images/combos/c09.jpg', 1, 65, 'Quà biếu', 'Béo bùi', 'Đồng nghiệp', 0, 120),
  (10, 'CB-010', 'Combo Chay Thanh Tịnh', 'Mứt, trà sen và trà hoa cúc thuần chay', 392000, 10, '/images/combos/c10.jpg', 1, 40, 'Chay', 'Ngọt', 'Gia đình', 1, 90),
  (11, 'CB-011', 'Combo Quà Đối Tác', 'Macca, chà là, trà ô long và sô-cô-la', 493000, 12, '/images/combos/c11.jpg', 1, 30, 'Quà biếu', 'Béo bùi', 'Đối tác', 1, 180),
  (12, 'CB-012', 'Combo Sum Vầy', 'Mứt bí, hạt dưa, hướng dương và kẹo cho cả nhà', 258000, 8, '/images/combos/c12.jpg', 1, 80, 'Truyền thống', 'Ngọt', 'Gia đình', 1, 90),
  (13, 'CB-013', 'Combo Mật Ong & Trà', 'Mật ong rừng, trà sen và trà hoa cúc', 382000, 10, '/images/combos/c13.jpg', 1, 35, 'Trà & mật ong', 'Thanh nhẹ', 'Người lớn tuổi', 0, 360);

-- Thành phần của từng combo
INSERT INTO Combo_Products (combo_id, product_id, quantity) VALUES
  (1, 1, 1),
  (1, 2, 1),
  (1, 14, 1),
  (2, 6, 1),
  (2, 10, 1),
  (2, 11, 1),
  (3, 7, 1),
  (3, 12, 1),
  (3, 16, 1),
  (4, 17, 1),
  (4, 18, 1),
  (4, 13, 1),
  (5, 1, 1),
  (5, 2, 1),
  (5, 3, 1),
  (5, 4, 1),
  (5, 5, 1),
  (6, 6, 1),
  (6, 7, 1),
  (6, 8, 1),
  (6, 10, 1),
  (7, 14, 1),
  (7, 15, 1),
  (7, 16, 1),
  (7, 9, 1),
  (8, 4, 1),
  (8, 17, 1),
  (8, 19, 1),
  (9, 13, 1),
  (9, 15, 1),
  (9, 16, 1),
  (9, 20, 1),
  (10, 1, 1),
  (10, 3, 1),
  (10, 5, 1),
  (10, 17, 1),
  (10, 20, 1),
  (11, 7, 1),
  (11, 12, 1),
  (11, 18, 1),
  (11, 16, 1),
  (12, 3, 1),
  (12, 8, 1),
  (12, 9, 1),
  (12, 14, 1),
  (12, 15, 1),
  (13, 19, 1),
  (13, 17, 1),
  (13, 20, 1);

-- 3 mẫu hộp quà; giá = tổng thành phần + 15% công đóng gói, làm tròn 10 nghìn
INSERT INTO GiftBoxes (giftbox_id, box_code, name, description, price, size, theme, image_url, stock) VALUES
  (1, 'GB-001', 'Hộp Xuân An Khang', 'Hộp nhỏ gọn, hợp biếu bạn bè và đồng nghiệp', 400000, 'Nhỏ', 'Truyền thống', '/images/giftboxes/g01.jpg', 50),
  (2, 'GB-002', 'Hộp Phú Quý', 'Hộp vừa, chọn lọc món cao cấp để biếu đối tác', 1040000, 'Vừa', 'Sang trọng', '/images/giftboxes/g02.jpg', 35),
  (3, 'GB-003', 'Hộp Đoàn Viên', 'Hộp lớn đủ đầy cho cả gia đình sum họp', 1230000, 'Lớn', 'Gia đình', '/images/giftboxes/g03.jpg', 25);

-- Thành phần của từng hộp quà
INSERT INTO GiftBox_Items (giftbox_item_id, giftbox_id, product_id, combo_id, quantity) VALUES
  (1, 1, NULL, 1, 1),
  (2, 1, 17, NULL, 1),
  (3, 2, NULL, 3, 1),
  (4, 2, NULL, 4, 1),
  (5, 2, 19, NULL, 1),
  (6, 3, NULL, 5, 1),
  (7, 3, NULL, 6, 1),
  (8, 3, NULL, 7, 1),
  (9, 3, 12, NULL, 1);

-- ===================== DEMO (chỉ để test) =====================

-- [DEMO] người dùng thử nghiệm
INSERT INTO Users (user_id, full_name, email, password_hash, phone, address, role, created_at) VALUES
  (1, '[DEMO] Nguyễn Văn An', 'demo.an@demo.local', 'DEMO_NOT_A_REAL_HASH', '0900000001', '[DEMO] 12 Nguyễn Huệ, Quận 1, TP.HCM', 'Khách hàng', '2026-11-20 09:00:00'),
  (2, '[DEMO] Trần Thị Bình', 'demo.binh@demo.local', 'DEMO_NOT_A_REAL_HASH', '0900000002', '[DEMO] 45 Lê Lợi, Quận 3, TP.HCM', 'Khách hàng', '2026-11-21 10:30:00'),
  (3, '[DEMO] Lê Hoàng Cường', 'demo.cuong@demo.local', 'DEMO_NOT_A_REAL_HASH', '0900000003', '[DEMO] 8 Trần Hưng Đạo, Quận 5, TP.HCM', 'Khách hàng', '2026-11-22 14:15:00'),
  (4, '[DEMO] Phạm Mai Dung', 'demo.dung@demo.local', 'DEMO_NOT_A_REAL_HASH', '0900000004', '[DEMO] 99 Võ Văn Tần, Quận 3, TP.HCM', 'Khách hàng', '2026-11-23 16:45:00'),
  (5, '[DEMO] Quản trị thử nghiệm', 'demo.admin@demo.local', 'DEMO_NOT_A_REAL_HASH', NULL, NULL, 'Quản trị viên', '2026-11-19 08:00:00');

-- [DEMO] đơn hàng thử nghiệm
INSERT INTO Orders (order_id, user_id, voucher_id, total_amount, discount_amount, status, order_date, note) VALUES
  (1, 1, NULL, 390000, 0, 'Hoàn tất', '2026-11-24 09:10:00', '[DEMO] Đơn thử nghiệm - giao giờ hành chính'),
  (2, 2, 1, 954000, 106000, 'Đang giao', '2026-11-24 11:20:00', '[DEMO] Đơn thử nghiệm dùng voucher TET10'),
  (3, 3, NULL, 460000, 0, 'Chờ xác nhận', '2026-11-25 15:05:00', '[DEMO] Đơn thử nghiệm - chưa thanh toán'),
  (4, 4, 2, 1224000, 30000, 'Hoàn tất', '2026-11-25 19:40:00', '[DEMO] Đơn thử nghiệm dùng voucher FREESHIP'),
  (5, 1, NULL, 374000, 0, 'Đã hủy', '2026-11-26 08:30:00', '[DEMO] Đơn thử nghiệm - khách hủy'),
  (6, 2, NULL, 345000, 0, 'Hoàn tất', '2026-11-27 13:25:00', '[DEMO] Đơn thử nghiệm - mua lẻ');

-- [DEMO] chi tiết đơn
INSERT INTO Order_Items (order_item_id, order_id, product_id, combo_id, giftbox_id, quantity, unit_price) VALUES
  (1, 1, NULL, 1, NULL, 2, 180000),
  (2, 1, 21, NULL, NULL, 2, 15000),
  (3, 2, NULL, NULL, 2, 1, 1040000),
  (4, 2, 22, NULL, NULL, 1, 20000),
  (5, 3, NULL, 5, NULL, 1, 295000),
  (6, 3, 14, NULL, NULL, 3, 55000),
  (7, 4, NULL, NULL, 3, 1, 1230000),
  (8, 4, 23, NULL, NULL, 2, 12000),
  (9, 5, NULL, 8, NULL, 1, 374000),
  (10, 6, 17, NULL, NULL, 1, 160000),
  (11, 6, 19, NULL, NULL, 1, 170000),
  (12, 6, 21, NULL, NULL, 1, 15000);

-- [DEMO] thanh toán thử nghiệm
INSERT INTO Payments (payment_id, order_id, method, amount, status, transaction_code, paid_at) VALUES
  (1, 1, 'Chuyển khoản', 390000, 'Thành công', 'DEMO-TXN-0001', '2026-11-24 09:10:00'),
  (2, 2, 'Ví điện tử', 954000, 'Thành công', 'DEMO-TXN-0002', '2026-11-24 11:20:00'),
  (3, 3, 'Tiền mặt khi nhận hàng', 460000, 'Chờ thanh toán', NULL, NULL),
  (4, 4, 'Chuyển khoản', 1224000, 'Thành công', 'DEMO-TXN-0004', '2026-11-25 19:40:00'),
  (5, 5, 'Ví điện tử', 374000, 'Thất bại', NULL, NULL),
  (6, 6, 'Chuyển khoản', 345000, 'Thành công', 'DEMO-TXN-0006', '2026-11-27 13:25:00');

-- [DEMO] đánh giá thử nghiệm - không phải đánh giá thật
INSERT INTO Reviews (review_id, user_id, product_id, combo_id, giftbox_id, rating, comment, created_at) VALUES
  (1, 1, NULL, 1, NULL, 5, '[DEMO] Bài test hiển thị đánh giá 5 sao. Đây không phải đánh giá của khách thật.', '2026-11-26 10:00:00'),
  (2, 2, NULL, NULL, 2, 4, '[DEMO] Bài test hiển thị đánh giá 4 sao. Đây không phải đánh giá của khách thật.', '2026-11-27 09:30:00'),
  (3, 4, NULL, NULL, 3, 5, '[DEMO] Bài test hiển thị đánh giá 5 sao. Đây không phải đánh giá của khách thật.', '2026-11-27 20:00:00'),
  (4, 2, 17, NULL, NULL, 3, '[DEMO] Bài test hiển thị đánh giá 3 sao. Đây không phải đánh giá của khách thật.', '2026-11-28 08:15:00'),
  (5, 1, NULL, 5, NULL, 4, '[DEMO] Bài test hiển thị đánh giá 4 sao. Đây không phải đánh giá của khách thật.', '2026-11-28 18:45:00'),
  (6, 4, 21, NULL, NULL, 5, '[DEMO] Bài test hiển thị đánh giá 5 sao. Đây không phải đánh giá của khách thật.', '2026-11-29 07:50:00');

-- Sức chứa vỏ hộp (số ô) theo bảng GiftBoxes trong Master Plan: nhỏ 6 / vừa 9 / lớn 12
UPDATE GiftBoxes SET capacity_slots = CASE box_code
  WHEN 'GB-001' THEN 6 WHEN 'GB-002' THEN 9 WHEN 'GB-003' THEN 12 ELSE 6 END;
-- ===================== SHOWCASE 2D/3D =====================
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
