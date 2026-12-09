// js/pricing-api.js - Hỏi SERVER giá hộp tự phối / giá giỏ hàng (Task 42)
// Nạp SAU js/api-config.js và js/api-client.js:
//   <script src="js/api-config.js"></script>
//   <script src="js/api-client.js"></script>
//   <script src="js/pricing-api.js"></script>
//
// Quy tắc: FE chỉ gửi MÃ + SỐ LƯỢNG. Số tiền hiển thị lấy từ kết quả server trả về.
// Giá tính tạm ở FE (để phản hồi tức thì) chỉ là gợi ý; khi có kết quả server thì thay bằng giá server.
(function () {
  "use strict";

  // Cắt selection của customize.js thành đúng thứ server cần (không gửi giá)
  function toBoxPayload(selection, card, quantity) {
    return {
      boxId: selection.box ? selection.box.id : null,
      items: (selection.items || []).map((line) => ({ id: line.id, quantity: line.quantity })),
      cardId: card && card.id ? card.id : undefined,
      cardMessage: card && card.message ? card.message : undefined,
      quantity: quantity || 1
    };
  }

  // Giá 1 hộp tự phối  -> POST /api/custom-box/quote
  // card = { id: "TH-001", message: "Chúc mừng năm mới" } (tùy chọn)
  async function quoteCustomBox(selection, card, quantity) {
    return window.apiRequest("/custom-box/quote", {
      method: "POST",
      body: toBoxPayload(selection, card, quantity)
    });
  }

  // Giá cả giỏ (+ voucher + ship) -> POST /api/pricing/quote
  // lines: [{ type:"custom", boxId, items:[{id,quantity}], cardId?, cardMessage?, quantity }
  //         { type:"combo"|"product", id, quantity }]
  // options: { voucherCode?, province?, deliveryDate? }
  async function quoteCart(lines, options) {
    return window.apiRequest("/pricing/quote", {
      method: "POST",
      body: Object.assign({ items: lines }, options || {})
    });
  }

  // Gọi chậm lại (debounce) để không bắn API mỗi lần bấm +/-
  function debounce(fn, wait) {
    let timer;
    return function (...args) {
      clearTimeout(timer);
      return new Promise((resolve, reject) => {
        timer = setTimeout(() => fn.apply(this, args).then(resolve, reject), wait);
      });
    };
  }

  window.SapTetPricing = Object.freeze({
    quoteCustomBox,
    quoteCart,
    quoteCustomBoxDebounced: debounce(quoteCustomBox, 300),
    toBoxPayload
  });
})();
