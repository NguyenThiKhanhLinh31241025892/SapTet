-- =====================================================================
-- vouchers.sql - Nâng cấp bảng Vouchers + tạo bảng VoucherUsages
-- Chạy SAU schema.sql và seed.sql. Chạy lại nhiều lần được
-- (tạo lại 2 bảng Vouchers, VoucherUsages; các bảng khác giữ nguyên).
-- Ngày hiệu lực tính theo ngày chạy file này (CURDATE) để test luôn đúng.
-- =====================================================================
USE sap_tet;
SET NAMES utf8mb4;

SET FOREIGN_KEY_CHECKS = 0;
DROP TABLE IF EXISTS VoucherUsages;
DROP TABLE IF EXISTS Vouchers;

-- ---------------------------------------------------------------------
-- Vouchers: thêm mô tả, trần giảm, đã dùng, lượt/người, đối tượng, bật/tắt
-- ---------------------------------------------------------------------
CREATE TABLE Vouchers (
  voucher_id           INT AUTO_INCREMENT PRIMARY KEY,
  code                 VARCHAR(30)   NOT NULL,
  description          VARCHAR(255)  NULL,
  discount_type        VARCHAR(10)   NOT NULL,
  discount_value       DECIMAL(12,2) NOT NULL,
  max_discount_value   DECIMAL(12,2) NULL,
  min_order_value      DECIMAL(12,2) NULL,
  start_date           DATE          NOT NULL,
  end_date             DATE          NOT NULL,
  usage_limit          INT           NULL,
  used_count           INT           NOT NULL DEFAULT 0,
  usage_limit_per_user INT           NOT NULL DEFAULT 1,
  audience             VARCHAR(20)   NOT NULL DEFAULT 'Tất cả',
  is_active            BOOLEAN       NOT NULL DEFAULT TRUE,
  CONSTRAINT uq_vouchers_code UNIQUE (code),
  CONSTRAINT chk_vouchers_type     CHECK (discount_type IN ('Phần trăm', 'Số tiền')),
  CONSTRAINT chk_vouchers_value    CHECK (discount_value > 0),
  CONSTRAINT chk_vouchers_percent  CHECK (discount_type <> 'Phần trăm' OR discount_value <= 100),
  CONSTRAINT chk_vouchers_max      CHECK (max_discount_value IS NULL OR max_discount_value > 0),
  CONSTRAINT chk_vouchers_min      CHECK (min_order_value IS NULL OR min_order_value >= 0),
  CONSTRAINT chk_vouchers_dates    CHECK (end_date >= start_date),
  CONSTRAINT chk_vouchers_limit    CHECK (usage_limit IS NULL OR usage_limit > 0),
  CONSTRAINT chk_vouchers_used     CHECK (used_count >= 0 AND (usage_limit IS NULL OR used_count <= usage_limit)),
  CONSTRAINT chk_vouchers_per_user CHECK (usage_limit_per_user > 0),
  CONSTRAINT chk_vouchers_audience CHECK (audience IN ('Tất cả', 'Khách mới', 'Khách đã mua'))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- VoucherUsages: mỗi dòng là 1 lần dùng voucher cho 1 đơn hàng
-- status: 'Đã dùng' (đang tính lượt) hoặc 'Đã hoàn' (hủy đơn, trả lượt)
-- ---------------------------------------------------------------------
CREATE TABLE VoucherUsages (
  usage_id        INT AUTO_INCREMENT PRIMARY KEY,
  voucher_id      INT           NOT NULL,
  user_id         INT           NOT NULL,
  order_id        INT           NOT NULL,
  discount_amount DECIMAL(12,2) NOT NULL,
  status          VARCHAR(10)   NOT NULL DEFAULT 'Đã dùng',
  used_at         DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  released_at     DATETIME      NULL,
  CONSTRAINT uq_vu_order UNIQUE (order_id),
  CONSTRAINT fk_vu_voucher FOREIGN KEY (voucher_id) REFERENCES Vouchers(voucher_id),
  CONSTRAINT fk_vu_user    FOREIGN KEY (user_id)    REFERENCES Users(user_id),
  CONSTRAINT fk_vu_order   FOREIGN KEY (order_id)   REFERENCES Orders(order_id) ON DELETE CASCADE,
  CONSTRAINT chk_vu_discount CHECK (discount_amount >= 0),
  CONSTRAINT chk_vu_status   CHECK (status IN ('Đã dùng', 'Đã hoàn')),
  INDEX idx_vu_voucher_user (voucher_id, user_id)
) ENGINE=InnoDB;

SET FOREIGN_KEY_CHECKS = 1;

-- ---------------------------------------------------------------------
-- Dữ liệu voucher (id 1-3 giữ nguyên để đơn DEMO số 2 và 4 vẫn khớp)
-- ---------------------------------------------------------------------
INSERT INTO Vouchers
  (voucher_id, code, description, discount_type, discount_value, max_discount_value,
   min_order_value, start_date, end_date, usage_limit, used_count,
   usage_limit_per_user, audience, is_active)
VALUES
  (1, 'TET10',      'Giảm 10% cho đơn từ 200.000đ, tối đa 150.000đ',
   'Phần trăm', 10, 150000, 200000,
   DATE_SUB(CURDATE(), INTERVAL 30 DAY), DATE_ADD(CURDATE(), INTERVAL 90 DAY), 500, 0, 1, 'Tất cả', TRUE),
  (2, 'FREESHIP',   'Giảm 30.000đ cho đơn từ 300.000đ',
   'Số tiền', 30000, NULL, 300000,
   DATE_SUB(CURDATE(), INTERVAL 30 DAY), DATE_ADD(CURDATE(), INTERVAL 90 DAY), 300, 0, 1, 'Tất cả', TRUE),
  (3, 'HOPQUA50',   'Giảm 50.000đ cho đơn từ 800.000đ (chưa đến ngày áp dụng)',
   'Số tiền', 50000, NULL, 800000,
   DATE_ADD(CURDATE(), INTERVAL 7 DAY), DATE_ADD(CURDATE(), INTERVAL 60 DAY), 100, 0, 1, 'Tất cả', TRUE),
  (4, 'HETHAN10',   '[TEST] Voucher đã hết hạn',
   'Phần trăm', 10, NULL, 100000,
   DATE_SUB(CURDATE(), INTERVAL 60 DAY), DATE_SUB(CURDATE(), INTERVAL 1 DAY), 100, 0, 1, 'Tất cả', TRUE),
  (5, 'HETLUOT',    '[TEST] Voucher đã hết lượt sử dụng',
   'Số tiền', 20000, NULL, 100000,
   DATE_SUB(CURDATE(), INTERVAL 30 DAY), DATE_ADD(CURDATE(), INTERVAL 90 DAY), 5, 5, 1, 'Tất cả', TRUE),
  (6, 'KHACHMOI50', 'Giảm 50.000đ cho khách hàng mới, đơn từ 100.000đ',
   'Số tiền', 50000, NULL, 100000,
   DATE_SUB(CURDATE(), INTERVAL 30 DAY), DATE_ADD(CURDATE(), INTERVAL 90 DAY), 200, 0, 1, 'Khách mới', TRUE);

-- [DEMO] Người dùng chưa có đơn nào, để test voucher dành cho khách mới
INSERT IGNORE INTO Users (user_id, full_name, email, password_hash, phone, address, role, created_at)
VALUES (6, '[DEMO] Hoàng Khách Mới', 'demo.moi@demo.local', 'DEMO_NOT_A_REAL_HASH',
        '0900000006', '[DEMO] 7 Hai Bà Trưng, Quận 1, TP.HCM', 'Khách hàng', '2026-11-30 09:00:00');

-- Ghi lại các lần dùng voucher của đơn DEMO có sẵn, rồi cập nhật used_count khớp
INSERT INTO VoucherUsages (voucher_id, user_id, order_id, discount_amount, status, used_at)
SELECT o.voucher_id, o.user_id, o.order_id, COALESCE(o.discount_amount, 0), 'Đã dùng', o.order_date
FROM Orders o
WHERE o.voucher_id IS NOT NULL AND o.status <> 'Đã hủy';

UPDATE Vouchers v
SET v.used_count = (
  SELECT COUNT(*) FROM VoucherUsages u
  WHERE u.voucher_id = v.voucher_id AND u.status = 'Đã dùng'
)
WHERE v.voucher_id > 0 AND v.code <> 'HETLUOT';