/* SẮP TẾT — Tra cứu đơn hàng: Customer xem bằng phiên đăng nhập, Guest dùng mã tra cứu. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const money = (n) => `${new Intl.NumberFormat("vi-VN").format(Number(n) || 0)}đ`;
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const GUEST_KEY = "sapTetGuestOrders";
  const params = new URLSearchParams(location.search);
  const result = $("#ot-result"), banner = $("#ot-banner");
  let current = { orderId: null, token: "" };

  function readGuestTokens() {
    try { return JSON.parse(localStorage.getItem(GUEST_KEY) || "{}") || {}; } catch (_) { return {}; }
  }
  function showBanner(text, kind) {
    banner.textContent = text; banner.dataset.kind = kind; banner.hidden = !text;
  }
  const dateText = (v) => {
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? "" : d.toLocaleString("vi-VN");
  };

  function renderItem(i) {
    const contents = Array.isArray(i.contents) && i.contents.length
      ? `<ul class="ot-contents">${i.contents.map((c) => `<li>${escapeHTML(c.name)} × ${c.quantity}</li>`).join("")}</ul>` : "";
    const card = i.card ? `<p class="ot-card-note">Thiệp: ${escapeHTML(i.card.name)} (${money(i.card.price)})${
      i.cardMessage ? `<em>“${escapeHTML(i.cardMessage)}”</em>` : ""}</p>` : "";
    return `<li class="ot-item">
      <img src="${escapeHTML(String(i.image || "").replace(/^\/+/, "") || "images/logo-sap-tet.png")}" alt="" onerror="this.src='images/logo-sap-tet.png'">
      <div><strong>${escapeHTML(i.name)}</strong><span>${money(i.unitPrice)} × ${i.quantity}</span>${contents}${card}</div>
      <b>${money(i.lineTotal)}</b>
    </li>`;
  }

  function renderOrder(o) {
    const subtotal = o.totalAmount - o.shippingFee + o.discountAmount;
    const canPay = o.payment.method === "VNPAY" && o.payment.status === "Chờ thanh toán" && o.status !== "Đã hủy";
    result.innerHTML = `
      <div class="ot-head">
        <div><h2>Đơn ${escapeHTML(o.orderCode)}</h2><span>Đặt lúc ${escapeHTML(dateText(o.orderDate))}</span></div>
        <span class="ot-status">${escapeHTML(o.status)}</span>
      </div>
      <div class="ot-grid">
        <div><h3>Người nhận</h3><p>${escapeHTML(o.recipient.name)}<br>${escapeHTML(o.recipient.phone)}<br>${escapeHTML(o.recipient.address)}</p></div>
        <div><h3>Thanh toán</h3><p>${escapeHTML(o.payment.method)} · ${escapeHTML(o.payment.status)}${o.payment.paidAt ? `<br>Lúc ${escapeHTML(dateText(o.payment.paidAt))}` : ""}</p>
        <h3>Giao hàng</h3><p>${escapeHTML(o.shipping.status || "Đang chuẩn bị")}${o.shipping.trackingCode ? `<br>Mã vận đơn: ${escapeHTML(o.shipping.trackingCode)}` : ""}</p></div>
      </div>
      <ul class="ot-items">${o.items.map(renderItem).join("")}</ul>
      <dl class="ot-totals">
        <div><dt>Tạm tính</dt><dd>${money(subtotal)}</dd></div>
        ${o.discountAmount ? `<div><dt>Giảm giá${o.voucherCode ? ` (${escapeHTML(o.voucherCode)})` : ""}</dt><dd>−${money(o.discountAmount)}</dd></div>` : ""}
        <div><dt>Phí vận chuyển</dt><dd>${money(o.shippingFee)}</dd></div>
        <div class="ot-total"><dt>Tổng thanh toán</dt><dd>${money(o.totalAmount)}</dd></div>
      </dl>
      ${o.note ? `<p class="ot-note">Ghi chú: ${escapeHTML(o.note)}</p>` : ""}
      ${canPay ? '<button type="button" class="ot-btn" id="ot-pay">Thanh toán qua VNPay</button>' : ""}`;
    $("#ot-pay")?.addEventListener("click", payAgain);
  }

  async function payAgain() {
    const button = $("#ot-pay");
    button.disabled = true;
    try {
      await window.SapTetAccount?.refreshSession?.();
      const pay = await window.apiRequest("/payments/vnpay-create", {
        method: "POST", body: { orderId: current.orderId, guestToken: current.token || "" }
      });
      if (!pay || !pay.paymentUrl) throw new Error("Thiếu đường dẫn thanh toán.");
      location.href = pay.paymentUrl;
    } catch (error) {
      showBanner(error.message || "Không mở được cổng thanh toán.", "error");
      button.disabled = false;
    }
  }

  async function loadOrder(orderId, token) {
    result.innerHTML = '<p class="ot-loading">Đang tải đơn hàng...</p>';
    try {
      const query = token ? `?token=${encodeURIComponent(token)}` : "";
      const order = await window.apiRequest(`/orders/${orderId}${query}`);
      renderOrder(order);
    } catch (error) {
      result.innerHTML = `<p class="ot-error">${escapeHTML(error.message || "Không tìm thấy đơn hàng.")}</p>`;
    }
  }

  function parseOrderId(text) {
    const n = Number(String(text || "").replace(/\D/g, ""));
    return Number.isInteger(n) && n > 0 ? n : null;
  }

  $("#ot-lookup").addEventListener("submit", (event) => {
    event.preventDefault();
    const id = parseOrderId($("#ot-order").value);
    if (!id) { showBanner("Vui lòng nhập mã đơn hàng hợp lệ.", "error"); return; }
    const url = new URL(location.href);
    url.search = "";
    url.searchParams.set("orderId", id);
    const token = $("#ot-token").value.trim();
    if (token) url.searchParams.set("token", token);
    location.href = url.href;
  });

  document.addEventListener("DOMContentLoaded", () => {
    const orderId = parseOrderId(params.get("orderId"));
    const status = params.get("vnpay");
    if (status === "success") showBanner("Thanh toán VNPay thành công. Cảm ơn bạn!", "success");
    else if (status) showBanner(params.get("message") || "Thanh toán VNPay chưa thành công. Bạn có thể thanh toán lại bên dưới.", "error");
    else if (params.get("pay") === "failed") showBanner("Đơn hàng đã được tạo nhưng chưa mở được cổng VNPay. Bấm nút thanh toán bên dưới để thử lại.", "error");
    else if (orderId) showBanner("Đặt hàng thành công! Hãy lưu lại mã đơn để tra cứu sau.", "success");

    if (!orderId) { result.innerHTML = '<p class="ot-loading">Nhập mã đơn hàng để xem trạng thái.</p>'; return; }
    const token = params.get("token") || readGuestTokens()[orderId] || "";
    current = { orderId, token };
    if (token) $("#ot-token").value = token;
    $("#ot-order").value = orderId;
    loadOrder(orderId, token);
  });
})();