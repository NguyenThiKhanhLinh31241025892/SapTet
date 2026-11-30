# SẮP TẾT – SHARED UI GUIDELINE

**Task:** UI Chung – Thống nhất giao diện dùng chung (đợt 1) và cách bàn giao  
**Phiên bản:** 1.2 – Stage 3.1.5 About Hover Layer Separation  
**Ngày cập nhật:** 30/11/2026  
**Trạng thái:** Shared UI foundation và đợt migration Visual & Interaction cho các trang hiện có đã được triển khai trong source; cần hoàn tất browser QA trên máy nhóm trước khi merge.

## 1. Design Foundation và thứ tự ưu tiên

1. `SẮP TẾT STYLE GUIDELINE.pdf` là nền tảng nhận diện thương hiệu.
2. Homepage (`index.html`, `css/home.css`) là Master UI Reference do Quý trực tiếp triển khai.
3. `css/style.css` quản lý token, reset/base, header/footer hiện có và shared components.
4. CSS từng trang giữ layout, skin và animation đặc thù.
5. Các trang/module còn lại kế thừa hệ thống chung mà không sao chép nguyên bố cục Homepage.

### Các quyết định đã được Quý xác nhận

- Be Vietnam Pro là font duy nhất cho UI toàn website; phân cấp bằng weight, size và line-height.
- Georgia trong `.tet-glass-card__index` được thay bằng Be Vietnam Pro.
- Giữ skin và animation đặc thù của Homepage/các trang.
- Tiếp tục dùng Toast, chuẩn hóa thành component dùng chung.
- Tách Modal Shell dùng chung, giữ nội dung và nghiệp vụ modal Customize.
- Voucher được thiết kế ở task tiếp theo.
- Scrollytelling là định hướng motion toàn website; từng trang áp dụng theo mục đích.
- Không triển khai motion STT 34 trước khi Quý chốt style Voucher/Home.

## 2. Design Tokens

### 2.1. Brand colors

| CSS token | Giá trị | Vai trò |
|---|---|---|
| `--color-red` / `--st-color-red` | `#B50500` | Nhận diện chính, CTA |
| `--color-red-dark` / `--st-color-red-dark` | `#9A1708` | Chữ/nền đỏ đậm |
| `--color-red-light` / `--st-color-red-light` | `#CC2D0C` | Điểm nhấn đỏ sáng |
| `--color-red-accent` / `--st-color-red-accent` | `#BE290A` | Đỏ bổ trợ |
| `--color-gold` / `--st-color-gold` | `#C8A15A` | Viền, ornament, focus |
| `--color-yellow-soft` / `--st-color-yellow-soft` | `#FDFF9C` | Vàng sáng trang trí |
| `--color-yellow` / `--st-color-yellow` | `#FFDE59` | Highlight/CTA hover |
| `--color-cream` / `--st-color-cream` | `#FFFDF8` | Nền sáng/chữ trên nền tối |
| `--color-white` / `--st-color-white` | `#FFFFFF` | Surface trắng |
| `--color-green` / `--st-color-green` | `#354A3A` | Điểm nhấn xanh trầm/success |
| `--color-line` / `--st-color-line` | `#E6D9BF` | Border nhẹ |
| `--color-soft` / `--st-color-soft` | `#FBF3E2` | Nền phụ |
| `--color-text-muted` / `--st-color-text-muted` | `#7A5A3A` | Text phụ |

Các biến legacy `--color-*` được giữ để CSS trang hiện tại không bị hỏng. Component mới ưu tiên alias `--st-*`.

### 2.2. Semantic states

| Token | Giá trị ánh xạ | Dùng cho |
|---|---|---|
| `--st-color-success` | `var(--color-green)` | Thao tác thành công |
| `--st-color-error` | `var(--color-red)` | Lỗi/invalid |
| `--st-color-warning-bg` | `var(--color-soft)` | Cảnh báo |
| `--st-color-info-bg` | `var(--color-cream)` | Thông tin trung tính |

Semantic colors là ánh xạ từ palette hiện có, không tạo nhận diện màu mới.

### 2.3. Typography

