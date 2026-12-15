USE sap_tet;
START TRANSACTION;

INSERT INTO ShippingFees
  (province, zone_code, zone_name, fee, free_ship_threshold, est_days_min, est_days_max)
VALUES
  ('Cà Mau',     'SOUTH', 'Miền Nam', 35000, 500000, 2, 3),
  ('An Giang',   'SOUTH', 'Miền Nam', 35000, 500000, 2, 3),
  ('Đắk Lắk',    'CENTRAL', 'Miền Trung', 45000, 600000, 3, 4),
  ('Gia Lai',    'CENTRAL', 'Miền Trung', 45000, 600000, 3, 4),
  ('Quảng Ngãi', 'CENTRAL', 'Miền Trung', 45000, 600000, 3, 4),
  ('Quảng Trị',  'CENTRAL', 'Miền Trung', 45000, 600000, 3, 4),
  ('Hà Tĩnh',    'CENTRAL', 'Miền Trung', 45000, 600000, 3, 4),
  ('Thanh Hóa',  'CENTRAL', 'Miền Trung', 45000, 600000, 3, 4),
  ('Cao Bằng',   'NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Lạng Sơn',   'NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Lai Châu',   'NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Điện Biên',  'NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Sơn La',     'NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Tuyên Quang','NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Lào Cai',    'NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Thái Nguyên','NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Phú Thọ',    'NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Bắc Ninh',   'NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Hưng Yên',   'NORTH', 'Miền Bắc', 55000, 700000, 4, 5),
  ('Ninh Bình',  'NORTH', 'Miền Bắc', 55000, 700000, 4, 5);

SELECT COUNT(*) AS so_tinh FROM ShippingFees WHERE is_supported = 1;
-- Đúng = 34 thì COMMIT;  sai thì ROLLBACK;