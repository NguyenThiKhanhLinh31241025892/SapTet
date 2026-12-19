/* SẮP TẾT — Tra cứu đơn hàng: Customer xem bằng phiên đăng nhập, Guest dùng mã tra cứu. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const money = (n) => `${new Intl.NumberFormat("vi-VN").format(Number(n) || 0)}đ`;
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const GUEST_KEY = "sapTetGuestOrders";
  const params = new URLSearchParams(location.search);
  const fragment = new URLSearchParams(location.hash.slice(1));
  const incomingToken = fragment.get("token") || params.get("token") || "";
  // Không giữ mã bí mật trên thanh địa chỉ hoặc gửi đi trong Referer.
  if (params.has("token") || fragment.has("token")) {
    const cleanUrl = new URL(location.href);
    cleanUrl.searchParams.delete("token");
    if (fragment.has("token")) cleanUrl.hash = "";
    history.replaceState(null, "", cleanUrl.href);
  }
  const result = $("#ot-result"), banner = $("#ot-banner");
  const orderInput = $("#ot-order"), tokenInput = $("#ot-token"), submitButton = $("#ot-submit"), copyButton = $("#ot-copy");
  let current = { orderId: null, token: "" };
  let sequence = 0;

  function readGuestTokens() {
    const all = {};
    for (const storageName of ["localStorage", "sessionStorage"]) {
      try {
        Object.assign(all, JSON.parse(window[storageName].getItem(GUEST_KEY) || "{}") || {});
      } catch (_) { /* trình duyệt có thể chặn Web Storage */ }
    }
    return all;
  }

  function rememberToken(orderId, token) {
    if (!token) return;
    try {
      const saved = JSON.parse(sessionStorage.getItem(GUEST_KEY) || "{}") || {};
      saved[orderId] = token;
      sessionStorage.setItem(GUEST_KEY, JSON.stringify(saved));
    } catch (_) { /* vẫn cho xem và sao chép mã trong trang */ }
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

  function parseOrderId(text) {
    const match = /^(?:ST-)?(\d+)$/i.exec(String(text || "").trim());
    if (!match) return null;
    const n = Number(match[1]);
    return Number.isSafeInteger(n) && n > 0 ? n : null;
  }

  async function loadOrder(orderId, token, context = {}) {
    const call = ++sequence;
    current = { orderId, token };
    result.hidden = false;
    result.innerHTML = '<p class="ot-loading">Đang tải đơn hàng...</p>';
    submitButton.disabled = true;
    copyButton.hidden = true;
    showBanner("", "");
    try {
      const order = await window.apiRequest(`/orders/${orderId}`, { orderToken: token });
      if (call !== sequence) return;
      renderOrder(order);
      if (token) {
        // Giữ mã tra cứu trong phiên trình duyệt sau khi API trả về đơn hợp lệ.
        rememberToken(orderId, token);
        tokenInput.value = token;
        copyButton.hidden = false;
      }
      if (context.vnpay === "success" && ["Đã thanh toán", "Thành công"].includes(order.payment.status)) {
        showBanner("Thanh toán VNPay thành công. Cảm ơn bạn!", "success");
      } else if (context.vnpay && order.payment.status === "Chờ thanh toán") {
        showBanner("Thanh toán VNPay chưa hoàn tất. Bạn có thể thanh toán lại bên dưới.", "error");
      } else if (context.vnpay && order.status === "Đã hủy") {
        showBanner("Giao dịch không thành công và đơn hàng đã bị hủy.", "error");
      } else if (context.pay === "failed" && order.payment.status === "Chờ thanh toán") {
        showBanner("Đơn hàng đã được tạo nhưng chưa mở được cổng VNPay. Bạn có thể thử lại.", "error");
      } else if (context.created === "1") {
        showBanner("Đặt hàng thành công! Hãy lưu mã đơn và mã tra cứu (nếu có).", "success");
      }
      orderInput.value = order.orderCode;
    } catch (error) {
      if (call !== sequence) return;
      const message = [401, 403, 404].includes(error.status)
        ? "Không thể truy cập đơn hàng. Hãy kiểm tra mã đơn, đăng nhập đúng tài khoản hoặc nhập mã tra cứu còn hiệu lực."
        : (error.message || "Không thể tải đơn hàng.");
      result.innerHTML = `<p class="ot-error">${escapeHTML(message)}</p>`;
    } finally {
      if (call === sequence) submitButton.disabled = false;
    }
  }

  function lookup(orderId, rawToken, context = {}) {
    const token = String(rawToken || "").trim().toLowerCase();
    if (token && !/^[a-f0-9]{64}$/.test(token)) {
      result.hidden = true;
      copyButton.hidden = true;
      showBanner("Mã tra cứu không hợp lệ. Vui lòng dán đầy đủ mã được cấp khi đặt hàng.", "error");
      return;
    }
    loadOrder(orderId, token, context);
  }

  $("#ot-lookup").addEventListener("submit", (event) => {
    event.preventDefault();
    const id = parseOrderId(orderInput.value);
    if (!id) {
      result.hidden = true;
      copyButton.hidden = true;
      showBanner("Vui lòng nhập mã đơn hàng hợp lệ.", "error");
      return;
    }
    const token = tokenInput.value.trim() || readGuestTokens()[id] || "";
    const url = new URL(location.href);
    url.search = "";
    url.hash = "";
    url.searchParams.set("orderId", id);
    history.replaceState(null, "", url.href);
    lookup(id, token);
  });

  orderInput.addEventListener("change", () => {
    const id = parseOrderId(orderInput.value);
    // Khi tra cứu đơn khác, không mang mã của đơn vừa xem sang.
    if (id !== current.orderId && tokenInput.value === current.token) {
      tokenInput.value = readGuestTokens()[id] || "";
    }
  });

  copyButton.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(current.token);
      showBanner("Đã sao chép mã tra cứu. Hãy giữ mã này riêng tư.", "success");
    } catch (_) {
      tokenInput.focus();
      tokenInput.select();
      showBanner("Hãy sao chép mã tra cứu đang được chọn.", "success");
    }
  });

  document.addEventListener("DOMContentLoaded", () => {
    const orderId = parseOrderId(params.get("orderId"));
    if (!orderId) return;
    const token = incomingToken || readGuestTokens()[orderId] || "";
    orderInput.value = `ST-${String(orderId).padStart(6, "0")}`;
    tokenInput.value = token;
    lookup(orderId, token, {
      vnpay: params.get("vnpay"), pay: params.get("pay"), created: params.get("created")
    });
  });
})();