- Font family: `--font-body` và `--font-heading` cùng trỏ đến `"Be Vietnam Pro", sans-serif`.
- Các trang tải weights 400, 500, 600, 700 và 800.
- `--st-font-regular: 400`, `--st-font-medium: 500`, `--st-font-semibold: 600`, `--st-font-bold: 700`, `--st-font-extrabold: 800`.
- Type scale shared được khai báo trong `:root`; không ghi đè size riêng của Homepage nếu làm thay đổi thiết kế đã duyệt.
- Không dùng Montserrat hoặc Georgia trong UI website.

### 2.4. Spacing, radius, shadow, motion và z-index

Các token đã được khai báo trong `css/style.css`:

- Spacing: `--st-space-1` đến `--st-space-16`.
- Radius: `--st-radius-sm`, `--st-radius-md`, `--st-radius-lg`, `--st-radius-xl`, `--st-radius-modal`, `--st-radius-pill`.
- Shadow: `--st-shadow-soft`, `--st-shadow-card`.
- Motion: `--st-motion-fast`, `--st-motion-base`, `--st-motion-standard`, `--st-motion-emphasis`, `--st-motion-reveal`, `--st-motion-story`; easing `--st-ease-standard`, `--st-ease-enter`.
- Z-index: `--st-z-header`, `--st-z-dropdown`, `--st-z-toast`, `--st-z-modal`.

Các token này áp dụng cho shared component và trang mới. Skin riêng có thể giữ giá trị hiện hữu khi cần bảo toàn Master Reference.

## 3. Button System

### 3.1. Shared classes

| Class | Vai trò |
|---|---|
| `.st-btn` | Base: font, alignment, transition, cursor, focus |
| `.st-btn--primary` | CTA chính: đỏ, chữ kem/trắng; hover vàng |
| `.st-btn--secondary` | Hành động phụ nền kem |
| `.st-btn--outline` | Hành động phụ có viền đỏ |
| `.st-btn--ghost` | Hành động ít ưu tiên |
| `.st-btn--danger` | Hành động phá hủy/xóa |
| `.st-btn--light-on-dark` | CTA sáng trên nền tối |
| `.st-btn--sm`, `--md`, `--lg` | Size 36/44/48px tham chiếu |
| `.st-btn--full` | Full width |

Ví dụ:

```html
<button class="st-btn st-btn--primary st-btn--md" type="button">
  Thêm vào giỏ hàng
</button>
```

### 3.2. State behavior

- Hover: primary chuyển vàng `#FFDE59`, chữ đỏ đậm; chỉ áp dụng trên thiết bị hỗ trợ hover.
- Active: scale nhẹ, không tạo chuyển động mạnh.
- Focus-visible: outline gold rõ ràng.
- Disabled: giảm độ nổi bật, khóa pointer và bỏ transform.
- Loading: giữ nguyên size button; có thể kết hợp `.st-spinner`.

### 3.3. Page-specific skin

Các class `.hero-cta`, `.st-cta__button`, `.detail-add-button`, `.btn`, `.cart-btn`, `.catalog-*` vẫn giữ vai trò skin/layout riêng. Một số markup đã bổ sung `st-btn` base/variant song song class cũ để migration từng bước. Không xóa class cũ khi HTML/JS vẫn tham chiếu.

## 4. Form, Input và Error State

### 4.1. Classes

- `.st-field`: wrapper field.
- `.st-label`: label.
- `.st-input`: input/select/textarea base.
- `.st-input--error` hoặc `aria-invalid="true"`: trạng thái invalid.
- `.st-input--success`: trạng thái hợp lệ khi cần.
- `.st-field-hint`: hướng dẫn phụ.
- `.st-error-message`: thông báo lỗi.

Ví dụ:

```html
<div class="st-field">
  <label class="st-label" for="email">Email</label>
  <input class="st-input" id="email" type="email" aria-describedby="email-error">
  <p class="st-error-message" id="email-error" hidden>Vui lòng nhập email hợp lệ.</p>
</div>
```

### 4.2. Customize budget

