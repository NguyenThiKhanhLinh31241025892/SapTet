# Sắp Tết – Shared UI Component Cheat Sheet

> Dùng kèm `docs/ui-design.md`. Các class dưới đây đã được triển khai trong `css/style.css` hoặc được ghi rõ là alias page-specific.

## Button

```html
<button class="st-btn st-btn--primary st-btn--md" type="button">Tiếp tục</button>
<a class="st-btn st-btn--secondary st-btn--lg" href="products.html">Khám phá</a>
<button class="st-btn st-btn--outline st-btn--sm" type="button">Quay lại</button>
```

Variant: `st-btn--primary`, `st-btn--secondary`, `st-btn--outline`, `st-btn--ghost`, `st-btn--danger`, `st-btn--light-on-dark`.  
Size: `st-btn--sm`, `st-btn--md`, `st-btn--lg`; width: `st-btn--full`.

## Input/Error

```html
<div class="st-field">
  <label class="st-label" for="phone">Số điện thoại</label>
  <input class="st-input" id="phone" type="tel" aria-describedby="phone-error">
  <p class="st-error-message" id="phone-error" hidden>Vui lòng kiểm tra số điện thoại.</p>
</div>
```

Đặt `aria-invalid="true"` hoặc `.st-input--error` khi input có lỗi. Khi hợp lệ, gỡ trạng thái lỗi.

## Toast

```js
window.SapTetUI?.toast({
  message: "Đã lưu thay đổi.",
  type: "success", // success | error | warning | info
  duration: 3200
});
```

Dùng `duration: 0` để không tự đóng; API sẽ tạo nút đóng. `.cart-toast` được giữ làm class tương thích.

## Modal Shell

```html
<div class="st-modal" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
  <button class="st-modal__backdrop" type="button" aria-label="Đóng"></button>
  <div class="st-modal__dialog">
    <header class="st-modal__header"><h2 id="dialog-title">Tiêu đề</h2></header>
    <div class="st-modal__body">Nội dung</div>
    <footer class="st-modal__footer">...</footer>
  </div>
</div>
```

Đây là shell CSS. Mỗi trang phải có JS điều khiển mở/đóng, Escape, focus và return focus. Customize hiện dùng alias `.modal`, `.modal-box` để giữ tương thích.

## Loading

```html
<div class="st-loading" role="status" aria-live="polite">
  <span class="st-spinner" aria-hidden="true"></span>
  <span class="st-loading__text">Đang tải dữ liệu...</span>
</div>
```

Skeleton: `.st-skeleton`, `.st-skeleton--text`, `.st-skeleton--title`, `.st-skeleton--image`.

## Empty/Error State

```html
<section class="st-state st-state--empty">
  <span class="st-state__icon" aria-hidden="true">♡</span>
  <h2 class="st-state__title">Chưa có sản phẩm</h2>
  <p class="st-state__description">Hãy khám phá các hộp quà dành cho dịp Tết.</p>
  <div class="st-state__actions"><a class="st-btn st-btn--primary st-btn--md" href="products.html">Khám phá</a></div>
</section>
```

Error state: thêm modifier `.st-state--error`. Không dùng empty state để diễn tả lỗi tải dữ liệu.

## Scroll Reveal (opt-in)

```html
<section data-reveal="up" data-reveal-delay="1">
  Nội dung được reveal khi đi vào viewport.
</section>
```

Không cần thêm library. Script dùng IntersectionObserver. Nếu không có JavaScript hoặc người dùng bật reduced motion, nội dung vẫn hiển thị.

## Files

- CSS: `css/style.css`
- Shared behavior: `js/shared-ui.js`
- Main documentation: `docs/ui-design.md`


## Premium surfaces / Liquid Glass

```html
<section class="st-glass-panel st-glass-panel--cream">Nội dung sáng</section>
<article class="st-glass-card st-glass-card--wine">Nội dung nền wine</article>
```

