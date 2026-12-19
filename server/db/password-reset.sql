-- Migration bổ sung (chạy một lần trên database hiện tại; không chạy lại schema.sql).
-- Dùng bảng riêng để không đụng Password_Reset_Requests có thể đã tồn tại ở DB cũ.
CREATE TABLE IF NOT EXISTS Password_Reset_Challenges (
  user_id INT NOT NULL PRIMARY KEY,
  otp_hash BINARY(32) NULL,
  otp_expires_at DATETIME NULL,
  attempts TINYINT UNSIGNED NOT NULL DEFAULT 0,
  reset_token_hash BINARY(32) NULL,
  reset_expires_at DATETIME NULL,
  requested_at DATETIME NOT NULL,
  window_started_at DATETIME NOT NULL,
  requests_in_window TINYINT UNSIGNED NOT NULL DEFAULT 1,
  CONSTRAINT fk_reset_challenges_user FOREIGN KEY (user_id)
    REFERENCES Users(user_id) ON DELETE CASCADE
) ENGINE=InnoDB;
