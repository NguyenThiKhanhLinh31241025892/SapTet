-- =====================================================================
-- schema.sql - Website Sắp Tết (MySQL 8.0+)
-- Tạo database + 14 bảng theo ERD. Chạy lại nhiều lần được:
-- script chỉ DROP các bảng (không DROP database).
-- =====================================================================
CREATE DATABASE IF NOT EXISTS sap_tet
  CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE sap_tet;
SET NAMES utf8mb4;

-- Xóa bảng cũ theo thứ tự ngược của khóa ngoại
DROP TABLE IF EXISTS Reviews;
DROP TABLE IF EXISTS Shipping;
DROP TABLE IF EXISTS Payments;
DROP TABLE IF EXISTS Order_Item_Contents;
DROP TABLE IF EXISTS Order_Items;
DROP TABLE IF EXISTS Orders;
DROP TABLE IF EXISTS Cart_Item_Contents;
DROP TABLE IF EXISTS Cart_Items;
DROP TABLE IF EXISTS Carts;
DROP TABLE IF EXISTS GiftBox_Items;
DROP TABLE IF EXISTS Combo_Products;
DROP TABLE IF EXISTS GiftBoxes;
DROP TABLE IF EXISTS Combos;
DROP TABLE IF EXISTS Products;
DROP TABLE IF EXISTS Vouchers;
DROP TABLE IF EXISTS Sessions;
DROP TABLE IF EXISTS Password_Reset_Challenges;
DROP TABLE IF EXISTS Users;