`#budget-input` được bổ sung class `.st-input`; logic ngân sách và trạng thái `aria-invalid` giữ nguyên. `.budget-status.is-over` tiếp tục là trạng thái business validation khi tổng lựa chọn vượt ngân sách, không bị đổi thành lỗi cú pháp nhập liệu.

## 5. Toast Notification

### 5.1. Shared API

File `js/shared-ui.js` tạo API:

```js
window.SapTetUI.toast({
  message: "Đã thêm sản phẩm vào giỏ hàng.",
  type: "success", // success | error | warning | info
  duration: 3200
});
```

Có thể gọi dạng chuỗi `window.SapTetUI.toast("Nội dung thông báo")`. `duration: 0` làm toast tồn tại đến khi người dùng đóng; tùy chọn `dismissible: true` thêm nút đóng.

### 5.2. Implementation

- `.st-toast-region` được tạo tự động khi hiển thị toast.
- `.cart-toast` được giữ lại để tương thích với tên class cũ.
- Variants: `.st-toast--success`, `--error`, `--warning`, `--info`.
- Vị trí: bottom-center; max width 420px; mobile có margin hai bên.
- Success/info dùng `role="status"`; error dùng `role="alert"`.
- Toast mới thay thế toast đang hiển thị, tránh chồng nhiều thông báo.

### 5.3. Nơi đã tích hợp

- `products.html` thông qua `js/products-page.js`: thêm combo thành công/thất bại.
- `product-detail.html` thông qua `js/detail.js`: thêm combo thành công/thất bại.

Các inline status cũ được giữ làm fallback khi shared UI API chưa tải được. Không tích hợp toast vào Customize ở thao tác hoàn tất hộp tự phối vì trang này đã có status inline và chuyển hướng sang Cart.

## 6. Modal System

### 6.1. Shared shell

`css/style.css` quản lý shell chung qua các class:

- `.st-modal` (giữ alias `.modal` để tương thích).
- `.st-modal__backdrop` (giữ alias `.modal-backdrop`).
- `.st-modal__dialog` (giữ alias `.modal-box`).
- `.st-modal__header`, `.st-modal__body`, `.st-modal__footer` là slot conventions.
- `.st-modal__close` là close control convention.
- `body.st-modal-open` (giữ alias `body.modal-open`) khóa scroll nền.

### 6.2. Customize migration

`customize.html` giữ các class cũ cho `customize.js` và bổ sung alias `st-modal*`. CSS shell đã được chuyển khỏi `customize.css` vào `style.css`. Các class nội dung như `.modal-head`, `.modal-grid`, `.modal-info`, `.modal-actions`, `.modal-qty` và logic open/close/focus trap trong `customize.js` được giữ lại.

### 6.3. Baseline visual

Shell kế thừa computed appearance cuối cùng của Customize: width tối đa 520px, max-height 92vh, scroll nội bộ, padding 16px 18px 18px, radius 10px, border gold, nền cream; backdrop đỏ nâu trong suốt. Content styles và responsive grid vẫn thuộc Customize.

## 7. Loading State

Shared classes:
- `.st-loading`: wrapper loading.
- `.st-spinner`, `.st-spinner--sm`, `.st-spinner--lg`: spinner.
- `.st-loading__text`: mô tả.
- `.st-skeleton`, `.st-skeleton--text`, `.st-skeleton--title`, `.st-skeleton--image`: skeleton placeholders.

Các class này đã được thêm trong `style.css`, nhưng chưa tự động gắn vào các vùng dữ liệu đang hoạt động. Chỉ áp dụng spinner/skeleton khi có trạng thái loading thực sự, không dùng để thay thế empty/error.

## 8. Empty State và Feedback State

Shared pattern:
- `.st-state` base.
- `.st-state--empty` không có dữ liệu.
- `.st-state--error` có lỗi.
- `.st-state--loading` đang tải.
- `.st-state__icon`, `__title`, `__description`, `__actions` là các slot tùy chọn.

Các alias đã được bổ sung cho empty state ở Customize, Products và Cart; class page-specific (`.empty-state`, `.catalog-empty`, `.cart-empty`) vẫn được giữ để đảm bảo giao diện cũ.

