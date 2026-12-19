/* SẮP TẾT — Checkout: chỉ đặt các dòng giỏ đã tick, báo phí ship/voucher, tạo đơn COD hoặc VNPay.
 * Giá và phí ship do server tính lại; FE chỉ gửi mã, số lượng, tỉnh, voucher. */
(() => {
  "use strict";
  const $ = (s) => document.querySelector(s);
  const money = (n) => `${new Intl.NumberFormat("vi-VN").format(Number(n) || 0)}đ`;
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  const DRAFT_KEY = "sapTetCheckoutDraft";   // lưu nháp trong phiên
  const GUEST_KEY = "sapTetGuestOrders";      // { orderId: token tra cứu } cho Guest
  const VOUCHER_KEY = "sapTetVoucher";
  const DRAFT_FIELDS = ["#recipient-name", "#recipient-email", "#recipient-phone", "#shipping-province",
    "#shipping-ward", "#shipping-address", "#shipping-note"];

  const items = () => (window.getSelectedItems || window.getCartItems)?.() || [];
  const rawCart = () => (window.getSelectedRawCart || window.loadCart)?.() || [];
  const subtotal = () => items().reduce((sum, l) => sum + Number(l.lineTotal || 0), 0);

  const form = $("#checkout-form");
  const province = $("#shipping-province");
  const voucher = $("#voucher-code");
  const voucherButton = $("#apply-voucher-btn");
  const submit = $("#place-order-btn");
  const submitMessage = $("#checkout-submit-message");
  const shipNote = document.createElement("p");
  shipNote.className = "checkout-inline-message";
  shipNote.setAttribute("role", "status");
  province.closest("label").append(shipNote);
  const regionList = document.createElement("datalist");
  regionList.id = "checkout-supported-regions";
  province.setAttribute("list", regionList.id);
  province.after(regionList);

  const ward = $("#shipping-ward");
  const wardList = document.createElement("datalist");
  wardList.id = "checkout-ward-list";
  ward.setAttribute("list", wardList.id);
  ward.after(wardList);

  const GEO = "https://provinces.open-api.vn/api/v2";

  const norm = s => String(s || "").toLowerCase().replace(/đ/g, "d")
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/\b(tinh|thanh pho|tp)\b/g, "")
    .replace(/[^a-z0-9]/g, "");

  let geoProvinces = null;
  let wardSeq = 0;

  async function loadWards() {
    const seq = ++wardSeq;
    wardList.replaceChildren();

    const key = norm(province.value);
    if (!key) return;

    try {
      if (!geoProvinces) {
        const r = await fetch(`${GEO}/p/`);
        if (!r.ok) throw new Error("geo");
        geoProvinces = await r.json();
      }

      const p = geoProvinces.find(x => norm(x.name) === key);
      if (!p) return;

      const r2 = await fetch(`${GEO}/p/${p.code}?depth=2`);
      if (!r2.ok) throw new Error("geo");

      const data = await r2.json();
      if (seq !== wardSeq) return;

      for (const w of data.wards || []) {
        const o = document.createElement("option");
        o.value = w.name;
        wardList.append(o);
      }
    } catch (_) {
      // API lỗi thì khách vẫn có thể tự nhập
    }
  }

  province.addEventListener("change", () => {
    ward.value = "";
    void loadWards();
  });


  let shipping = null, discount = null;
  let shipSeq = 0, voucherSeq = 0;
  let lastCartKey = "", quoteBusy = false, voucherBusy = false, submitting = false;

  function setMessage(el, text, error = false) {
    el.textContent = text;
    el.classList.toggle("is-error", error);
  }

  /* ===== Nháp trong phiên + token Guest ===== */
  function saveDraft() {
    try {
      const d = {};
      DRAFT_FIELDS.forEach((s) => { d[s] = $(s).value; });
      d.payment = document.querySelector('input[name="paymentMethod"]:checked')?.value || "COD";
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify(d));
    } catch (_) { /* bỏ qua */ }
  }
  function restoreDraft() {
    try {
      const d = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null");
      if (!d) return;
      DRAFT_FIELDS.forEach((s) => { if (d[s] && !$(s).value) $(s).value = d[s]; });
      if (["COD", "VNPAY"].includes(d.payment)) {
        const radio = document.querySelector(`input[name="paymentMethod"][value="${d.payment}"]`);
        if (radio) radio.checked = true;
      }
    } catch (_) { /* bỏ qua */ }
  }
  function readGuestTokens() {
    try { return JSON.parse(localStorage.getItem(GUEST_KEY) || "{}") || {}; } catch (_) { return {}; }
  }
  function rememberGuestToken(order) {
    if (!order || !order.guestLookupToken) return;
    const all = readGuestTokens();
    all[order.orderId] = order.guestLookupToken;
    const keys = Object.keys(all);
    if (keys.length > 20) delete all[keys[0]];
    try { localStorage.setItem(GUEST_KEY, JSON.stringify(all)); } catch (_) { /* bỏ qua */ }
  }

  /* ===== Hiển thị tổng tiền ===== */
  function renderTotals() {
    const amount = subtotal();
    $("#checkout-subtotal").textContent = money(amount);
    $("#checkout-shipping").textContent = shipping ? money(shipping.fee) : "Chờ xác nhận";
    $("#checkout-discount").textContent = money(discount?.discountAmount || 0);
    $("#checkout-total").textContent = money(Math.max(0, amount + Number(shipping?.fee || 0) - Number(discount?.discountAmount || 0)));
    submit.disabled = !items().length || quoteBusy || voucherBusy || submitting || rawCart().length !== items().length;
  }
  function invalidateShipping() { ++shipSeq; shipping = null; quoteBusy = false; setMessage(shipNote, ""); renderTotals(); }
  function invalidateVoucher() { ++voucherSeq; discount = null; voucherBusy = false; voucherButton.disabled = false; renderTotals(); }

  function renderSummary() {
    const lines = items();
    $("#checkout-order-items").innerHTML = lines.length ? lines.map(({ product, quantity, lineTotal }) => `
      <article class="checkout-order-item">
        <div class="checkout-order-item__image"><img src="${escapeHTML(product.image)}" alt="${escapeHTML(product.name)}" loading="lazy"><span>${escapeHTML(quantity)}</span></div>
        <div class="checkout-order-item__info"><strong>${escapeHTML(product.name)}</strong><small>${money(product.price)} / sản phẩm${product.customCard ? ` · kèm thiệp ${escapeHTML(product.customCard.name)}` : ""}</small></div>
        <b>${money(lineTotal)}</b>
      </article>`).join("") : '<div class="checkout-empty"><p>Chưa có sản phẩm nào được chọn để thanh toán.</p><a href="cart.html">← Quay lại giỏ hàng</a></div>';
    const cartKey = JSON.stringify([rawCart(), lines.map((l) => [l.product.id, l.quantity, l.lineTotal])]);
    if (cartKey !== lastCartKey) {
      lastCartKey = cartKey; invalidateShipping(); invalidateVoucher();
      if (province.value.trim() && lines.length) void quoteShipping();
      if (voucher.value.trim() && lines.length) void validateVoucher();
    }
    if (rawCart().length !== lines.length) setMessage(submitMessage, "Một số sản phẩm chưa đọc được. Quay lại giỏ hàng để kiểm tra.", true);
    renderTotals();
  }

  /* ===== Phí ship và voucher (báo giá để khách xem trước) ===== */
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
      setMessage(shipNote, [data.freeShip ? "Miễn phí giao hàng" : `Phí giao hàng: ${money(data.fee)}`,
      days ? `Dự kiến ${days.min}–${days.max} ngày` : "", data.tetWarning?.message].filter(Boolean).join(" · "));
      return data;
    } catch (error) {
      if (seq === shipSeq) setMessage(shipNote, error.message || "Không tính được phí giao hàng.", true);
      return null;
    } finally { if (seq === shipSeq) { quoteBusy = false; renderTotals(); } }
  }
  async function validateVoucher() {
    const code = voucher.value.trim().toUpperCase(), amount = subtotal(), seq = ++voucherSeq;
    discount = null;
    if (!code || !items().length) { voucherBusy = false; voucherButton.disabled = false; renderTotals(); return null; }
    voucherBusy = true; voucherButton.disabled = true; setMessage($("#voucher-message"), "Đang xác thực mã..."); renderTotals();
    try {
      const data = await window.apiRequest("/vouchers/validate", { method: "POST", body: { code, orderAmount: amount } });
      if (seq !== voucherSeq) return null;
      if (!data?.voucher?.code || !Number.isFinite(Number(data.discountAmount)) || Number(data.discountAmount) < 0 || Number(data.discountAmount) > amount) throw new Error("Phản hồi voucher không hợp lệ.");
      discount = data; voucher.value = data.voucher.code;
      setMessage($("#voucher-message"), `Mã ${data.voucher.code}: giảm ${money(data.discountAmount)} (tạm tính).`);
      return data;
    } catch (error) {
      if (seq === voucherSeq) setMessage($("#voucher-message"), error.message || "Không áp dụng được voucher.", true);
      return null;
    } finally { if (seq === voucherSeq) { voucherBusy = false; voucherButton.disabled = false; renderTotals(); } }
  }
  function setPaymentState() {
    document.querySelectorAll(".payment-option").forEach((o) => o.classList.toggle("is-selected", o.querySelector("input").checked));
  }

  /* ===== Tạo đơn ===== */
  // Chuyển dòng giỏ thô (đã tick) sang định dạng server hiểu (pricing.js)
  function buildOrderItems() {
    const productById = new Map(items().map((l) => [l.product.id, l.product]));
    return rawCart().map((line) => {
      if (line.type === "custom") {
        const out = {
          type: "custom", boxId: line.boxId, quantity: line.quantity,
          items: line.items.map((i) => ({ id: i.id, quantity: i.quantity }))
        };
        if (line.cardId) { out.cardId = line.cardId; if (line.cardMessage) out.cardMessage = line.cardMessage; }
        return out;
      }
      const p = productById.get(line.id);
      return { id: line.id, type: p && p.isCombo ? "combo" : "product", quantity: line.quantity };
    });
  }
  function trackingUrl(order, extra = {}) {
    const url = new URL("order-tracking.html", location.href);
    url.searchParams.set("orderId", order.orderId);
    // Fragment không gửi lên web server; trang tra cứu sẽ đọc và xoá ngay.
    if (order.guestLookupToken) url.hash = new URLSearchParams({ token: order.guestLookupToken }).toString();
    url.searchParams.set("created", "1");
    Object.entries(extra).forEach(([k, v]) => url.searchParams.set(k, v));
    return url.href;
  }

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (submitting) return;
    if (!items().length || rawCart().length !== items().length) { setMessage(submitMessage, "Kiểm tra lại giỏ hàng trước khi đặt hàng.", true); return; }
    if (!form.reportValidity()) return;
    const phone = $("#recipient-phone");
    if (!/^[0-9+\s()-]{8,16}$/.test(phone.value.trim())) {
      phone.setCustomValidity("Vui lòng nhập số điện thoại hợp lệ."); phone.reportValidity(); phone.setCustomValidity(""); return;
    }
    const snapshot = JSON.stringify(rawCart()), amount = subtotal();
    const enteredProvince = province.value.trim(), enteredVoucher = voucher.value.trim().toUpperCase();
    submitting = true; renderTotals(); setMessage(submitMessage, "Đang tạo đơn hàng...");
    let order = null;
    try {
      const quote = await quoteShipping();
      if (!quote) throw new Error("Cần xác nhận phí giao hàng trước (kiểm tra lại tỉnh/thành).");
      let applied = null;
      if (enteredVoucher) {
        applied = await validateVoucher();
        if (!applied) throw new Error("Mã giảm giá chưa hợp lệ. Hãy sửa hoặc bỏ mã.");
      }
      if (snapshot !== JSON.stringify(rawCart()) || amount !== subtotal() || enteredProvince !== province.value.trim()) {
        throw new Error("Thông tin đã thay đổi. Vui lòng kiểm tra và thử lại.");
      }
      const paymentMethod = document.querySelector('input[name="paymentMethod"]:checked').value;
      await window.SapTetAccount?.refreshSession?.(); // lấy CSRF token nếu đã đăng nhập
      order = await window.apiRequest("/orders", {
        method: "POST",
        body: {
          recipient: { name: $("#recipient-name").value.trim(), email: $("#recipient-email").value.trim(), phone: phone.value.trim() },
          shipping: {
            province: quote.province, district: "", ward: $("#shipping-ward").value.trim(),
            address: $("#shipping-address").value.trim(), note: $("#shipping-note").value.trim()
          },
          paymentMethod,
          voucherCode: applied ? applied.voucher.code : null,
          items: buildOrderItems()
        }
      });
      // Đơn đã tạo: lưu token Guest, xóa các dòng đã đặt khỏi giỏ, xóa nháp và mã voucher
      rememberGuestToken(order);
      window.removeSelectedFromCart?.();
      try { localStorage.removeItem(VOUCHER_KEY); sessionStorage.removeItem(DRAFT_KEY); } catch (_) { /* bỏ qua */ }

      if (paymentMethod === "VNPAY") {
        try {
          const pay = await window.apiRequest("/payments/vnpay-create", {
            method: "POST", body: { orderId: order.orderId, guestToken: order.guestLookupToken || "" }
          });
          if (!pay || !pay.paymentUrl) throw new Error("Thiếu đường dẫn thanh toán.");
          setMessage(submitMessage, `Đã tạo đơn ${order.orderCode}. Đang chuyển tới cổng VNPay...`);
          location.href = pay.paymentUrl;
        } catch (_) {
          location.href = trackingUrl(order, { pay: "failed" }); // đơn đã có, cho thanh toán lại ở trang tra cứu
        }
        return;
      }
      setMessage(submitMessage, `Đặt hàng thành công. Mã đơn ${order.orderCode}.`);
      location.href = trackingUrl(order);
    } catch (error) {
      if (order) { location.href = trackingUrl(order); return; } // đã tạo đơn thì không cho đặt lại
      setMessage(submitMessage, error.message || "Không đặt được hàng. Hãy thử lại.", true);
      submitting = false; renderTotals();
    }
  });

  // VNPay chuyển về checkout.html?vnpay=...: đưa sang trang tra cứu đơn
  function handleVnpayReturn() {
    const p = new URLSearchParams(location.search);
    const status = p.get("vnpay");
    if (!status) return false;
    const orderId = p.get("orderId");
    const url = new URL("order-tracking.html", location.href);
    if (orderId) {
      url.searchParams.set("orderId", orderId);
      const token = readGuestTokens()[orderId];
      if (token) url.hash = new URLSearchParams({ token }).toString();
    }
    url.searchParams.set("vnpay", status);
    if (p.get("message")) url.searchParams.set("message", p.get("message"));
    location.replace(url.href);
    return true;
  }

  province.addEventListener("input", invalidateShipping);
  province.addEventListener("change", () => void quoteShipping());
  voucher.addEventListener("input", () => { invalidateVoucher(); setMessage($("#voucher-message"), "Bấm Áp dụng để kiểm tra mã."); });
  voucherButton.addEventListener("click", () => void validateVoucher());
  document.querySelectorAll('input[name="paymentMethod"]').forEach((i) => i.addEventListener("change", () => { setPaymentState(); saveDraft(); }));
  DRAFT_FIELDS.forEach((s) => $(s).addEventListener("input", saveDraft));

  document.addEventListener("DOMContentLoaded", async () => {
    if (handleVnpayReturn()) return;
    try { voucher.value = localStorage.getItem(VOUCHER_KEY) || ""; } catch (_) { /* bỏ qua */ }
    restoreDraft();
renderSummary();
setPaymentState();
void loadRegions();

if (province.value.trim()) void loadWards();
    if (province.value.trim() && items().length) void quoteShipping();
    // Dùng phiên thật để gợi ý, không khóa Guest Checkout và không ghi đè dữ liệu đang nhập
    const user = await window.SapTetAccount?.refreshSession();
    if (user?.role && String(user.role).toLowerCase() !== "admin") {
      if (!$("#recipient-name").value) $("#recipient-name").value = user.fullName || user.name || "";
      if (!$("#recipient-email").value) $("#recipient-email").value = user.email || "";
    }
  });
  document.addEventListener("sapTetCartChanged", renderSummary);
  window.addEventListener("storage", (event) => { if (event.key === null || event.key === "sapTetCart") renderSummary(); });
  window.SapTetCheckout = { refresh: renderSummary };
})();