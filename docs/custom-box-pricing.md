# Task 42 – Tính giá & lưu cấu hình hộp tự phối (BE – API)

Nguyên tắc: **server là nguồn giá duy nhất**. FE chỉ gửi mã + số lượng; mọi `price/total/unitPrice` FE gửi kèm bị bỏ qua.

## File
| File | Vai trò |
|---|---|
| `server/src/services/custom-box.js` | Hàm tính giá (thuần), kiểm ID/số lượng/tồn/sức chứa/thiệp, băm cấu hình, lưu Cart → Order → Admin |
| `server/src/services/pricing.js` | Báo giá cả giỏ: hộp + combo + món lẻ + thiệp + voucher + ship, kiểm tồn gộp nhiều dòng |
| `server/src/services/cart.service.js` | Giỏ Customer dùng service trên; không còn tạo bản ghi rác trong `GiftBoxes` |
| `server/src/controllers/pricing.controller.js`, `routes/pricing.js` | 2 API công khai (Guest dùng được) |
| `server/db/schema.sql`, `seed.sql` | `GiftBoxes.capacity_slots`; `Cart_Items`/`Order_Items` thêm cột; bảng mới `Cart_Item_Contents`, `Order_Item_Contents` |
| `server/scripts/test-custom-box.js` | 43 test tự động |
| `js/pricing-api.js` | Hàm FE gọi 2 API trên |

## API
### `POST /api/custom-box/quote`
```json
{ "boxId": "GB-001", "quantity": 1,
  "items": [{ "id": "SP-001", "quantity": 2 }],
  "cardId": "TH-001", "cardMessage": "Chúc mừng năm mới" }
```
Trả `data`: `box`, `items[]` (đơn giá từ DB), `card`, `slotsUsed/capacity`, `boxPrice`, `itemsTotal`, `cardPrice`, `unitPrice`, `lineTotal`.

### `POST /api/pricing/quote`
```json
{ "items": [ {"type":"custom","boxId":"GB-002","items":[{"id":"SP-001","quantity":3}]},
             {"type":"combo","id":"CB-001","quantity":1} ],
  "voucherCode": "TET10", "province": "Hà Nội", "deliveryDate": "2027-01-20" }
```
Trả `data`: `lines[]`, `subtotal`, `voucher {valid, discountAmount | error}`, `discountAmount`, `shipping`, `shippingFee`, `total`.

### Mã lỗi (`error.code`)
`INVALID_QUANTITY`, `EMPTY_BOX`, `BOX_NOT_FOUND` (404), `ITEM_NOT_FOUND` (404), `ITEM_IS_CARD`, `CARD_NOT_FOUND` (404), `CARD_REQUIRED`, `CARD_MESSAGE_TOO_LONG`, `CAPACITY_EXCEEDED` (422), `OUT_OF_STOCK` (409), `AMBIGUOUS_ID`, `EMPTY_CART`, `AREA_NOT_SUPPORTED` (422).

## Quy tắc đã áp dụng (cần leader xác nhận)
1. Mỗi đơn vị món chiếm **1 ô**; tổng số món ≤ `capacity_slots` (nhỏ 6 / vừa 9 / lớn 12 theo sheet GiftBoxes).
2. Giá 1 hộp = giá vỏ + Σ(giá món × SL) + giá thiệp. Giá dòng = giá 1 hộp × số hộp.
3. Lời chúc ≤ 250 ký tự và **phải chọn thiệp** mới có lời chúc. Thiệp là `Products.category = 'Thiệp'`, không bỏ vào hộp như một món.
4. Tồn kho cần = SL món × số hộp, **cộng dồn qua mọi dòng giỏ** rồi so với tồn.
5. Ngưỡng miễn phí ship tính trên tiền hàng **trước voucher** (đổi hằng `FREE_SHIP_BASE` trong `pricing.js` nếu leader muốn sau voucher).
6. Combo dùng `Combos.price` làm giá bán (không trừ thêm `discount_percent`).

## Cho Task 44 (API đơn hàng)
Trong transaction tạo đơn: gọi `quoteCart(body, conn)` (lấy `_resolved`), rồi với từng dòng custom gọi
`snapshotToOrder(conn, orderId, line)`. Admin đọc lại bằng `getOrderCustomBoxDetails(conn, orderId)`.
Phải `SELECT ... FOR UPDATE` tồn kho khi trừ kho để tránh 2 khách mua cùng lúc.

## Chạy test
```
cd server
npm run test:custom-box
```
