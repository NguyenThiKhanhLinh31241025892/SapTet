# VI. Nhiệm vụ 4 - Dùng một công cụ AI khác để phản biện

### Bảng 4.1. Bảng tổng hợp

| Nội dung | AI thứ nhất đề xuất (ChatGPT) | AI thứ hai phản biện (Claude) | Quyết định của nhóm |
| :--- | :--- | :--- | :--- |
| **1. Chức năng tự phối hộp quà (F04, F05)** | Cho phép khách hàng tự chọn bao bì, sản phẩm và số lượng theo sở thích. | Đồng ý vì giải quyết vấn đề hộp quà đóng sẵn thiếu linh hoạt. Tuy nhiên, cần có cách hỗ trợ khách chưa biết phối quà. | **Giữ lại.** Xác định đây là chức năng cốt lõi của Sắp Tết. |
| **2. Hộp quà mẫu theo đối tượng** | Đề xuất các mẫu quà theo người nhận và ngân sách nhưng xếp vào giai đoạn phát triển sau. | Nên đưa vào MVP vì giúp khách dễ bắt đầu phối quà, đồng thời tận dụng được trình phối quà hiện có. | **Điều chỉnh.** Bổ sung 3–6 hộp quà mẫu theo đối tượng và ngân sách trong MVP, cho phép khách tiếp tục tùy chỉnh. |
| **3. Gợi ý sản phẩm theo ngân sách (F16)** | Đề xuất gợi ý sản phẩm theo số tiền còn lại, nhưng xếp vào nhóm phát triển sau. | Đây là một điểm khác biệt đã nêu trong ý tưởng. Có thể triển khai đơn giản bằng cách lọc sản phẩm có giá không vượt ngân sách còn lại, không cần AI. | **Điều chỉnh.** Đưa gợi ý theo ngân sách vào MVP ở mức đơn giản, ưu tiên sản phẩm còn hàng và phù hợp số dư. |
| **4. Kiểm soát ngân sách (F06, F07)** | Cho phép nhập ngân sách, cập nhật tổng tiền, số dư và cảnh báo khi vượt mức. | Chưa làm rõ cảnh báo có ngăn khách đặt hàng hay không, dẫn đến khó lập trình và kiểm thử. | **Điều chỉnh.** Đề xuất cảnh báo và không cho xác nhận khi tổng giá trị hộp quà vượt ngân sách; cho phép khách thay đổi hạn mức. |
| **5. Công thức tính tổng tiền** | Hệ thống cập nhật tổng chi phí theo thời gian thực. | Chưa quy định rõ các khoản được tính vào ngân sách, đặc biệt là bao bì, thiệp và vận chuyển. | **Bổ sung.** Tổng giá trị hộp quà = Giá bao bì + Tổng giá sản phẩm + Phí thiệp/phụ kiện (nếu có). Phí vận chuyển hiển thị riêng. |
| **6. Xem trước hộp quà 2D (F09)** | Hiển thị hình ảnh minh họa hộp quà và các sản phẩm đã chọn; xếp vào chức năng bắt buộc. | Mô phỏng đúng vị trí sản phẩm có thể phức tạp, đòi hỏi xử lý hình ảnh và sức chứa. Cần định nghĩa rõ bản đơn giản. | **Giữ lại, rút gọn.** Dùng hình hộp và lưới ảnh sản phẩm 2D; không kéo thả, không mô phỏng vị trí chính xác hoặc 3D. |
| **7. Giới hạn sức chứa hộp quà** | Cho phép khách lựa chọn và thay đổi số lượng sản phẩm nhưng chưa nêu quy tắc sức chứa. | Thiếu giới hạn số lượng và sức chứa có thể dẫn đến hộp quà không thể đóng gói thực tế. | **Bổ sung.** Quy định sức chứa tối đa theo số ô quy ước của từng loại hộp và kiểm tra trước khi thêm sản phẩm. |
| **8. Tìm kiếm và lọc sản phẩm (F03)** | Tìm kiếm theo tên, danh mục và khoảng giá. | Chưa quy định cách xử lý dấu tiếng Việt, chữ hoa/thường và lọc kết hợp. | **Giữ lại, làm rõ.** MVP ưu tiên tìm theo tên và lọc danh mục, không phân biệt hoa/thường; lọc nâng cao triển khai nếu còn thời gian. |
| **9. Thông tin chi tiết sản phẩm (F02)** | Hiển thị hình ảnh, giá, mô tả, xuất xứ và thông tin liên quan. | Chưa nêu hạn sử dụng, trong khi sản phẩm chủ yếu là thực phẩm và quà Tết. | **Bổ sung.** Thêm hạn sử dụng và tình trạng còn hàng vào dữ liệu, giao diện chi tiết sản phẩm. |
| **10. Cá nhân hóa thiệp (F08)** | Cho phép chọn mẫu thiệp và nhập lời chúc Tết. | Chưa quy định số mẫu, giới hạn ký tự, cách xử lý nội dung người dùng nhập và thông tin người nhận. | **Điều chỉnh.** Sử dụng 3–5 mẫu thiệp, giới hạn lời chúc khoảng 200 ký tự, cho phép thêm tên người nhận và kiểm tra dữ liệu đầu vào. |
| **11. Giỏ hàng và đặt hàng (F10, F11)** | Giỏ hàng cho phép kiểm tra, chỉnh sửa hộp quà; chức năng đặt hàng thu thập thông tin và xác nhận đơn. | Một số bước xem lại thành phần bị trùng với chức năng xem trước hộp quà, gây chồng chéo quy trình. | **Điều chỉnh.** Thống nhất một màn hình tóm tắt hộp quà; giỏ hàng quản lý hộp đã chọn, còn trang đặt hàng xử lý thông tin giao nhận và xác nhận. |
| **12. Thanh toán** | MVP sử dụng COD hoặc mô phỏng thanh toán đơn giản. | Cần xác định rõ phương thức thanh toán; không nên phát triển giao diện thanh toán giá phức tạp. | **Điều chỉnh.** Ưu tiên COD; có thể bổ sung chuyển khoản QR tĩnh và xác nhận thủ công. Không tích hợp đối soát tự động trong MVP. |
| **13. Thông tin người nhận và giao hàng** | Khách hàng nhập thông tin giao nhận khi đặt hàng. | Chưa tách người đặt với người nhận, chưa có ngày nhận hàng mong muốn và thời hạn đặt quà trước Tết. | **Bổ sung.** Thu thập thông tin người đặt, người nhận, địa chỉ và ngày nhận mong muốn; công bố thời hạn đặt hàng dự kiến trước Tết. |
| **14. Theo dõi đơn hàng (F12)** | Cho phép khách tra cứu trạng thái đơn từ khi xác nhận đến khi hoàn thành. | Nếu sử dụng Guest Checkout, tra cứu bằng mã đơn đơn thuần có nguy cơ làm lộ thông tin khách hàng. | **Giữ lại, điều chỉnh.** Tra cứu bằng mã đơn kết hợp số điện thoại xác minh; chỉ hiển thị thông tin cần thiết. |
| **15. Nhóm người dùng và tài khoản khách hàng (F17)** | Phân chia Guest, Customer, Admin và Business Customer; tài khoản khách hàng cần xác minh. | Guest Checkout làm quyền của Guest và Customer chồng nhau. Tài khoản khách hàng cũng ảnh hưởng đến thiết kế dữ liệu. | **Điều chỉnh, cần xác minh.** MVP ưu tiên hai vai trò Guest (được đặt hàng) và Admin. Hỏi giảng viên về yêu cầu đăng nhập khách hàng trước khi chốt. |
| **16. Khách hàng doanh nghiệp** | Xác định doanh nghiệp nhỏ và vừa là khách hàng mục tiêu, nhưng chức năng đặt hàng số lượng lớn nằm ngoài MVP. | Phạm vi chưa thống nhất: đối tượng được nêu là khách hàng mục tiêu nhưng hệ thống chưa phục vụ được nhu cầu đặt hàng doanh nghiệp. | **Điều chỉnh.** MVP tập trung vào khách hàng cá nhân; đặt quà doanh nghiệp là hướng phát triển sau. Có thể bổ sung thông tin liên hệ báo giá đơn giản. |
| **17. Quản lý bao bì và thiệp trong Admin (F14)** | Admin được quản lý sản phẩm, danh mục, giá, tồn kho và đơn hàng. | Chưa làm rõ việc quản lý bao bì và mẫu thiệp, dù đây là dữ liệu cần thiết cho chức năng phối quà. | **Bổ sung.** Mở rộng chức năng quản lý sản phẩm để cập nhật bao bì, giá, tồn kho và mẫu thiệp. |
| **18. Quản lý tồn kho** | Kiểm tra tồn kho ở bước xác nhận đơn hàng. | Khách có thể phối xong mới phát hiện hết hàng. Chưa quy định thời điểm trừ kho và hoàn kho khi hủy đơn. | **Điều chỉnh.** Hiển thị trạng thái còn hàng khi phối quà; kiểm tra và trừ tồn kho khi tạo đơn hợp lệ, hoàn kho nếu đơn bị hủy. |
| **19. Điều kiện hủy đơn** | Có trạng thái “Đã hủy” nhưng chưa quy định điều kiện chuyển trạng thái. | Thiếu quy tắc hủy theo tiến độ xử lý, dễ gây sai lệch trong quản lý đơn hàng và tồn kho. | **Bổ sung.** Chỉ cho phép hủy trước giai đoạn giao hàng; quy định quyền hủy của Admin và cập nhật tồn kho tương ứng. |
| **20. Bảo mật và quyền riêng tư** | Yêu cầu xác thực Admin, phân quyền và bảo vệ thông tin khách hàng. | Chưa cụ thể về mật khẩu, thông tin người nhận, bảo mật tra cứu đơn và xử lý nội dung thiệp. | **Giữ lại, bổ sung.** Băm mật khẩu, kiểm tra quyền tại backend, giới hạn thông tin hiển thị và sử dụng dữ liệu giả khi demo. |
| **21. Giao diện trên điện thoại** | Website responsive, sử dụng được trên máy tính, máy tính bảng và điện thoại. | Chưa nhấn mạnh trải nghiệm mobile của khách trẻ, đặc biệt ở chức năng phối quà và theo dõi ngân sách. | **Điều chỉnh.** Ưu tiên giao diện mobile-first cho trình phối hộp quà; hiển thị ngân sách rõ ràng trong suốt quá trình lựa chọn. |
| **22. Yêu cầu phi chức năng và tiêu chí nghiệm thu** | Đề xuất hiệu năng, bảo mật, tính chính xác, kiểm tra dữ liệu và ổn định hệ thống. | Một số yêu cầu trùng ý hoặc chưa đủ cụ thể để lập trình và kiểm thử; chưa có tiêu chí chấp nhận rõ ràng. | **Điều chỉnh.** Làm rõ từng yêu cầu bằng tiêu chí kiểm thử cụ thể; thống nhất cách đo hiệu năng, kiểm tra dữ liệu và xử lý lỗi. |
| **23. Tiến độ thực hiện** | Phân chia 37 ngày thành năm giai đoạn, trong đó có 15 ngày phát triển và 5 ngày tích hợp, kiểm thử. | Số lượng chức năng bắt buộc tương đối lớn, thời gian tích hợp và kiểm thử hạn chế, có nguy cơ chậm tiến độ. | **Điều chỉnh.** Ưu tiên chức năng cốt lõi, tích hợp sớm và đặt mốc hoàn thành luồng đặt hàng cơ bản khoảng ngày 25 để dành thời gian sửa lỗi. |
| **24. Khảo sát website tham khảo** | Sử dụng Packlane, Design It Yourself Gift Baskets và BOXFOX làm cơ sở đề xuất chức năng. | Packlane chủ yếu phục vụ tùy chỉnh bao bì nên chưa tương đồng trực tiếp với kinh doanh quà Tết. Một số nhận xét về đối thủ chưa đủ bằng chứng khẳng định. | **Giữ lại, bổ sung nếu cần.** Tiếp tục tham khảo Packlane về bao bì; ưu tiên kiểm tra lại nhận xét và có thể bổ sung một website quà Tết tại Việt Nam. |
| **25. Quản lý mã nguồn và sử dụng AI** | Sử dụng GitHub quản lý mã nguồn, kiểm tra kết quả AI và tránh công khai thông tin nhạy cảm. | Đồng ý nhưng đề nghị bổ sung cấu hình `.gitignore`, `.env.example`, quy trình kiểm tra và quản lý bí mật ngay từ đầu. | **Giữ lại, bổ sung.** Sử dụng GitHub Issues, Pull Requests, quy tắc bảo mật và kiểm tra kết quả AI trước khi đưa vào dự án. |

