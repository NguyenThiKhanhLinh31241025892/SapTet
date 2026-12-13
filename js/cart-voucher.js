// Voucher ở trang giỏ hàng: nhập mã, gọi API kiểm tra, hiện số tiền giảm.
// Chỉ dùng trong cart.html. Sử dụng API_CONFIG và apiRequest dùng chung.
// Thứ tự nạp: data/products.js -> ... -> js/cart.js -> js/cart-page.js -> js/cart-voucher.js
// File này chỉ KIỂM TRA mã (POST /api/vouchers/validate), chưa trừ lượt dùng.
// Việc trừ lượt dùng (redeem) làm ở bước đặt hàng sau khi đơn được tạo.
"use strict";

(function () {
  // Chỉ lưu MÃ voucher; số tiền giảm luôn được tính lại từ API theo giỏ hiện tại.
  const VOUCHER_KEY = "sapTetVoucher";
  const CART_KEY = window.SAP_TET_CART_KEY || "sapTetCart";

  const form = document.querySelector("#voucher-form");
  const input = document.querySelector("#voucher-input");
  const applyButton = document.querySelector("#voucher-apply");
  const message = document.querySelector("#voucher-message");
  const removeButton = document.querySelector("#voucher-remove");
  const discountRow = document.querySelector("#summary-discount-row");
  const discountLabel = document.querySelector("#summary-discount-label");
  const discountValue = document.querySelector("#summary-discount");
  const finalRow = document.querySelector("#summary-final-row");
  const finalValue = document.querySelector("#summary-final");

  if (!form || !input || !applyButton || !message || !removeButton ||
      !discountRow || !discountLabel || !discountValue || !finalRow || !finalValue) {
    console.error("Thiếu phần tử Voucher trong cart.html: kiểm tra lại các id #voucher-*, #summary-discount-*, #summary-final-*");
    return;
  }

  let requestId = 0; // chỉ nhận kết quả của lần gọi mới nhất

  // 50000 -> "50.000đ" (cùng kiểu hiển thị với phần còn lại của trang)
  function formatMoney(amount) {
    return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
  }

  // ---------- Lưu mã đã áp dụng ----------

  function loadSavedCode() {
    try {
      return localStorage.getItem(VOUCHER_KEY) || "";
    } catch (error) {
      return "";
    }
  }

  function saveCode(code) {
    try {
      localStorage.setItem(VOUCHER_KEY, code);
    } catch (error) {
      console.warn("Không lưu được mã voucher:", error);
    }
  }

  function clearCode() {
    try {
      localStorage.removeItem(VOUCHER_KEY);
    } catch (error) {
      console.warn("Không xóa được mã voucher:", error);
    }
  }

  // ---------- Hiển thị ----------

  function showMessage(text, state) {
    message.textContent = text;
    message.dataset.state = state;
    message.hidden = !text;
  }

  function setBusy(isBusy) {
    applyButton.disabled = isBusy;
    applyButton.textContent = isBusy ? "Đang kiểm tra..." : "Áp dụng";
  }

  function renderApplied(data) {
    discountLabel.textContent = `Giảm giá (${data.voucher.code})`;
    discountValue.textContent = `−${formatMoney(data.discountAmount)}`;
    finalValue.textContent = formatMoney(data.finalAmount);
    discountRow.hidden = false;
    finalRow.hidden = false;
    removeButton.hidden = false;
    input.value = data.voucher.code;
  }

  function renderCleared() {
    discountRow.hidden = true;
    finalRow.hidden = true;
    removeButton.hidden = true;
  }

  // ---------- Gọi API kiểm tra mã ----------

  async function checkVoucher(code) {
    const currentRequest = ++requestId;
        const orderAmount = typeof getSelectedTotal === "function"
      ? getSelectedTotal()
      : (typeof getCartTotal === "function" ? getCartTotal() : 0);

    if (orderAmount <= 0) {
      renderCleared();
      return;
    }

    setBusy(true);

    try {
      const data = await window.apiRequest("/vouchers/validate", {method:"POST",body:{code,orderAmount}});

      if (currentRequest !== requestId) return; // đã có lần kiểm tra mới hơn

      saveCode(data.voucher.code);
      renderApplied(data);
      showMessage(`Đã áp dụng mã ${data.voucher.code}: giảm ${formatMoney(data.discountAmount)}.`, "success");
    } catch (error) {
      if (currentRequest !== requestId) return;
      // Không xác nhận được nên không giảm giá, nhưng giữ mã để thử lại sau
      renderCleared();
      if (error.status >= 400 && error.status < 500) clearCode();
      showMessage(error.message || "Không xác thực được mã giảm giá.", "error");
    } finally {
      if (currentRequest === requestId) setBusy(false);
    }
  }

  // ---------- Thao tác của người dùng ----------

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const code = input.value.trim().toUpperCase();

    if (!code) {
      showMessage("Vui lòng nhập mã giảm giá.", "error");
      input.focus();
      return;
    }

    checkVoucher(code);
  });

  removeButton.addEventListener("click", () => {
    requestId += 1; // bỏ qua mọi kết quả đang chờ
    clearCode();
    renderCleared();
    input.value = "";
    setBusy(false);
    showMessage("Đã bỏ mã giảm giá.", "info");
    input.focus();
  });

  // Giỏ đổi (thêm/bớt/xóa, hoặc từ tab khác) thì kiểm tra lại mã theo tổng tiền mới,
  // vì đơn tối thiểu hoặc mức giảm có thể đã thay đổi.
  function revalidate() {
    const code = loadSavedCode();
    if (code) checkVoucher(code);
  }

  document.addEventListener("sapTetCartChanged", revalidate);
  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key === CART_KEY || event.key === VOUCHER_KEY) {
      revalidate();
    }
  });

  // Mở trang: nếu trước đó đã áp mã thì kiểm tra lại và hiện ra
  const savedCode = loadSavedCode();
  if (savedCode) {
    input.value = savedCode;
    checkVoucher(savedCode);
  }
})();