## 9. Motion System và Scrollytelling

### 9.1. Nguyên tắc

Scrollytelling là ngôn ngữ chuyển động xuyên suốt, không có nghĩa mọi phần tử phải animate hoặc mọi trang phải pin. Homepage giữ skin và motion hiện có; các trang còn lại chọn mức reveal/storytelling phù hợp chức năng.

### 9.2. Shared reveal foundation

`js/shared-ui.js` hỗ trợ các hướng reveal qua `IntersectionObserver`:

```html
<section data-reveal="up" data-reveal-delay="1">
  Nội dung được reveal khi đi vào viewport.
</section>
```

Giá trị hỗ trợ: `up`, `fade`, `left`, `right`, `scale`. Stagger sử dụng `data-reveal-delay="1"` đến `"4"`. Khi phần tử đi vào viewport, script thêm `.is-revealed` rồi ngừng observe phần tử đó. Các phần tử render động có thể được đăng ký lại qua `window.SapTetUI.reveal(container)`.

Reveal chỉ được áp dụng cho phần tử được đánh dấu. CSS chỉ đặt trạng thái ẩn sau khi JavaScript khởi tạo thành công; nếu JavaScript không chạy hoặc trình duyệt không hỗ trợ `IntersectionObserver`, nội dung vẫn hiển thị. `prefers-reduced-motion` được tôn trọng.

### 9.3. Subtle parallax và storytelling

Một số lớp trang trí/visual đã được opt-in bằng `data-parallax`, gồm hero của Products, About, Cart và khung ảnh chính của Product Detail. Script cập nhật biến `--st-parallax-y` theo vị trí cuộn, giới hạn biên độ để tránh chuyển động quá mạnh. Parallax chỉ áp dụng cho lớp trang trí/hình ảnh đã chọn, không dịch chuyển toàn bộ nội dung đọc.

Customize tiếp tục giữ summary panel sticky theo layout desktop hiện tại. Không áp dụng scroll hijacking, không tự động pin cả section, không ép tốc độ cuộn. Các sequence sticky/pinned phức tạp hoặc scrub theo tiến trình cuộn chưa thuộc phạm vi Stage 3.1.

### 9.4. Kỹ thuật và nguyên tắc

- Reveal: `IntersectionObserver`, bao gồm phần tử tạo động.
- Parallax nhẹ: `requestAnimationFrame` kết hợp passive scroll listener; không chạy khi reduced motion được bật.
- Sticky: giữ behavior sẵn có của Customize; chỉ bổ sung nơi có lý do nội dung rõ ràng.
- Scrub/pin/timeline phức tạp: chưa triển khai; chỉ cân nhắc GSAP ScrollTrigger sau khi có yêu cầu và đánh giá hiệu năng.
- Không dùng motion để che nội dung hoặc trì hoãn thao tác quan trọng.

## 10. Homepage Visual Language – quy chuẩn kế thừa toàn website

Homepage là **Visual & Interaction Master Reference**. Các trang khác kế thừa cách trình bày và tương tác, không chỉ dùng chung màu và font. Kế thừa có chọn lọc theo vai trò component; không sao chép nguyên layout Homepage.

### 10.1. Visual treatment

- **Red/cream/gold art direction:** dùng gradient đỏ sâu, nền kem ấm và gold highlight theo ngữ cảnh, tránh dùng tất cả màu ở cùng một khu vực.
- **Liquid glass:** dùng cho panel/card cần phân lớp; phối nền bán trong suốt, blur/saturate, viền gold nhẹ, highlight nội viền và shadow nhiều lớp. Không áp glass lên mọi input hoặc vùng đọc dài.
- **Premium surface:** card có radius, border và shadow đồng bộ; nền wine ưu tiên chữ kem và giá vàng nhạt; nền cream ưu tiên chữ đỏ nâu.
- **Section/banner:** ưu tiên background gradient nhiều lớp, radial glow có kiểm soát và phân cấp nội dung rõ. Banner được phép nổi bật hơn vùng nội dung.
- **Typography:** Be Vietnam Pro trên toàn website; phân cấp bằng weight 400–800, size và line-height.

