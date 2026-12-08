USE sap_tet;
SET NAMES utf8mb4;

DROP TABLE IF EXISTS ShippingFees;

CREATE TABLE ShippingFees (
  shipping_fee_id     INT AUTO_INCREMENT PRIMARY KEY,
  province            VARCHAR(100) NOT NULL,
  zone_code           VARCHAR(20)  NOT NULL,
  zone_name           VARCHAR(60)  NOT NULL,
  fee                 INT          NOT NULL,
  free_ship_threshold INT          NOT NULL,
  est_days_min        TINYINT      NOT NULL,
  est_days_max        TINYINT      NOT NULL,
  is_supported        TINYINT(1)   NOT NULL DEFAULT 1,
  CONSTRAINT uq_shippingfees_province UNIQUE (province),
  CONSTRAINT chk_shippingfees_fee  CHECK (fee >= 0),
  CONSTRAINT chk_shippingfees_days CHECK (est_days_min <= est_days_max)
) ENGINE=InnoDB;

INSERT INTO ShippingFees
  (province, zone_code, zone_name, fee, free_ship_threshold, est_days_min, est_days_max)
VALUES
  ('TP. Hồ Chí Minh', 'HCM',     'Nội thành TP.HCM', 25000, 400000, 1, 2),
  ('Đồng Nai',        'SOUTH',   'Miền Nam',         35000, 500000, 2, 3),
  ('Tây Ninh',        'SOUTH',   'Miền Nam',         35000, 500000, 2, 3),
  ('Cần Thơ',         'SOUTH',   'Miền Nam',         35000, 500000, 2, 3),
  ('Vĩnh Long',       'SOUTH',   'Miền Nam',         35000, 500000, 2, 3),
  ('Đồng Tháp',       'SOUTH',   'Miền Nam',         35000, 500000, 2, 3),
  ('Lâm Đồng',        'CENTRAL', 'Miền Trung',       45000, 600000, 3, 4),
  ('Khánh Hòa',       'CENTRAL', 'Miền Trung',       45000, 600000, 3, 4),
  ('Đà Nẵng',         'CENTRAL', 'Miền Trung',       45000, 600000, 3, 4),
  ('Huế',             'CENTRAL', 'Miền Trung',       45000, 600000, 3, 4),
  ('Nghệ An',         'CENTRAL', 'Miền Trung',       45000, 600000, 3, 4),
  ('Hà Nội',          'NORTH',   'Miền Bắc',         55000, 700000, 4, 5),
  ('Hải Phòng',       'NORTH',   'Miền Bắc',         55000, 700000, 4, 5),
  ('Quảng Ninh',      'NORTH',   'Miền Bắc',         55000, 700000, 4, 5);

SELECT * FROM ShippingFees;