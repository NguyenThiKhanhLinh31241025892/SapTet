/* SẮP TẾT — Checkout frontend
 * Reads the shared cart. Order creation, voucher validation, shipping quote and VNPay
 * redirect must be connected to backend before production use.
 */
(() => {
  "use strict";
  const $ = (selector) => document.querySelector(selector);
  const money = value => `${new Intl.NumberFormat("vi-VN").format(Number(value) || 0)}đ`;
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[char]));

  function getItems() {
    return typeof window.getCartItems === "function" ? window.getCartItems() : [];
  }

  function renderSummary() {
    const items = getItems();
    const subtotal = items.reduce((sum, line) => sum + Number(line.lineTotal || 0), 0);
    const container = $("#checkout-order-items");
    if (!items.length) {
      container.innerHTML = `<div class="checkout-empty"><p>Giỏ hàng của bạn đang trống.</p><a href="products.html">Khám phá hộp quà →</a></div>`;
      $("#checkout-subtotal").textContent = "0đ";
      $("#checkout-total").textContent = "0đ";
      $("#place-order-btn").disabled = true;
      return;
    }
    container.innerHTML = items.map(({product, quantity, lineTotal}) => `
      <article class="checkout-order-item">
        <div class="checkout-order-item__image"><img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" loading="lazy"><span>${quantity}</span></div>
        <div class="checkout-order-item__info"><strong>${escapeHTML(product.name)}</strong><small>${money(product.price)} / sản phẩm</small></div>
        <b>${money(lineTotal)}</b>
      </article>`).join("");
    $("#checkout-subtotal").textContent = money(subtotal);
    $("#checkout-total").textContent = money(subtotal);
    $("#place-order-btn").disabled = false;
  }

  function setPaymentState() {
    document.querySelectorAll(".payment-option").forEach(option => {
      option.classList.toggle("is-selected", option.querySelector("input").checked);
    });
  }

  function validatePhone(value) {
    return /^[0-9+\s()-]{8,16}$/.test(value.trim());
  }

  $("#apply-voucher-btn").addEventListener("click", () => {
    const code = $("#voucher-code").value.trim();
    $("#voucher-message").textContent = code
      ? "Mã đã được ghi nhận trên giao diện. Cần API voucher để xác thực và tính giảm giá."
      : "Vui lòng nhập mã voucher trước khi áp dụng.";
    $("#voucher-message").classList.toggle("is-error", !code);
  });

  document.querySelectorAll('input[name="paymentMethod"]').forEach(input => input.addEventListener("change", setPaymentState));

  $("#checkout-form").addEventListener("submit", event => {
    event.preventDefault();
    const form = event.currentTarget;
    const message = $("#checkout-submit-message");
    message.classList.remove("is-error");
    if (!getItems().length) {
      message.textContent = "Giỏ hàng đang trống. Hãy quay lại chọn sản phẩm trước khi đặt hàng.";
      message.classList.add("is-error");
      return;
    }
    if (!form.reportValidity()) return;
    if (!validatePhone($("#recipient-phone").value)) {
      $("#recipient-phone").setCustomValidity("Vui lòng nhập số điện thoại hợp lệ.");
      $("#recipient-phone").reportValidity();
      $("#recipient-phone").setCustomValidity("");
      return;
    }
    const payload = {
      recipient: {
        name: $("#recipient-name").value.trim(),
        email: $("#recipient-email").value.trim(),
        phone: $("#recipient-phone").value.trim()
      },
      shipping: {
        province: $("#shipping-province").value.trim(),
        district: $("#shipping-district").value.trim(),
        ward: $("#shipping-ward").value.trim(),
        address: $("#shipping-address").value.trim(),
        note: $("#shipping-note").value.trim()
      },
      voucherCode: $("#voucher-code").value.trim() || null,
      paymentMethod: document.querySelector('input[name="paymentMethod"]:checked').value,
      items: getItems().map(({product, quantity}) => ({productId: product.id, quantity})),
      subtotal: getItems().reduce((sum, line) => sum + line.lineTotal, 0)
    };
    window.SapTetCheckoutDraft = payload;
    message.textContent = payload.paymentMethod === "VNPAY"
      ? "Thông tin hợp lệ. Cần backend tạo giao dịch và trả về URL VNPay trước khi chuyển sang thanh toán."
      : "Thông tin hợp lệ. Cần backend tiếp nhận và tạo đơn hàng COD để hoàn tất đặt hàng.";
  });

  document.addEventListener("DOMContentLoaded", () => {
    renderSummary();
    setPaymentState();
  });
  document.addEventListener("sapTetCartChanged", renderSummary);
  window.addEventListener("storage", renderSummary);
  window.SapTetCheckout = {
    getDraft: () => window.SapTetCheckoutDraft || null,
    refresh: renderSummary
  };
})();
