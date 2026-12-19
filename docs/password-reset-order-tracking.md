# Hướng dẫn triển khai – Quên mật khẩu và tra cứu đơn hàng

## 1. Quên mật khẩu: FE – BE – DB

Luồng Customer: login.html → forgot-password.html → email OTP → xác minh mã → mật khẩu mới → đăng nhập lại.

| API | JSON gửi lên | Kết quả |
|---|---|---|
| POST /api/auth/forgot-password | { email } | Phản hồi chung, không tiết lộ email có tài khoản |
| POST /api/auth/verify-otp | { email, otp } | data.resetToken khi mã hợp lệ |
| POST /api/auth/reset-password | { email, newPassword, resetToken } | Đổi mật khẩu và thu hồi các phiên hiện có |

- OTP ngẫu nhiên 6 chữ số, hiệu lực 5 phút, tối đa 5 lần thử/mã; gửi lại sau 60 giây, tối đa 5 lần phát/giờ/tài khoản.
- Reset token ngẫu nhiên 256-bit, hiệu lực 10 phút, dùng một lần. DB chỉ lưu HMAC OTP và SHA-256 token.
- Mật khẩu: tối thiểu 12 ký tự, tối đa 72 byte, bcrypt 12 rounds, đồng nhất với đăng ký.
- Chỉ cho Customer đang hoạt động đặt lại; Admin vẫn theo cơ chế quản trị tài khoản hiện có.
- Backend không trả OTP trong response và không ghi OTP, email hoặc API key vào log. Lỗi gửi email được ghi chung trong server log; không tiết lộ tài khoản tồn tại.
- Email chưa đăng ký, tài khoản admin hoặc đã khóa nhận cùng phản hồi. Google-login Customer có thể đặt mật khẩu khi xác thực được email.

## 2. Migration TiDB (không xóa dữ liệu)

1. Sao lưu DB và chọn đúng database đang kết nối (DB_NAME, ví dụ sap_tet).
2. Mở SQL Editor của TiDB Cloud hoặc VS Code SQLTools, chạy nội dung **[server/db/password-reset.sql](../server/db/password-reset.sql)**.
3. Kiểm tra `SHOW TABLES LIKE 'Password_Reset_Challenges';` và `SHOW CREATE TABLE Password_Reset_Challenges;`.
4. Không chạy lại schema.sql: file đó có lệnh DROP TABLE, sẽ xóa dữ liệu hiện tại.

Bảng mới riêng biệt với Password_Reset_Requests có thể đã tồn tại ở DB cũ. Cột user_id phải tương thích với Users.user_id; nếu schema triển khai khác source, kiểm tra trước khi chạy migration. Không cần sửa dữ liệu Users thủ công.

## 3. Resend (gửi OTP thật)

1. Tạo tài khoản tại https://resend.com/ và tạo API key gửi email.
2. Xác minh tên miền gửi và chọn địa chỉ From hợp lệ. Thông tin thiết lập: https://resend.com/docs/dashboard/domains/introduction và https://resend.com/docs/api-reference/emails/send-email.
3. Sinh pepper ngẫu nhiên bằng terminal:

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

4. Điền ba biến **trên Backend** (server/.env khi chạy local, Render Environment khi triển khai):

```dotenv
RESEND_API_KEY=<API-key-tu-Resend>
PASSWORD_RESET_FROM=Sắp Tết <email-gui-da-xac-minh>
PASSWORD_RESET_PEPPER=<64-ky-tu-hex-vua-sinh>
```

Không đưa giá trị thật lên GitHub/GitHub Pages, không đặt trong code FE hoặc gửi qua chat. Lưu pepper ổn định; đổi pepper sẽ làm OTP đang chờ không còn hợp lệ. Dùng Node.js >= 18 để gọi email qua HTTPS. Không thêm package mới. Resend domain thử nghiệm chỉ gửi tới địa chỉ được phép theo chính sách Resend; muốn gửi cho khách hàng bất kỳ cần cấu hình domain gửi đã xác minh.

5. Chạy local: `cd server && npm install && npm start` (giữ nguyên các cấu hình DB/CORS đang hoạt động). Khi dùng GitHub Pages, deploy lại Backend Render sau khi merge và cài biến môi trường; đợi Pages cập nhật.

## 4. Tra cứu đơn hàng

- Menu “Tra cứu đơn” và footer “Tra cứu đơn hàng” trên các trang cửa hàng (desktop/mobile).
- Customer: Tài khoản → Đơn hàng của tôi → Theo dõi đơn hàng, mở order-tracking.html?orderId=...; API vẫn kiểm tra sở hữu đơn.
- Guest: Checkout xong được chuyển tới trang tra cứu; giữ mã đơn và sao chép mã tra cứu. Khách có thể dùng hai mã trên thiết bị khác khi mã Guest còn hạn (30 ngày theo service hiện tại).
- Trình duyệt cùng phiên có thể tự điền mã đã lưu từ checkout. Mã tra cứu gửi qua X-Order-Token chứ không đặt trong URL API; tương thích link cũ có token nhưng xóa token khỏi thanh địa chỉ sau khi đọc. Fragment khi chuyển trang không được gửi lên web server. FE và BE nên deploy đồng bộ vì mới bổ sung header vào CORS.
- Phản hồi thanh toán chỉ hiển thị thành công sau khi API trả đơn đã thanh toán; mở từ lịch sử không báo “đặt hàng thành công”.

## 5. Kiểm thử trước khi đưa lên production

Kiểm thử tự động (DB và Resend giả lập, không gửi thư):

```bash
cd server
node --test scripts/test-password-reset.js scripts/test-password-reset-tracking-ui.js
```

Kiểm thử tích hợp trên DB thử nghiệm và email test đã đăng ký (cần thực hiện):

| Ca kiểm thử | Kết quả mong đợi |
|---|---|
| Email Customer hợp lệ | Nhận mã OTP qua Resend, không thấy OTP trong Network API |
| Email lạ / Admin / khóa | Thông báo chung; không gửi mail |
| OTP sai hoặc quá hạn | Bị từ chối; sau 5 lần sai phải yêu cầu mã mới |
| Mã đúng, mật khẩu ngắn | Bị từ chối trước khi đổi mật khẩu |
| Đặt lại đúng | Mật khẩu mới đăng nhập được; mật khẩu cũ và phiên cũ không hợp lệ |
| Thử dùng lại reset token | Bị từ chối |
| Tra cứu từ menu trên desktop và mobile | Truy cập đúng trang order-tracking.html |
| Customer bấm theo dõi đơn của mình | Hiển thị trạng thái, thông tin giao nhận, sản phẩm và thanh toán |
| Customer tra cứu đơn không thuộc sở hữu | Từ chối, không hiển thị dữ liệu đơn |
| Guest tra cứu mã đơn + mã hợp lệ | Hiển thị đúng đơn, sao chép được mã tra cứu |
| Guest thiếu mã / mã sai / hết hạn | Từ chối truy cập |
| Đặt COD / VNPay, quay lại tracking | Hiển thị đúng trạng thái đã ghi nhận từ BE |

Lưu ý: Các kiểm thử giả lập không thay thế việc chạy migration và kiểm thử thực tế với TiDB + Resend + Render. Resend gửi email bất đồng bộ; nếu không nhận được email, kiểm tra log Render và dashboard Resend, cấu hình From/API key, sau đó thử gửi lại theo giới hạn.