### 10.2. Button, micro-interaction và image treatment

- Shared Button System quản lý variant/size/focus/disabled; page skin có thể tinh chỉnh màu nền hoặc hình thức trong giới hạn Visual Language.
- Hover CTA ưu tiên nâng nhẹ, chuyển màu theo variant và sheen sweep ngắn. Không chạy sheen liên tục.
- Product/image hover dùng zoom nhẹ, shine sweep một lần và shadow/glow vừa phải.
- Card hover dùng lift nhẹ, border gold sáng hơn và shadow tăng; không phóng to quá mức làm xô layout.
- Mobile/touch không phụ thuộc hover để truyền tải thông tin.
- Reduced motion tắt hoặc giản lược hiệu ứng không thiết yếu.

### 10.3. Page adaptation matrix

| Trang | Visual language áp dụng | Đặc thù được giữ |
|---|---|---|
| Home | Master Reference; section reveal dưới hero | Hero artwork, CTA skin, product/card animations và hiệu ứng riêng |
| Products / Hộp quà Tết | Hero gradient/glow, filter glass, product card wine/gold, image shine, CTA sheen | Search, category filter, sort, Add to Cart |
| Customize / Tự thiết kế | Product glass cards, glass panels, gold selection, image shine, quantity controls và modal shell chung | Product selection, budget, box preview, modal content và business logic |
| About / Về Sắp Tết | Editorial storytelling, alternating cream/red sections, glass cards, cinematic image treatment | Cấu trúc câu chuyện và bố cục từng section |
| Product Detail | Product image stage, glass information panel, shine/zoom, premium CTA | Product data, gallery composition và detail-specific ornament |
| Cart | Wine glass summary, cream glass item cards, image shine, gold CTA | Cart data, quantity, remove và checkout flow |
| Voucher | Chưa triển khai | Thiết kế ở task tiếp theo sau khi Quý chốt |

### 10.4. Shared classes for visual treatment

| Class | Công dụng |
|---|---|
| `.st-glass-panel` | Bề mặt liquid glass cho vùng nội dung/panel |
| `.st-glass-panel--cream` | Glass sáng/kem |
| `.st-glass-panel--wine` | Glass đỏ rượu vang, chữ sáng |
| `.st-glass-card` | Card có border/shadow/hover premium |
| `.st-glass-card--cream`, `--wine` | Skin theo nền sáng/tối |
| `.st-image-surface` | Wrapper hình ảnh có zoom và shine hover |
| `.st-btn` + variant | Button base và shine interaction |
| `[data-reveal]` | Scroll reveal theo viewport |
| `[data-parallax]` | Parallax nhẹ trên lớp visual đã chọn |

### 10.5. Những gì không được tự ý thay đổi

- Không thiết kế lại Homepage để đồng bộ các trang khác.
- Không bỏ skin/animation đặc thù đã có nếu chưa có phê duyệt.
- Không phủ liquid glass lên mọi component một cách máy móc.
- Không thêm hình ảnh, glow, parallax hoặc animation gây rối khả năng đọc.
- Không thiết kế Voucher hoặc triển khai motion STT 34 trong Stage 3.1.

## 11. Stage 3.1 – Visual & Interaction Migration

Stage 3.1 áp dụng Homepage Visual Language lên Products, Customize, About, Product Detail và Cart. Các markup tĩnh và động được gắn class/attributes cần thiết; JavaScript gọi lại reveal API sau khi render nội dung động. Homepage giữ vai trò master, chỉ các section dưới hero được thêm reveal chọn lọc.

Các trang vẫn giữ logic nghiệp vụ và class hook phục vụ JavaScript. Một số class legacy được giữ để tương thích; shared visual class được thêm làm lớp kế thừa. Browser visual QA cần nhóm chạy Live Server ở desktop/tablet/mobile trước khi merge.


## Hover Motion – Homepage Reference (Fix 2026-11-30)