- `.st-glass-panel`: panel glass chung.
- `.st-glass-panel--cream`: surface sáng/kem.
- `.st-glass-panel--wine`: surface đỏ rượu vang.
- `.st-glass-card`: card có viền, shadow và hover lift.
- `.st-glass-card--cream` / `.st-glass-card--wine`: skin card.

Không áp dụng các class này lên mọi vùng; chọn component cần nổi khỏi nền theo phân cấp Homepage.

## Image hover / shine

```html
<a class="st-image-surface" href="product-detail.html">
  <img src="images/product.png" alt="Hộp quà Tết">
</a>
```

Wrapper có zoom nhẹ và shine sweep khi hover/focus trên thiết bị có hover. Không dùng hiệu ứng hover làm điều kiện duy nhất để xem thông tin.

## Scroll reveal / parallax

```html
<section data-reveal="up" data-reveal-delay="2">...</section>
<header class="catalog-hero" data-parallax="0.05">...</header>
```

- `data-reveal`: `up`, `fade`, `left`, `right`, `scale`.
- `data-reveal-delay`: `1` đến `4`.
- `window.SapTetUI.reveal(container)`: đăng ký lại phần tử được render động.
- `data-parallax`: giá trị tốc độ nhẹ, giới hạn tối đa trong script; chỉ dùng cho visual layer, không dùng cho nội dung cần đọc/nhập liệu.
- Reduced motion tắt reveal/parallax.

## Stage 3.1 – Page migration

- Products: wine/gold product cards, filter glass, premium hero, image shine, CTA sheen.
- Customize: cream/wine glass panels, selected box styling, premium product cards, shared modal shell.
- About: editorial red/cream sections, glass cards, cinematic image hover.
- Product Detail: glass information panel, product image stage, shine and CTA.
- Cart: cream item cards, wine summary panel, image hover and gold CTA.
- Home: giữ vai trò master; các reveal bổ sung có chọn lọc ở section dưới hero.
- Voucher: chưa có trong source và chưa nằm trong Stage 3.1.

## Full-card hover surface

- **Class:** `.st-hover-card`
- **Dùng cho:** product card, catalog card, about card, cart item và box option cần phản hồi như một khối thống nhất.
- **Hiệu ứng:** card lift + gold rim + shadow/glow + full-surface shine; ảnh con chỉ zoom nhẹ.
- **Lưu ý:** không thêm shine pseudo-element riêng trên `.st-image-surface` bên trong `.st-hover-card`; class dùng chung đã quản lý ánh sáng cho toàn card.
- **Scroll reveal:** dùng `data-reveal` với shared `translate`/`opacity`; không tạo keyframe reveal bằng `transform` trên cùng card.


## Breadcrumb

```html
<nav class="products-breadcrumb" aria-label="Đường dẫn trang">
  <ol class="products-breadcrumb__inner">
    <li><a href="index.html">Trang chủ</a></li>
    <li aria-current="page">Hộp quà Tết</li>
  </ol>
</nav>
```

Products đang dùng class page-scoped để khớp với mẫu breadcrumb About mà không ảnh hưởng breadcrumb riêng của Customize. Khi tạo breadcrumb dùng chung toàn site, cần chuyển các quy tắc này về một shared class và migration các trang cùng lúc.

## About – Full-frame image hover

```html
<figure class="about-media st-hover-card">
  <div class="about-media__visual st-image-surface">
    <img src="images/about-hero.png" alt="Mô tả ảnh">
  </div>
</figure>
```

Dùng trên ảnh editorial cần hover toàn khung. Phần tử ngoài `.st-hover-card` quản lý lift/viền/shadow/sheen; phần tử trong `.st-image-surface` quản lý zoom ảnh. **Không đặt hai class này trên cùng một phần tử**, vì cả hai cùng sử dụng `::after` và sẽ xung đột hình học của lớp shine.
