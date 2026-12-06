# Hướng dẫn mở và kiểm tra Sắp Tết trên Windows

## 1. Phạm vi dự án hiện tại

Phiên bản trong repository là website tĩnh dùng HTML, CSS và JavaScript chạy trong trình duyệt. Dữ liệu sản phẩm nằm trong `data/products.js`; giỏ hàng được lưu trên trình duyệt bằng `localStorage` với khóa `sapTetCart`.

Phiên bản này **không có Express.js, backend Node.js, MySQL, file cấu hình `.env`, `schema.sql` hoặc `seed.sql`**. Vì vậy, không cần cài thư viện bằng npm, khởi động backend, cài MySQL Server hay kết nối Workbench để chạy website. Giỏ hàng không lưu lên database dùng chung.

## 2. Mở đúng thư mục

Trong VS Code, chọn **File > Open Folder...** và mở thư mục `SapTet` có chứa `README.md`, `css`, `data`, `docs`, `images` và `js` (không chọn thư mục cha bên ngoài).

Có thể mở terminal VS Code tại thư mục dự án và chạy:

```powershell
code .
```

## 3. Cập nhật mã mới mà giữ thay đổi cá nhân

Trước khi cập nhật, mở terminal tại thư mục dự án và xem trạng thái:

```powershell
git status --short --branch
```

Nếu có thay đổi, cất tạm cả file mới chưa được Git theo dõi trước khi đồng bộ:

```powershell
git stash push --include-untracked -m "backup-before-update"
git fetch origin
git switch main
git pull --ff-only origin main
```

Sau đó tạo branch riêng để làm việc:

```powershell
git switch -c feature/sap-tet-setup
```

Nếu tên branch đó đã được dùng, thay `feature/sap-tet-setup` bằng tên riêng của bạn. Muốn lấy lại thay đổi đã cất, xem danh sách stash rồi áp dụng stash mới nhất:

```powershell
git stash list
git stash apply "stash@{0}"
git status --short --branch
```

`git stash apply` không xóa bản sao stash. Chỉ xóa stash sau khi đã kiểm tra đầy đủ và chắc chắn không cần bản sao nữa. Nếu có conflict, giữ nguyên stash và nhờ thành viên quen Git hỗ trợ; không dùng `git reset --hard`.

**Lưu ý cho workspace đã được kiểm tra:** hiện có thay đổi README, `index.html` và `product-detail.html` đang bị xóa, cùng `home.html` chưa được Git theo dõi. Stash sẽ giữ cả các thay đổi này; áp dụng lại stash cũng sẽ áp dụng việc xóa hai trang. Vì vậy, menu trỏ về trang chủ và liên kết xem chi tiết sản phẩm hiện không mở được đích. Nếu việc xóa không chủ ý, sau khi đã stash và cập nhật, có thể khôi phục riêng hai trang từ `main`:

```powershell
git restore --source origin/main -- index.html product-detail.html
```

Chỉ chạy lệnh khôi phục nếu muốn giữ lại hai trang đó; bản stash vẫn giữ bản sao thay đổi ban đầu.

## 4. Thư viện và cấu hình

Không chạy `npm install`: repository không có `package.json` hoặc lockfile để npm cài thư viện. Không tạo `.env` hoặc tự điền thông tin database cho phiên bản này. JavaScript và SQL không cần tải như phần mềm độc lập.

Git, Node.js và npm có thể hữu ích cho công việc phát triển khác, nhưng không phải điều kiện chạy website hiện tại. Máy đã cài Git và Node.js; `npm.cmd` hoạt động trong PowerShell. Nếu một dự án Node khác cần npm, có thể dùng `npm.cmd` khi lệnh `npm` bị PowerShell chặn do chính sách chạy script; không cần đổi Execution Policy chỉ để chạy website này.

## 5. Khởi chạy Frontend

Tiện ích **Live Server** (Ritwick Dey) đã có trong VS Code. Nếu máy khác chưa có, cài đúng tiện ích từ [Visual Studio Marketplace](https://marketplace.visualstudio.com/items?itemName=ritwickdey.LiveServer).

1. Trong Explorer của VS Code, mở `products.html`.
2. Nhấp chuột phải trong file và chọn **Open with Live Server** (hoặc chọn **Go Live** ở thanh trạng thái).
3. Trình duyệt mở địa chỉ local, thường là `http://127.0.0.1:5500/products.html`.

Nếu chưa cập nhật các thay đổi cá nhân đang tồn tại trong workspace đã kiểm tra, trang bắt đầu hiện có là `home.html`; tuy nhiên, menu của trang này trỏ tới `index.html`, hiện không có trong workspace. Hãy đồng bộ branch mới nhất hoặc khôi phục `index.html` trước khi kiểm tra điều hướng từ trang chủ. Không mở website bằng cách nhấp đúp file nếu có thể dùng Live Server.

## 6. Kiểm tra chức năng cơ bản

1. Trên `products.html`, xác nhận danh sách sản phẩm hiển thị.
2. Bấm **Thêm vào giỏ hàng** ở một sản phẩm; mong đợi có thông báo thêm thành công.
3. Mở biểu tượng giỏ hàng hoặc truy cập `cart.html`; mong đợi sản phẩm và số lượng xuất hiện.
4. Tải lại trang giỏ hàng; sản phẩm vẫn còn trong trình duyệt hiện tại nhờ `localStorage`.

Đây là kiểm tra giỏ hàng trên một trình duyệt, không phải kiểm tra đơn hàng hoặc lưu dữ liệu lên máy chủ.

## 7. Checklist cho từng thành viên

- [ ] Đã mở đúng thư mục chứa `README.md`, `css`, `data`, `docs`, `images` và `js`.
- [ ] Đã kiểm tra `git status` và cất an toàn thay đổi cá nhân trước khi cập nhật.
- [ ] Đang ở branch làm việc riêng, không làm tính năng trực tiếp trên `main`.
- [ ] Đã mở `products.html` bằng Live Server.
- [ ] Danh sách sản phẩm tải được và thao tác thêm sản phẩm vào giỏ thành công.
- [ ] Giỏ hàng vẫn còn sau khi tải lại trang.
- [ ] Hiểu rằng phiên bản hiện tại chưa có Express/backend hay database dùng chung.
