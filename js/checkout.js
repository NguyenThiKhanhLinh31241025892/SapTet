/* SẮP TẾT — Checkout: đọc giỏ hiện tại, báo phí ship & voucher qua API thật.
 * Chưa có Order/Payment API: không tạo đơn giả, không trừ voucher, không xóa giỏ.
 */
(() => {
  "use strict";
  const $ = s => document.querySelector(s);
  const money = n => `${new Intl.NumberFormat("vi-VN").format(Number(n) || 0)}đ`;
  const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const items = () => (window.getSelectedItems || window.getCartItems)?.() || [];
  const rawCart = () => (window.getSelectedRawCart || window.loadCart)?.() || [];
  const subtotal = () => items().reduce((sum, l) => sum + Number(l.lineTotal || 0), 0);
  const province = $("#shipping-province"), voucher = $("#voucher-code");
  const voucherButton = $("#apply-voucher-btn"), submit = $("#place-order-btn");
  const shipNote = document.createElement("p");
  shipNote.className = "checkout-inline-message"; shipNote.setAttribute("role", "status");
  province.closest("label").append(shipNote);
  const regionList = document.createElement("datalist");
  regionList.id = "checkout-supported-regions"; province.setAttribute("list", regionList.id);
  province.after(regionList);
  let shipping = null, discount = null, shipSeq = 0, voucherSeq = 0;
  let lastCartKey = "", quoteBusy = false, voucherBusy = false;
  function setMessage(el, text, error = false) { el.textContent = text; el.classList.toggle("is-error", error); }
  function renderTotals() {
    const amount = subtotal();
    $("#checkout-subtotal").textContent = money(amount);
    $("#checkout-shipping").textContent = shipping ? money(shipping.fee) : "Chờ xác nhận";
    $("#checkout-discount").textContent = money(discount?.discountAmount || 0);
    $("#checkout-total").textContent = money(Math.max(0, amount + Number(shipping?.fee || 0) - Number(discount?.discountAmount || 0)));
    submit.disabled = !items().length || quoteBusy || voucherBusy || rawCart().length !== items().length;
  }
  function invalidateShipping() { ++shipSeq; shipping = null; quoteBusy = false; setMessage(shipNote, ""); renderTotals(); }
  function invalidateVoucher() { ++voucherSeq; discount = null; voucherBusy = false; voucherButton.disabled = false; renderTotals(); }
  function renderSummary() {
    const lines = items();
    $("#checkout-order-items").innerHTML = lines.length ? lines.map(({ product, quantity, lineTotal }) => `
      <article class="checkout-order-item">
        <div class="checkout-order-item__image"><img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" loading="lazy"><span>${escapeHTML(quantity)}</span></div>
        <div class="checkout-order-item__info"><strong>${escapeHTML(product.name)}</strong><small>${money(product.price)} / sản phẩm</small></div>
        <b>${money(lineTotal)}</b>
      </article>`).join("") : '<div class="checkout-empty"><p>Giỏ hàng của bạn đang trống hoặc chưa tải được dữ liệu.</p><a href="products.html">Khám phá hộp quà →</a></div>';
    const cartKey = JSON.stringify([rawCart(), lines.map(l => [l.product.id, l.quantity, l.lineTotal])]);
    if (cartKey !== lastCartKey) {
      lastCartKey = cartKey; invalidateShipping(); invalidateVoucher();
      if (province.value.trim() && lines.length) void quoteShipping();
      if (voucher.value.trim() && lines.length) void validateVoucher();
    }
    if (rawCart().length !== lines.length) setMessage($("#checkout-submit-message"), "Một số sản phẩm chưa đọc được. Quay lại giỏ hàng để kiểm tra.", true);
    renderTotals();
  }
  async function loadRegions() {
    try {
      const regions = await window.apiRequest("/shipping/regions");
      if (!Array.isArray(regions)) throw new Error("Danh sách khu vực không hợp lệ.");
      for (const region of regions) { const o = document.createElement("option"); o.value = region.province; regionList.append(o); }
    } catch (error) { setMessage(shipNote, error.message || "Chưa tải được khu vực giao hàng.", true); }
  }
  async function quoteShipping() {
    const name = province.value.trim(), amount = subtotal(), seq = ++shipSeq;
    shipping = null;
    if (!name || !items().length) { quoteBusy = false; renderTotals(); return null; }
    quoteBusy = true; setMessage(shipNote, "Đang tính phí giao hàng..."); renderTotals();
    try {
      const data = await window.apiRequest("/shipping/quote", { method: "POST", body: { province: name, subtotal: amount } });
      if (seq !== shipSeq) return null;
      if (!data || !Number.isFinite(Number(data.fee)) || Number(data.fee) < 0) throw new Error("Phí giao hàng không hợp lệ.");
      shipping = data;
      const days = data.estimatedDays;
      setMessage(shipNote, [data.freeShip ? "Miễn phí giao hàng" : `Phí giao hàng: ${money(data.fee)}`, days ? `Dự kiến ${days.min}–${days.max} ngày` : "", data.tetWarning?.message].filter(Boolean).join(" · "));
      return data;
    } catch (error) { if (seq === shipSeq) setMessage(shipNote, error.message || "Không tính được phí giao hàng.", true); return null; }
    finally { if (seq === shipSeq) { quoteBusy = false; renderTotals(); } }
  }
  async function validateVoucher() {
    const code = voucher.value.trim().toUpperCase(), amount = subtotal(), seq = ++voucherSeq;
    discount = null;
    if (!code || !items().length) { voucherBusy = false; voucherButton.disabled = false; renderTotals(); return null; }
    voucherBusy = true; voucherButton.disabled = true; setMessage($("#voucher-message"), "Đang xác thực mã..."); renderTotals();
    try {
      // Chỉ kiểm tra. Không gọi redeem/release, không gửi userId tự khai từ trình duyệt.
      const data = await window.apiRequest("/vouchers/validate", { method: "POST", body: { code, orderAmount: amount } });
      if (seq !== voucherSeq) return null;
      if (!data?.voucher?.code || !Number.isFinite(Number(data.discountAmount)) || Number(data.discountAmount) < 0 || Number(data.discountAmount) > amount) throw new Error("Phản hồi voucher không hợp lệ.");
      discount = data; voucher.value = data.voucher.code;
      setMessage($("#voucher-message"), `Mã ${data.voucher.code}: giảm ${money(data.discountAmount)} (tạm tính).`);
      return data;
    } catch (error) { if (seq === voucherSeq) setMessage($("#voucher-message"), error.message || "Không áp dụng được voucher.", true); return null; }
    finally { if (seq === voucherSeq) { voucherBusy = false; voucherButton.disabled = false; renderTotals(); } }
  }
  function setPaymentState() { document.querySelectorAll(".payment-option").forEach(o => o.classList.toggle("is-selected", o.querySelector("input").checked)); }
  province.addEventListener("input", invalidateShipping);
  province.addEventListener("change", () => void quoteShipping());
  voucher.addEventListener("input", () => { invalidateVoucher(); setMessage($("#voucher-message"), "Bấm Áp dụng để kiểm tra mã."); });
  voucherButton.addEventListener("click", () => void validateVoucher());
  document.querySelectorAll('input[name="paymentMethod"]').forEach(i => i.addEventListener("change", setPaymentState));
  $("#checkout-form").addEventListener("submit", async event => {
    event.preventDefault(); const form = event.currentTarget, message = $("#checkout-submit-message");
    if (!items().length || rawCart().length !== items().length) { setMessage(message, "Kiểm tra lại giỏ hàng trước khi đặt hàng.", true); return; }
    if (!form.reportValidity()) return;
    const phone = $("#recipient-phone");
    if (!/^[0-9+\s()-]{8,16}$/.test(phone.value.trim())) { phone.setCustomValidity("Vui lòng nhập số điện thoại hợp lệ."); phone.reportValidity(); phone.setCustomValidity(""); return; }
    const snapshot = JSON.stringify(rawCart()), amount = subtotal(), enteredProvince = province.value.trim(), enteredVoucher = voucher.value.trim().toUpperCase();
    const quote = await quoteShipping(); if (!quote) { setMessage(message, "Cần xác nhận phí giao hàng trước.", true); return; }
    const applied = enteredVoucher ? await validateVoucher() : null;
    if (enteredVoucher && !applied) { setMessage(message, "Mã giảm giá chưa hợp lệ. Hãy sửa hoặc bỏ mã.", true); return; }
    if (snapshot !== JSON.stringify(rawCart()) || amount !== subtotal() || enteredProvince !== province.value.trim() || (enteredVoucher && voucher.value.trim().toUpperCase() !== enteredVoucher) || !shipping) { setMessage(message, "Thông tin đã thay đổi. Vui lòng kiểm tra và thử lại.", true); return; }
    if (!form.reportValidity()) return;
    const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked').value;
    const payload = {
      recipient: {
        name: $("#recipient-name").value.trim(),
        email: $("#recipient-email").value.trim(),
        phone: phone.value.trim()
      },
      shipping: {
        province: quote.province,
        district: $("#shipping-district").value.trim(),
        ward: $("#shipping-ward").value.trim(),
        address: $("#shipping-address").value.trim(),
        note: $("#shipping-note").value.trim()
      },
      items: JSON.parse(snapshot),
      voucherCode: applied?.voucher.code || null,
      paymentMethod
    };

    submit.disabled = true;
    setMessage(message, "Đang tạo đơn hàng...");
    try {
      const token = (() => { try { return localStorage.getItem("sapTetToken"); } catch (_) { return null; } })();
      const res = await window.apiRequest("/orders", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: payload
      });
      const order = res?.data || res;

      try {
        const recent = JSON.parse(localStorage.getItem("sapTetRecentOrders") || "[]");
        recent.unshift({
          orderId: order.orderId,
          orderCode: order.orderCode,
          guestLookupToken: order.guestLookupToken || null,
          totalAmount: order.totalAmount,
          createdAt: new Date().toISOString()
        });
        localStorage.setItem("sapTetRecentOrders", JSON.stringify(recent.slice(0, 20)));
        if (applied?.voucher?.code) localStorage.removeItem("sapTetVoucher");
      } catch (_) { }

      if (typeof window.removeOrderedItems === "function") {
        window.removeOrderedItems(payload.items);
      } else if (typeof window.clearCart === "function") {
        window.clearCart();
      }
      if (paymentMethod === "VNPAY") {
        setMessage(message, `Đã tạo đơn ${order.orderCode}. Đang chuyển sang cổng thanh toán VNPay...`);
        const payRes = await window.apiRequest("/payments/vnpay-create", {
          method: "POST",
          headers: {
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(order.guestLookupToken ? { "X-Order-Token": order.guestLookupToken } : {})
          },
          body: {
            orderId: order.orderId,
            guestToken: order.guestLookupToken || ""
          }
        });
       const paymentUrl = payRes?.data?.paymentUrl || payRes?.paymentUrl;
        if (!paymentUrl) throw new Error("Không nhận được đường dẫn cổng thanh toán VNPay.");
        window.location.href = paymentUrl;
        return;
      }
      setMessage(
        message,
        order.guestLookupToken
          ? `Đặt hàng thành công! Mã đơn: ${order.orderCode}. Mã tra cứu khách: ${order.guestLookupToken}`
          : `Đặt hàng thành công! Mã đơn của bạn là ${order.orderCode}.`
      );
      renderSummary();
    } catch (error) {
      setMessage(message, error.message || "Không thể tạo đơn hàng. Vui lòng thử lại.", true);
    } finally {
      renderTotals();
    }
  });
  document.addEventListener("DOMContentLoaded", async () => {
    try { voucher.value = localStorage.getItem("sapTetVoucher") || ""; } catch (_) { }
    renderSummary(); setPaymentState(); void loadRegions();
    // Dùng phiên thật để gợi ý, không khóa Guest Checkout và không ghi đè dữ liệu đang nhập.
    const user = await window.SapTetAccount?.refreshSession();
    if (user?.role === "customer") {
      if (!$("#recipient-name").value) $("#recipient-name").value = user.fullName || "";
      if (!$("#recipient-email").value) $("#recipient-email").value = user.email || "";
    }
    // Hiển thị thông báo kết quả khi cổng thanh toán VNPay redirect về checkout.html
    const urlParams = new URLSearchParams(window.location.search);
    const vnpStatus = urlParams.get("vnpay");
    if (vnpStatus) {
      const vnpMsg = urlParams.get("message") || (vnpStatus === "success"
        ? "Thanh toán VNPay thành công!"
        : "Thanh toán VNPay thất bại hoặc đã hủy.");
      setMessage($("#checkout-submit-message"), vnpMsg, vnpStatus !== "success");
      window.history.replaceState({}, document.title, window.location.pathname);
    }
  });
  document.addEventListener("sapTetCartChanged", renderSummary);
  window.addEventListener("storage", event => { if (event.key === null || event.key === "sapTetCart") renderSummary(); });
  window.SapTetCheckout = { getDraft: () => window.SapTetCheckoutDraft || null, refresh: renderSummary };
})();