*Nguồn: Nhóm tác giả tổng hợp*

---

Qua quá trình phân tích và phản biện, hai công cụ AI nhìn chung thống nhất về mục tiêu phát triển Sắp Tết thành website thương mại điện tử cho phép khách hàng tự phối hộp quà Tết theo ngân sách.

AI thứ hai đánh giá các chức năng cốt lõi mà AI thứ nhất đề xuất là phù hợp, nhưng chỉ ra một số yêu cầu chưa rõ ràng về quy tắc nghiệp vụ, giới hạn kỹ thuật, bảo mật và khả năng triển khai trong thời gian 37 ngày.

Từ kết quả phản biện, nhóm được đề xuất giữ lại các chức năng cốt lõi, làm rõ cơ chế tính ngân sách, giới hạn sức chứa hộp quà, quản lý tồn kho và quy trình đặt hàng. Đồng thời, nhóm có thể đưa hộp quà mẫu và gợi ý sản phẩm theo ngân sách ở mức đơn giản vào MVP, trong khi các chức năng phức tạp như mô phỏng 3D, AI nâng cao và đặt hàng doanh nghiệp số lượng lớn sẽ được phát triển sau.

## Giao diện — chuyển hiệu ứng đã duyệt sang branch homepage-motion

- Ghép hiệu ứng liquid cursor dùng chung và mask cuộn thuận/nghịch cho nền section câu chuyện thương hiệu; giữ khung nội dung và chữ trắng.
- Thu gọn khoảng cách dọc ở các section hộp quà nổi bật, lý do chọn Sắp Tết và ưu đãi; đổi mũi tên chéo hướng lên thành mũi tên ngang trên trang.
- Gắn shared UI vào các trang quản trị còn thiếu để hiệu ứng con trỏ dùng được trên các trang đó.
- Giữ nguyên nội dung trang, dữ liệu, API và tài nguyên của branch; không tạo commit.

## 18/12/2026 – Khôi phục mật khẩu và kết nối tra cứu đơn hàng

- Yêu cầu nhóm: hoàn thiện FE/API/DB cho luồng quên mật khẩu đã có, bổ sung lối vào Order Tracking.
- AI hỗ trợ rà source ở nhánh main, đề xuất migration không xóa dữ liệu, OTP băm HMAC, token reset dùng một lần, giới hạn gửi/thử và thu hồi phiên sau khi đổi mật khẩu.
- AI hỗ trợ nối menu, footer, lịch sử đơn và giữ xác minh Guest qua mã tra cứu; không thay đổi phân quyền sở hữu đơn hàng.
- Kiểm thử: 8 kịch bản service/model giả lập và 4 kịch bản DOM/API giả lập đạt; chưa chạy email/DB thật hay trình duyệt thật.
- Các thay đổi cần nhóm review, chạy migration trên DB thử nghiệm và cấu hình nhà cung cấp email trước khi merge/deploy. Không ghi giá trị bí mật vào repo.