- Card hover transitions use the Homepage-style easing `cubic-bezier(.2, .8, .2, 1)` with a 450ms transform duration and 350ms surface/border transitions. Page-specific lift distances and color skins remain intact.
- Image zoom uses an 800ms transition. Shine/highlight uses a reversible transform transition with a short opacity fade, not a one-shot animation that abruptly resets on pointer leave.
- For images inside `.st-glass-card`, the parent card owns the image-hover state. This prevents a nested image `:hover` state from restarting when the card moves.
- Scroll reveal uses independent CSS `translate`/`scale` properties, leaving `transform` available for hover lift and image zoom.
- The legacy Customize `st-product-card-rise` transform animation is disabled for `[data-reveal]` cards because it competed with hover transforms.
- Shared repair sheet: `css/hover-motion.css`, loaded after page-specific CSS on non-Home pages.
- Home's original signature hover rules remain unchanged and continue to be the visual reference.

## Full-card Hover Interaction (Stage 3.1.2)

Các thẻ cần được tương tác như một bề mặt thống nhất sử dụng `.st-hover-card`. Trạng thái hover điều khiển độ nâng, scale nhẹ, viền gold, shadow/glow và một lớp sheen phủ toàn thẻ. Ảnh con có thể zoom nhẹ nhưng không chạy thêm lớp shine độc lập bên trong card, tránh cảm giác phần ảnh bị tách khỏi phần nội dung.

Các phần tử có `data-reveal` phải sử dụng shared reveal dựa trên `opacity` và thuộc tính `translate` độc lập. Không dùng keyframe reveal điều khiển `transform` trên chính card có hover transform.


## Breadcrumb Navigation

- Breadcrumb là thành phần điều hướng phân cấp, đặt ngay dưới header và trước nội dung chính của trang.
- Cấu trúc semantic dùng `<nav aria-label="Đường dẫn trang"><ol>...</ol></nav>`; trang hiện tại dùng `aria-current="page"`.
- Visual theo mẫu About: nền kem, chữ đỏ thương hiệu, dấu phân tách `/` màu gold, trạng thái trang hiện tại đậm hơn.
- Breadcrumb không dùng hiệu ứng lift/shine; hover chỉ đổi màu và gạch chân nhẹ để giữ vai trò điều hướng phụ.
- Products sử dụng cùng pattern với container rộng 1366px và padding responsive 48px / 24px / 16px.

## About Image Hover – Full-frame Treatment

- Các ảnh editorial ở About Hero, “Vì sao là Sắp Tết?” và “Món quà của bạn, câu chuyện của bạn.” tách hover shell và image surface thành **hai phần tử lồng nhau**: phần tử ngoài `.about-media.st-hover-card`, phần tử trong `.about-media__visual.st-image-surface`.
- Phần tử ngoài `.st-hover-card` quản lý trạng thái hover của toàn bộ khung ảnh: lift, viền gold, shadow/glow và lớp sheen phủ toàn khung. Phần tử trong `.st-image-surface` quản lý clipping và zoom ảnh. Shine pseudo-element của image surface con được tắt trong full-card hover để tránh hai lớp ánh sáng chồng nhau.
- **Không đặt `.st-hover-card` và `.st-image-surface` trên cùng một phần tử.** Cả hai đều định nghĩa `::after` cho hiệu ứng shine; dùng chung một phần tử sẽ làm hai bộ thuộc tính hình học (full-frame `inset` và strip `top/left/width/height`) va chạm, khiến sheen bị cắt hoặc hover hiển thị không đều.
- Không gắn hover lift lên toàn bộ section chứa nội dung chữ. Chỉ khung hình ảnh phản hồi để tránh làm người đọc mất ổn định khi rê chuột qua nội dung.
- Giữ reveal của section ở thuộc tính `translate` độc lập; không tạo keyframe `transform` trên cùng khung ảnh.


### Stage 3.1.5 – About hover pseudo-element separation (30/11/2026)

- Corrected the About image markup so `.st-hover-card` (outer hover shell) and `.st-image-surface` (inner image wrapper) are separate nested elements.
- Do not combine both classes on the same element: both systems define `::after`, and their full-frame versus narrow-strip geometry conflicts.
- This correction preserves the Homepage-style parent hover while keeping image zoom inside the frame.

