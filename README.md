
# SẮP TẾT – WEBSITE THƯƠNG MẠI ĐIỆN TỬ HỘP QUÀ TẾT

## 1. Giới thiệu dự án

**Sắp Tết** là website thương mại điện tử chuyên cung cấp các hộp quà Tết phối sẵn và hỗ trợ khách hàng tự thiết kế hộp quà theo sở thích, nhu cầu và ngân sách.

Dự án được thực hiện trong khuôn khổ đồ án cuối kỳ môn Phát triển ứng dụng Thương mại điện tử tại Đại học Kinh tế TP. Hồ Chí Minh (UEH).

Website được phát triển theo mô hình Frontend – Backend – Database, hỗ trợ quy trình lựa chọn sản phẩm, quản lý giỏ hàng, đặt hàng, thanh toán và quản lý hoạt động bán hàng.

### Thông tin dự án

- Tên dự án: Sắp Tết
- Nhóm thực hiện: Nhóm 08
- Môn học: Phát triển ứng dụng Thương mại điện tử
- Giảng viên hướng dẫn: TS. Nguyễn Mạnh Tuấn
- Trường: Đại học Kinh tế TP. Hồ Chí Minh (UEH)

## 2. Liên kết dự án

| Nội dung | Đường dẫn |
|---|---|
| Website Demo | [Sắp Tết](https://nguyenthikhanhlinh31241025892.github.io/SapTet/) |
| GitHub Repository | [Source Code](https://github.com/NguyenThiKhanhLinh31241025892/SapTet) |
| Backend API | [Render](https://saptet-api.onrender.com/api/health) |
| Database Health Check | [Kiểm tra kết nối](https://saptet-api.onrender.com/api/health/db) |
| Trang quản trị | [Admin Dashboard](https://nguyenthikhanhlinh31241025892.github.io/SapTet/admin/index.html) |
| Master Plan | [Kế hoạch dự án](https://docs.google.com/spreadsheets/d/1LkOKz7kvYZyxvbL03hz-fPgmpEA-g_GeQT4MjolwOvM/edit) |

## 3. Mục tiêu dự án

- Xây dựng website bán hộp quà Tết trực tuyến.
- Hỗ trợ khách hàng lựa chọn hộp quà theo nhu cầu và ngân sách.
- Cho phép khách hàng tự phối hộp quà từ các sản phẩm có sẵn.
- Tăng tính trực quan thông qua tính năng xem trước hộp quà 2D và mô hình 3D.
- Xây dựng quy trình mua hàng từ lựa chọn sản phẩm đến đặt hàng và thanh toán.
- Cung cấp công cụ quản lý sản phẩm, khách hàng, đơn hàng và khuyến mãi cho quản trị viên.

## 4. Các chức năng của hệ thống

### 4.1. Khách hàng

- Xem danh sách hộp quà phối sẵn.
- Tìm kiếm, lọc và sắp xếp sản phẩm.
- Xem thông tin chi tiết và đánh giá sản phẩm.
- Xem mô hình 3D tương tác của các combo được hỗ trợ.
- Tự thiết kế hộp quà bằng cách chọn mẫu hộp, sản phẩm và thiệp.
- Xem trước bố cục hộp quà 2D.
- Nhận gợi ý sản phẩm theo ngân sách.
- Quản lý giỏ hàng.
- Áp dụng mã giảm giá.
- Tính phí vận chuyển.
- Đặt hàng và thanh toán.
- Tra cứu trạng thái đơn hàng.
- Đăng ký, đăng nhập và quản lý tài khoản.
- Sử dụng chatbot tư vấn quà Tết khi được cấu hình.

### 4.2. Quản trị viên

- Theo dõi các chỉ số tổng quan trên Dashboard.
- Quản lý sản phẩm đơn lẻ và combo.
- Quản lý danh mục sản phẩm.
- Quản lý voucher và chương trình khuyến mãi.
- Quản lý đơn hàng và cập nhật trạng thái.
- Quản lý tài khoản người dùng.

### 4.3. Các chức năng nổi bật

**Tự thiết kế hộp quà (Customize Gift Box)**

Khách hàng lựa chọn mẫu hộp, các món quà và thiệp chúc Tết. Hệ thống cập nhật thông tin lựa chọn, giá trị hộp quà và ngân sách dự kiến.

**Showcase 2D**

Hỗ trợ xem trước cách sắp xếp sản phẩm trong hộp quà, giúp khách hàng hình dung sản phẩm trước khi đặt hàng.

**Interactive 3D Product Viewer**

Tích hợp thư viện Model Viewer để hiển thị mô hình hộp quà dưới định dạng GLB. Người dùng có thể xoay, thay đổi góc nhìn và phóng to hoặc thu nhỏ mô hình.

Mô hình 3D được tải theo nhu cầu để hạn chế ảnh hưởng đến tốc độ tải trang ban đầu.

Phạm vi hiện tại gồm 6 combo có mã từ CB-001 đến CB-006.

**Chatbot tư vấn quà Tết**

Chatbot hỗ trợ tìm kiếm và tư vấn sản phẩm dựa trên nhu cầu của khách hàng. Backend tích hợp Gemini API khi có cấu hình phù hợp và sử dụng dữ liệu sản phẩm trong hệ thống.

## 5. Công nghệ sử dụng

| Thành phần | Công nghệ |
|---|---|
| Frontend | HTML5, CSS3, Vanilla JavaScript |
| Backend | Node.js, Express.js 5 |
| Database | MySQL, TiDB Cloud |
| API | RESTful API, JSON |
| Database Driver | mysql2 |
| Authentication | Cookie Session, bcryptjs |
| Google Sign-in | Google Identity Services, google-auth-library |
| Bảo mật | CORS, CSRF Token, Rate Limiting, phân quyền |
| Thanh toán | COD, VNPay Sandbox |
| 3D Viewer | Model Viewer, GLB |
| Tối ưu mô hình | glTF Transform, Draco, WebP |
| Chatbot | Gemini API |
| Frontend Hosting | GitHub Pages |
| Backend Hosting | Render |
| Database Hosting | TiDB Cloud |
| Quản lý mã nguồn | Git, GitHub |
| Môi trường phát triển | Visual Studio Code |

Các chức năng tích hợp bên ngoài cần được cấu hình và kiểm thử trên môi trường tương ứng.

## 6. Kiến trúc hệ thống

```text
Người dùng
    |
    v
Frontend - GitHub Pages
HTML / CSS / JavaScript
    |
    | RESTful API / JSON
    v
Backend - Render
Node.js / Express.js
    |
    | mysql2 / SQL
    v
Database - TiDB Cloud
```

Frontend chịu trách nhiệm hiển thị giao diện và tiếp nhận thao tác của người dùng.

Backend xử lý yêu cầu API, xác thực, phân quyền và các nghiệp vụ liên quan đến sản phẩm, giỏ hàng, đơn hàng và thanh toán.

Database lưu trữ dữ liệu của hệ thống. Frontend không kết nối trực tiếp đến Database.

## 7. Cấu trúc thư mục

```text
SapTet/
├── .github/             # Cấu hình quản lý repository
├── admin/               # Giao diện quản trị
│   ├── css/
│   ├── js/
│   ├── index.html
│   ├── products.html
│   ├── categories.html
│   ├── orders.html
│   ├── promotions.html
│   └── users.html
├── assets/              # Tài nguyên bổ sung
│   └── 3d/              # Mô hình 3D
├── css/                 # Stylesheet
├── data/                # Dữ liệu hỗ trợ Frontend
├── docs/                # Tài liệu dự án
├── images/              # Hình ảnh website
├── js/                  # Logic Frontend
├── server/              # Backend
│   ├── db/              # SQL schema, seed và migration
│   ├── scripts/         # Script kiểm tra hệ thống
│   ├── src/
│   │   ├── auth/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── routes/
│   │   └── services/
│   ├── db.js
│   ├── server.js
│   ├── package.json
│   ├── package-lock.json
│   └── .env.example
├── index.html
├── products.html
├── product-detail.html
├── customize.html
├── about.html
├── cart.html
├── checkout.html
├── order-tracking.html
├── login.html
├── register.html
├── account.html
├── AGENTS.md
├── AI_USAGE_LOG.md
├── PROJECT_PLAN.md
├── REQUIREMENTS.md
├── SETUP_GUIDE.md
└── README.md
```

Sơ đồ trên trình bày các thành phần chính phục vụ phát triển và vận hành website, không bao gồm toàn bộ file làm việc tạm thời.

## 8. Danh sách các trang

### 8.1. Giao diện khách hàng

| File | Nội dung |
|---|---|
| index.html | Trang chủ |
| products.html | Danh sách hộp quà phối sẵn |
| product-detail.html | Chi tiết sản phẩm |
| customize.html | Tự thiết kế hộp quà |
| about.html | Giới thiệu thương hiệu |
| cart.html | Giỏ hàng |
| checkout.html | Đặt hàng và thanh toán |
| order-tracking.html | Tra cứu đơn hàng |
| login.html | Đăng nhập |
| register.html | Đăng ký |
| account.html | Hồ sơ và lịch sử đơn hàng |

### 8.2. Giao diện quản trị

| File | Nội dung |
|---|---|
| admin/index.html | Dashboard |
| admin/products.html | Quản lý sản phẩm và combo |
| admin/categories.html | Quản lý danh mục |
| admin/orders.html | Quản lý đơn hàng |
| admin/promotions.html | Quản lý khuyến mãi |
| admin/users.html | Quản lý người dùng |

## 9. Hướng dẫn cài đặt và chạy hệ thống

### 9.1. Yêu cầu môi trường

- Git.
- Node.js và npm.
- Visual Studio Code.
- Live Server Extension.
- MySQL hoặc thông tin kết nối TiDB Cloud.

### 9.2. Clone repository

```bash
git clone https://github.com/NguyenThiKhanhLinh31241025892/SapTet.git
cd SapTet
```

### 9.3. Cài đặt Backend

```bash
cd server
npm ci
```

Trên Windows, nếu PowerShell không cho phép chạy npm, có thể sử dụng:

```powershell
npm.cmd ci
```

### 9.4. Cấu hình biến môi trường

Tạo file `.env` trong thư mục `server/` dựa trên file `.env.example`.

Ví dụ cấu hình MySQL cục bộ:

```env
PORT=8080
HOST=127.0.0.1
NODE_ENV=development

DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=sap_tet
DB_SSL=false

FRONTEND_ORIGINS=http://127.0.0.1:5500
FRONTEND_URL=http://127.0.0.1:5500
```

Đối với TiDB Cloud, sử dụng thông tin kết nối được cấp và cấu hình TLS phù hợp.

Các chức năng Google Sign-in, VNPay và Gemini cần bổ sung biến môi trường tương ứng.

Không đưa file `.env`, mật khẩu Database hoặc API Key lên GitHub.

### 9.5. Khởi tạo cơ sở dữ liệu

Đối với Database local mới, sử dụng các file SQL trong `server/db/` để khởi tạo bảng, dữ liệu mẫu và cập nhật cấu trúc theo các migration liên quan.

Cần đọc và kiểm tra nội dung từng SQL Script trước khi chạy.

**Lưu ý:** `schema.sql` có chứa lệnh DROP TABLE. Không chạy lại toàn bộ file này trên Database đang có dữ liệu.

### 9.6. Khởi động Backend

```bash
npm start
```

Hoặc chạy ở chế độ phát triển:

```bash
npm run dev
```

Kiểm tra trạng thái Backend:

```text
http://127.0.0.1:8080/api/health
http://127.0.0.1:8080/api/health/db
```

### 9.7. Khởi động Frontend

1. Mở thư mục SapTet trong Visual Studio Code.
2. Mở file index.html.
3. Chọn Open with Live Server.
4. Truy cập địa chỉ Frontend local.

```text
http://127.0.0.1:5500/index.html
```

Khi chạy local, Frontend mặc định gọi Backend trên cổng 8080 cùng hostname.

Có thể chuyển sang Backend Render bằng tham số:

```text
http://127.0.0.1:5500/index.html?backend=render
```

Để chuyển lại Backend local:

```text
http://127.0.0.1:5500/index.html?backend=local
```

## 10. Các nhóm API

| API | Chức năng |
|---|---|
| /api/health | Kiểm tra trạng thái hệ thống |
| /api/products | Truy xuất sản phẩm và combo |
| /api/auth | Xác thực người dùng |
| /api/account | Quản lý tài khoản |
| /api/cart | Quản lý giỏ hàng |
| /api/custom-box | Xử lý hộp quà tự phối |
| /api/pricing | Tính giá |
| /api/orders | Tạo và tra cứu đơn hàng |
| /api/payments | Xử lý thanh toán |
| /api/shipping | Tính phí vận chuyển |
| /api/vouchers | Kiểm tra voucher |
| /api/reviews | Đánh giá sản phẩm |
| /api/recommendations | Gợi ý sản phẩm |
| /api/chatbot | Tư vấn quà Tết |
| /api/admin/* | Quản trị hệ thống |

## 11. Kiểm thử hệ thống

Các nội dung kiểm thử bao gồm:

- Kiểm thử giao diện và responsive.
- Kiểm thử chức năng sản phẩm.
- Kiểm thử tự thiết kế hộp quà.
- Kiểm thử đăng ký, đăng nhập và phân quyền.
- Kiểm thử giỏ hàng, đặt hàng và tra cứu đơn hàng.
- Kiểm thử voucher, vận chuyển và thanh toán.
- Kiểm thử kết nối Frontend, Backend và Database.
- Kiểm thử các vấn đề bảo mật cơ bản.

Các script hỗ trợ kiểm tra hiện có trong thư mục server:

```bash
npm run db:check
npm run test:custom-box
```

Chỉ chạy các script kiểm thử có thao tác ghi dữ liệu trên môi trường test phù hợp.

Kết quả kiểm thử và minh chứng được lưu trong tài liệu kiểm thử của nhóm.

## 12. Phương pháp phát triển và sử dụng AI

Nhóm sử dụng phương pháp Vibe Coding kết hợp với quá trình phân tích yêu cầu, thiết kế giao diện, lập trình, rà soát mã nguồn và kiểm thử.

Các công cụ AI hỗ trợ nhóm xây dựng ý tưởng, tạo mã nguồn, phát hiện lỗi, tạo hình ảnh và mô hình 3D.

Thành viên nhóm chịu trách nhiệm kiểm tra, điều chỉnh, tích hợp và đánh giá kết quả do AI hỗ trợ trước khi sử dụng trong hệ thống.

Thông tin chi tiết được ghi nhận tại:

- [AI Usage Log](AI_USAGE_LOG.md)
- [Project Plan](PROJECT_PLAN.md)
- [Requirements](REQUIREMENTS.md)

## 13. Tài liệu dự án

| Tài liệu | Nội dung |
|---|---|
| [REQUIREMENTS.md](REQUIREMENTS.md) | Yêu cầu hệ thống |
| [PROJECT_PLAN.md](PROJECT_PLAN.md) | Kế hoạch triển khai |
| [AGENTS.md](AGENTS.md) | Quy tắc phát triển mã nguồn |
| [SETUP_GUIDE.md](SETUP_GUIDE.md) | Hướng dẫn cài đặt |
| [AI_USAGE_LOG.md](AI_USAGE_LOG.md) | Nhật ký sử dụng AI |
| [docs/](docs/) | Tài liệu nghiệp vụ và thiết kế |
| [server/db/](server/db/) | Tài liệu và SQL Script của Database |

Các tài liệu được cập nhật theo quá trình phát triển dự án.

## 14. Phạm vi và giới hạn

Sắp Tết được xây dựng với mục đích học tập và minh họa quy trình hoạt động của một website thương mại điện tử.

- Thanh toán VNPay được thực hiện trong môi trường Sandbox.
- Không xử lý giao dịch tài chính thực tế.
- Tính năng 3D chỉ áp dụng cho các combo có mô hình được chuẩn bị trước.
- Một số dịch vụ bên ngoài phụ thuộc vào cấu hình API và môi trường triển khai.
- Hệ thống cần tiếp tục được kiểm thử và hoàn thiện trước khi sử dụng cho hoạt động thương mại thực tế.

---

**SẮP TẾT – Gói trọn yêu thương, trao gửi ngày xuân.**

Đồ án môn Phát triển ứng dụng Thương mại điện tử – Nhóm 08 – UEH.

### Quên mật khẩu và tra cứu đơn hàng

Xem [hướng dẫn migration TiDB, cấu hình Resend và checklist kiểm thử](docs/password-reset-order-tracking.md). Không chạy lại schema.sql trên database có dữ liệu; chỉ chạy migration bổ sung.