-- ---------------------------------------------------------------------
-- 1. Users
-- ---------------------------------------------------------------------
CREATE TABLE Users (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  full_name     VARCHAR(100) NOT NULL,
  email         VARCHAR(100) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  phone         VARCHAR(15)  NULL,
  address       VARCHAR(255) NULL,
  role          VARCHAR(20)  NOT NULL DEFAULT 'Khách hàng',
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT uq_users_email UNIQUE (email),
  CONSTRAINT chk_users_role CHECK (role IN ('Khách hàng', 'Quản trị viên'))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 2. Vouchers
-- ---------------------------------------------------------------------
CREATE TABLE Vouchers (
  voucher_id      INT AUTO_INCREMENT PRIMARY KEY,
  code            VARCHAR(30)   NOT NULL,
  discount_type   VARCHAR(10)   NOT NULL,
  discount_value  DECIMAL(12,2) NOT NULL,
  min_order_value DECIMAL(12,2) NULL,
  start_date      DATE          NOT NULL,
  end_date        DATE          NOT NULL,
  usage_limit     INT           NULL,
  CONSTRAINT uq_vouchers_code UNIQUE (code),
  CONSTRAINT chk_vouchers_type  CHECK (discount_type IN ('Phần trăm', 'Số tiền')),
  CONSTRAINT chk_vouchers_value CHECK (discount_value > 0),
  CONSTRAINT chk_vouchers_dates CHECK (end_date >= start_date),
  CONSTRAINT chk_vouchers_limit CHECK (usage_limit IS NULL OR usage_limit > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 3. Products (món lẻ + thiệp; thiệp có category = 'Thiệp')
--    Showcase 2D/3D: ảnh PNG top-down, texture trước/trên, kích thước (cm), màu, hình dạng, số ô chiếm
--    5 thuộc tính bộ lọc: category, taste, recipient, is_vegetarian, shelf_life_days
-- ---------------------------------------------------------------------
CREATE TABLE Products (
  product_id      INT AUTO_INCREMENT PRIMARY KEY,
  product_code    VARCHAR(30)   NOT NULL,
  name            VARCHAR(100)  NOT NULL,
  description     VARCHAR(255)  NULL,
  price           DECIMAL(12,2) NOT NULL,
  stock           INT           NOT NULL DEFAULT 0,
  category        VARCHAR(50)   NULL,
  image_url       VARCHAR(255)  NULL,
  is_active       BOOLEAN       NOT NULL DEFAULT TRUE,
  taste           VARCHAR(30)   NULL,
  recipient       VARCHAR(30)   NULL,
  is_vegetarian   TINYINT(1)    NULL,
  shelf_life_days INT           NULL,
  -- Showcase 2D/3D
  image_top_url     VARCHAR(255)  NULL,
  texture_front_url VARCHAR(255)  NULL,
  texture_top_url   VARCHAR(255)  NULL,
  length_cm         DECIMAL(5,1)  NULL,
  width_cm          DECIMAL(5,1)  NULL,
  height_cm         DECIMAL(5,1)  NULL,
  color_hex         CHAR(7)       NULL,
  shape             VARCHAR(20)   NULL,
  slot_cols         TINYINT UNSIGNED NULL,
  slot_rows         TINYINT UNSIGNED NULL,
  CONSTRAINT uq_products_code UNIQUE (product_code),
  CONSTRAINT chk_products_size  CHECK ((length_cm IS NULL OR length_cm > 0) AND (width_cm IS NULL OR width_cm > 0) AND (height_cm IS NULL OR height_cm > 0)),
  CONSTRAINT chk_products_color CHECK (color_hex IS NULL OR color_hex REGEXP '^#[0-9A-Fa-f]{6}$'),
  CONSTRAINT chk_products_shape CHECK (shape IS NULL OR shape IN ('rectangle', 'square', 'circle', 'bag')),
  CONSTRAINT chk_products_slot  CHECK ((slot_cols IS NULL AND slot_rows IS NULL) OR (slot_cols >= 1 AND slot_rows >= 1)),
  CONSTRAINT chk_products_price CHECK (price >= 0),
  CONSTRAINT chk_products_stock CHECK (stock >= 0),
  CONSTRAINT chk_products_shelf CHECK (shelf_life_days IS NULL OR shelf_life_days > 0),
  INDEX idx_products_category (category),
  INDEX idx_products_taste (taste),
  INDEX idx_products_recipient (recipient)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 4. Combos (thêm stock và 5 thuộc tính bộ lọc giống Products)
-- ---------------------------------------------------------------------
CREATE TABLE Combos (
  combo_id         INT AUTO_INCREMENT PRIMARY KEY,
  combo_code       VARCHAR(30)   NOT NULL,
  name             VARCHAR(100)  NOT NULL,
  description      VARCHAR(255)  NULL,
  price            DECIMAL(12,2) NOT NULL,
  discount_percent DECIMAL(5,2)  NULL,
  image_url        VARCHAR(255)  NULL,
  is_active        BOOLEAN       NOT NULL DEFAULT TRUE,
  stock            INT           NOT NULL DEFAULT 0,
  category         VARCHAR(50)   NULL,
  taste            VARCHAR(30)   NULL,
  recipient        VARCHAR(30)   NULL,
  is_vegetarian    TINYINT(1)    NULL,
  shelf_life_days  INT           NULL,
  -- Showcase 2D/3D
  image_top_url     VARCHAR(255)  NULL,
  texture_front_url VARCHAR(255)  NULL,
  texture_top_url   VARCHAR(255)  NULL,
  length_cm         DECIMAL(5,1)  NULL,
  width_cm          DECIMAL(5,1)  NULL,
  height_cm         DECIMAL(5,1)  NULL,
  color_hex         CHAR(7)       NULL,
  shape             VARCHAR(20)   NULL,
  slot_cols         TINYINT UNSIGNED NULL,
  slot_rows         TINYINT UNSIGNED NULL,
  CONSTRAINT uq_combos_code      UNIQUE (combo_code),
  CONSTRAINT chk_combos_size  CHECK ((length_cm IS NULL OR length_cm > 0) AND (width_cm IS NULL OR width_cm > 0) AND (height_cm IS NULL OR height_cm > 0)),
  CONSTRAINT chk_combos_color CHECK (color_hex IS NULL OR color_hex REGEXP '^#[0-9A-Fa-f]{6}$'),
  CONSTRAINT chk_combos_shape CHECK (shape IS NULL OR shape IN ('rectangle', 'square', 'circle', 'bag')),
  CONSTRAINT chk_combos_slot  CHECK ((slot_cols IS NULL AND slot_rows IS NULL) OR (slot_cols >= 1 AND slot_rows >= 1)),
  CONSTRAINT chk_combos_price    CHECK (price >= 0),
  CONSTRAINT chk_combos_stock    CHECK (stock >= 0),
  CONSTRAINT chk_combos_discount CHECK (discount_percent IS NULL OR discount_percent BETWEEN 0 AND 100),
  CONSTRAINT chk_combos_shelf    CHECK (shelf_life_days IS NULL OR shelf_life_days > 0),
  INDEX idx_combos_category (category),
  INDEX idx_combos_taste (taste),
  INDEX idx_combos_recipient (recipient)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 5. GiftBoxes (mẫu hộp quà)
-- ---------------------------------------------------------------------
CREATE TABLE GiftBoxes (
  giftbox_id  INT AUTO_INCREMENT PRIMARY KEY,
  box_code    VARCHAR(30)   NOT NULL,
  name        VARCHAR(100)  NOT NULL,
  description VARCHAR(255)  NULL,
  price       DECIMAL(12,2) NOT NULL,
  size        VARCHAR(20)   NULL,
  theme       VARCHAR(50)   NULL,
  image_url   VARCHAR(255)  NULL,
  stock       INT           NOT NULL DEFAULT 0,
  capacity_slots INT        NOT NULL DEFAULT 6,   -- sức chứa tối đa (số ô = tổng số món lẻ)
  CONSTRAINT chk_giftboxes_capacity CHECK (capacity_slots > 0),
  -- Showcase 2D/3D
  image_top_url     VARCHAR(255)  NULL,
  texture_front_url VARCHAR(255)  NULL,
  texture_top_url   VARCHAR(255)  NULL,
  length_cm         DECIMAL(5,1)  NULL,
  width_cm          DECIMAL(5,1)  NULL,
  height_cm         DECIMAL(5,1)  NULL,
  color_hex         CHAR(7)       NULL,
  shape             VARCHAR(20)   NULL,
  grid_cols         TINYINT UNSIGNED NULL,
  grid_rows         TINYINT UNSIGNED NULL,
  CONSTRAINT uq_giftboxes_code UNIQUE (box_code),
  CONSTRAINT chk_giftboxes_size  CHECK ((length_cm IS NULL OR length_cm > 0) AND (width_cm IS NULL OR width_cm > 0) AND (height_cm IS NULL OR height_cm > 0)),
  CONSTRAINT chk_giftboxes_color CHECK (color_hex IS NULL OR color_hex REGEXP '^#[0-9A-Fa-f]{6}$'),
  CONSTRAINT chk_giftboxes_shape CHECK (shape IS NULL OR shape IN ('rectangle', 'square', 'circle', 'bag')),
  CONSTRAINT chk_giftboxes_grid  CHECK ((grid_cols IS NULL AND grid_rows IS NULL) OR (grid_cols >= 1 AND grid_rows >= 1)),
  CONSTRAINT chk_giftboxes_price CHECK (price >= 0),
  CONSTRAINT chk_giftboxes_stock CHECK (stock >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 6. Combo_Products (N-N giữa Combos và Products)
-- ---------------------------------------------------------------------
CREATE TABLE Combo_Products (
  combo_id   INT NOT NULL,
  product_id INT NOT NULL,
  quantity   INT NOT NULL DEFAULT 1,
  slot_col   TINYINT UNSIGNED NULL,
  slot_row   TINYINT UNSIGNED NULL,
  PRIMARY KEY (combo_id, product_id),
  CONSTRAINT fk_cp_combo   FOREIGN KEY (combo_id)   REFERENCES Combos(combo_id)     ON DELETE CASCADE,
  CONSTRAINT fk_cp_product FOREIGN KEY (product_id) REFERENCES Products(product_id) ON DELETE CASCADE,
  CONSTRAINT chk_cp_qty CHECK (quantity > 0),
  CONSTRAINT chk_cp_slot CHECK ((slot_col IS NULL AND slot_row IS NULL) OR (slot_col >= 1 AND slot_row >= 1))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 7. GiftBox_Items (mỗi dòng là 1 sản phẩm lẻ HOẶC 1 combo)
--    Lưu ý: cột có CHECK "chỉ chọn một" nên khóa ngoại dùng RESTRICT
--    (MySQL không cho CASCADE/SET NULL trên cột nằm trong CHECK).
-- ---------------------------------------------------------------------
CREATE TABLE GiftBox_Items (
  giftbox_item_id INT AUTO_INCREMENT PRIMARY KEY,
  giftbox_id      INT NOT NULL,
  product_id      INT NULL,
  combo_id        INT NULL,
  quantity        INT NOT NULL DEFAULT 1,
  CONSTRAINT fk_gi_giftbox FOREIGN KEY (giftbox_id) REFERENCES GiftBoxes(giftbox_id) ON DELETE CASCADE,
  CONSTRAINT fk_gi_product FOREIGN KEY (product_id) REFERENCES Products(product_id),
  CONSTRAINT fk_gi_combo   FOREIGN KEY (combo_id)   REFERENCES Combos(combo_id),
  CONSTRAINT chk_gi_one CHECK ((product_id IS NOT NULL) + (combo_id IS NOT NULL) = 1),
  CONSTRAINT chk_gi_qty CHECK (quantity > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 8. Carts
-- ---------------------------------------------------------------------
CREATE TABLE Carts (
  cart_id    INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT      NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NULL,
  CONSTRAINT fk_carts_user FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 9. Cart_Items (mỗi dòng là đúng 1 trong: sản phẩm / combo / hộp quà)
-- ---------------------------------------------------------------------
CREATE TABLE Cart_Items (
  cart_item_id INT AUTO_INCREMENT PRIMARY KEY,
  cart_id      INT NOT NULL,
  product_id   INT NULL,
  combo_id     INT NULL,
  giftbox_id   INT NULL,
  quantity     INT NOT NULL DEFAULT 1,
  is_custom       TINYINT(1)   NOT NULL DEFAULT 0,  -- 1 = hộp tự phối (giftbox_id là VỎ HỘP, món nằm ở Cart_Item_Contents)
  card_product_id INT          NULL,                -- thiệp (Products.category = 'Thiệp')
  card_message    VARCHAR(250) NULL,                -- lời chúc, tối đa 250 ký tự
  config_hash     CHAR(64)     NULL,                -- băm cấu hình để gộp dòng trùng
  CONSTRAINT uq_ci_cart_hash UNIQUE (cart_id, config_hash),
  CONSTRAINT fk_ci_card    FOREIGN KEY (card_product_id) REFERENCES Products(product_id),
  CONSTRAINT fk_ci_cart    FOREIGN KEY (cart_id)    REFERENCES Carts(cart_id) ON DELETE CASCADE,
  CONSTRAINT fk_ci_product FOREIGN KEY (product_id) REFERENCES Products(product_id),
  CONSTRAINT fk_ci_combo   FOREIGN KEY (combo_id)   REFERENCES Combos(combo_id),
  CONSTRAINT fk_ci_giftbox FOREIGN KEY (giftbox_id) REFERENCES GiftBoxes(giftbox_id),
  CONSTRAINT chk_ci_one CHECK ((product_id IS NOT NULL) + (combo_id IS NOT NULL) + (giftbox_id IS NOT NULL) = 1),
  CONSTRAINT chk_ci_qty CHECK (quantity > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 10. Orders
-- ---------------------------------------------------------------------
CREATE TABLE Orders (
  order_id        INT AUTO_INCREMENT PRIMARY KEY,
  user_id         INT           NOT NULL,
  voucher_id      INT           NULL,
  total_amount    DECIMAL(12,2) NOT NULL,
  discount_amount DECIMAL(12,2) NULL,
  status          VARCHAR(20)   NOT NULL DEFAULT 'Chờ xác nhận',
  order_date      DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP,
  note            VARCHAR(255)  NULL,
  CONSTRAINT fk_orders_user    FOREIGN KEY (user_id)    REFERENCES Users(user_id),
  CONSTRAINT fk_orders_voucher FOREIGN KEY (voucher_id) REFERENCES Vouchers(voucher_id) ON DELETE SET NULL,
  CONSTRAINT chk_orders_total    CHECK (total_amount >= 0),
  CONSTRAINT chk_orders_discount CHECK (discount_amount IS NULL OR discount_amount >= 0),
  CONSTRAINT chk_orders_status   CHECK (status IN ('Chờ xác nhận', 'Đang giao', 'Hoàn tất', 'Đã hủy'))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 11. Order_Items
-- ---------------------------------------------------------------------
CREATE TABLE Order_Items (
  order_item_id INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT           NOT NULL,
  product_id    INT           NULL,
  combo_id      INT           NULL,
  giftbox_id    INT           NULL,
  quantity      INT           NOT NULL DEFAULT 1,
  unit_price    DECIMAL(12,2) NOT NULL,           -- giá 1 đơn vị đã chốt (hộp + món + thiệp)
  is_custom       TINYINT(1)    NOT NULL DEFAULT 0,
  card_product_id INT           NULL,
  card_message    VARCHAR(250)  NULL,
  box_price       DECIMAL(12,2) NULL,             -- giá vỏ hộp lúc đặt (chỉ hộp tự phối)
  card_price      DECIMAL(12,2) NULL,             -- giá thiệp lúc đặt
  CONSTRAINT fk_oi_card    FOREIGN KEY (card_product_id) REFERENCES Products(product_id),
  CONSTRAINT fk_oi_order   FOREIGN KEY (order_id)   REFERENCES Orders(order_id) ON DELETE CASCADE,
  CONSTRAINT fk_oi_product FOREIGN KEY (product_id) REFERENCES Products(product_id),
  CONSTRAINT fk_oi_combo   FOREIGN KEY (combo_id)   REFERENCES Combos(combo_id),
  CONSTRAINT fk_oi_giftbox FOREIGN KEY (giftbox_id) REFERENCES GiftBoxes(giftbox_id),
  CONSTRAINT chk_oi_one   CHECK ((product_id IS NOT NULL) + (combo_id IS NOT NULL) + (giftbox_id IS NOT NULL) = 1),
  CONSTRAINT chk_oi_qty   CHECK (quantity > 0),
  CONSTRAINT chk_oi_price CHECK (unit_price >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 12. Payments (1 đơn - 1 thanh toán)
-- ---------------------------------------------------------------------
CREATE TABLE Payments (
  payment_id       INT AUTO_INCREMENT PRIMARY KEY,
  order_id         INT           NOT NULL,
  method           VARCHAR(30)   NOT NULL,
  amount           DECIMAL(12,2) NOT NULL,
  status           VARCHAR(20)   NOT NULL DEFAULT 'Chờ thanh toán',
  transaction_code VARCHAR(50)   NULL,
  paid_at          DATETIME      NULL,
  CONSTRAINT uq_payments_order UNIQUE (order_id),
  CONSTRAINT fk_payments_order FOREIGN KEY (order_id) REFERENCES Orders(order_id) ON DELETE CASCADE,
  CONSTRAINT chk_payments_amount CHECK (amount >= 0),
  CONSTRAINT chk_payments_status CHECK (status IN ('Chờ thanh toán', 'Thành công', 'Thất bại'))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 13. Shipping (1 đơn - 1 vận chuyển)
-- ---------------------------------------------------------------------
CREATE TABLE Shipping (
  shipping_id   INT AUTO_INCREMENT PRIMARY KEY,
  order_id      INT           NOT NULL,
  receiver_name VARCHAR(100)  NOT NULL,
  phone         VARCHAR(15)   NOT NULL,
  address       VARCHAR(255)  NOT NULL,
  carrier       VARCHAR(50)   NULL,
  tracking_code VARCHAR(50)   NULL,
  shipping_fee  DECIMAL(12,2) NOT NULL DEFAULT 0,
  status        VARCHAR(20)   NOT NULL DEFAULT 'Đang chuẩn bị',
  delivered_at  DATETIME      NULL,
  CONSTRAINT uq_shipping_order UNIQUE (order_id),
  CONSTRAINT fk_shipping_order FOREIGN KEY (order_id) REFERENCES Orders(order_id) ON DELETE CASCADE,
  CONSTRAINT chk_shipping_fee    CHECK (shipping_fee >= 0),
  CONSTRAINT chk_shipping_status CHECK (status IN ('Đang chuẩn bị', 'Đang giao', 'Đã giao'))
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 14. Reviews (mỗi đánh giá gắn với đúng 1 sản phẩm / combo / hộp quà)
-- ---------------------------------------------------------------------
CREATE TABLE Reviews (
  review_id  INT AUTO_INCREMENT PRIMARY KEY,
  user_id    INT          NOT NULL,
  product_id INT          NULL,
  combo_id   INT          NULL,
  giftbox_id INT          NULL,
  rating     INT          NOT NULL,
  comment    VARCHAR(500) NULL,
  created_at DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_reviews_user    FOREIGN KEY (user_id)    REFERENCES Users(user_id) ON DELETE CASCADE,
  CONSTRAINT fk_reviews_product FOREIGN KEY (product_id) REFERENCES Products(product_id),
  CONSTRAINT fk_reviews_combo   FOREIGN KEY (combo_id)   REFERENCES Combos(combo_id),
  CONSTRAINT fk_reviews_giftbox FOREIGN KEY (giftbox_id) REFERENCES GiftBoxes(giftbox_id),
  CONSTRAINT chk_reviews_one    CHECK ((product_id IS NOT NULL) + (combo_id IS NOT NULL) + (giftbox_id IS NOT NULL) = 1),
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 15. Cart_Item_Contents (món lẻ bên trong 1 hộp tự phối trong giỏ)
--     Giá KHÔNG lưu ở đây: luôn tính lại từ Products khi đọc giỏ.
-- ---------------------------------------------------------------------
CREATE TABLE Cart_Item_Contents (
  cart_item_id INT NOT NULL,
  product_id   INT NOT NULL,
  quantity     INT NOT NULL,
  PRIMARY KEY (cart_item_id, product_id),
  CONSTRAINT fk_cic_item    FOREIGN KEY (cart_item_id) REFERENCES Cart_Items(cart_item_id) ON DELETE CASCADE,
  CONSTRAINT fk_cic_product FOREIGN KEY (product_id)   REFERENCES Products(product_id),
  CONSTRAINT chk_cic_qty CHECK (quantity > 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 16. Order_Item_Contents (ẢNH CHỤP món lẻ trong hộp tự phối lúc đặt hàng)
--     Lưu unit_price tại thời điểm đặt để đơn cũ không đổi khi giá đổi.
-- ---------------------------------------------------------------------
CREATE TABLE Order_Item_Contents (
  order_item_id INT           NOT NULL,
  product_id    INT           NOT NULL,
  quantity      INT           NOT NULL,
  unit_price    DECIMAL(12,2) NOT NULL,
  PRIMARY KEY (order_item_id, product_id),
  CONSTRAINT fk_oic_item    FOREIGN KEY (order_item_id) REFERENCES Order_Items(order_item_id) ON DELETE CASCADE,
  CONSTRAINT fk_oic_product FOREIGN KEY (product_id)    REFERENCES Products(product_id),
  CONSTRAINT chk_oic_qty   CHECK (quantity > 0),
  CONSTRAINT chk_oic_price CHECK (unit_price >= 0)
) ENGINE=InnoDB;

-- ---------------------------------------------------------------------
-- 17. Sessions (lưu phiên đăng nhập & CSRF token)
-- ---------------------------------------------------------------------
CREATE TABLE Sessions (
  session_hash BINARY(32) PRIMARY KEY,
  user_id      INT        NOT NULL,
  csrf_token   CHAR(64)   NOT NULL,
  created_at   DATETIME   NOT NULL,
  expires_at   DATETIME   NOT NULL,
  revoked_at   DATETIME   NULL,
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES Users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;
-- Để bật chức năng quên mật khẩu, chạy thêm server/db/password-reset.sql.
