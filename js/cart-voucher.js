// Voucher ở trang giỏ hàng: chọn từ danh sách ưu đãi hoặc nhập mã, gọi API kiểm tra.
"use strict";

(function () {
  const VOUCHER_KEY = "sapTetVoucher";
  const CART_KEY = window.SAP_TET_CART_KEY || "sapTetCart";

  const voucherSection = document.querySelector("#cart-voucher");
  const toggleButton = document.querySelector("#voucher-toggle");
  const dropdown = document.querySelector("#voucher-dropdown");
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
    console.error("Thiếu phần tử Voucher trong cart.html.");
    return;
  }

  let requestId = 0;
  let availableVouchers = [];
  let vouchersLoaded = false;

  function formatMoney(amount) {
    return `${new Intl.NumberFormat("vi-VN").format(Number(amount) || 0)}đ`;
  }

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function getCurrentOrderAmount() {
    return typeof getSelectedTotal === "function"
      ? getSelectedTotal()
      : (typeof getCartTotal === "function" ? getCartTotal() : 0);
  }

  // ---------- Lưu mã đã áp dụng ----------

  function loadSavedCode() {
    try {
      return localStorage.getItem(VOUCHER_KEY) || "";
    } catch {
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

  // ---------- Dropdown danh sách voucher ----------

  function setDropdownOpen(isOpen) {
    if (!dropdown || !toggleButton) return;
    dropdown.hidden = !isOpen;
    toggleButton.setAttribute("aria-expanded", String(isOpen));
    if (isOpen) {
      renderDropdownOptions();
    }
  }

  function formatBenefitLabel(v) {
    if (v.discountType === "Phần trăm") {
      return v.maxDiscountValue
        ? `Giảm ${v.discountValue}% (tối đa ${formatMoney(v.maxDiscountValue)})`
        : `Giảm ${v.discountValue}%`;
    }
    return `Giảm ${formatMoney(v.discountValue)}`;
  }

  function renderDropdownOptions() {
    if (!dropdown) return;

    if (!vouchersLoaded) {
      dropdown.innerHTML = `<div class="cart-voucher__dropdown-empty">Đang tải danh sách ưu đãi...</div>`;
      return;
    }

    if (availableVouchers.length === 0) {
      dropdown.innerHTML = `<div class="cart-voucher__dropdown-empty">Hiện chưa có mã giảm giá khả dụng.</div>`;
      return;
    }

    const orderAmount = getCurrentOrderAmount();
    const activeCode = loadSavedCode().toUpperCase();

    dropdown.innerHTML = availableVouchers.map((v) => {
      const minOrder = Number(v.minOrderValue || 0);
      const isEligible = orderAmount >= minOrder && orderAmount > 0;
      const isSelected = activeCode === v.code;
      const missingAmount = Math.max(0, minOrder - orderAmount);

      const badgeText = isSelected
        ? "Đang áp dụng"
        : isEligible
          ? formatBenefitLabel(v)
          : `Mua thêm ${formatMoney(missingAmount)}`;

      const metaParts = [];
      if (minOrder > 0) metaParts.push(`Đơn từ ${formatMoney(minOrder)}`);
      if (v.audience && v.audience !== "Tất cả") metaParts.push(`Đối tượng: ${v.audience}`);
      if (v.endDate) metaParts.push(`HSD: ${v.endDate}`);

      return `
        <button
          type="button"
          class="cart-voucher__option ${isEligible ? "" : "is-disabled"} ${isSelected ? "is-selected" : ""}"
          role="option"
          aria-selected="${isSelected}"
          data-voucher-code="${escapeHTML(v.code)}"
          data-eligible="${isEligible}"
        >
          <div class="cart-voucher__option-top">
            <span class="cart-voucher__code">${escapeHTML(v.code)}</span>
            <span class="cart-voucher__badge">${escapeHTML(badgeText)}</span>
          </div>
          <p class="cart-voucher__desc">${escapeHTML(v.description || formatBenefitLabel(v))}</p>
          ${metaParts.length ? `<p class="cart-voucher__meta">${escapeHTML(metaParts.join(" · "))}</p>` : ""}
        </button>
      `;
    }).join("");
  }

  async function loadAvailableVouchers() {
    if (typeof window.apiRequest !== "function") return;
    try {
      const data = await window.apiRequest("/vouchers");
      availableVouchers = Array.isArray(data?.vouchers) ? data.vouchers : [];
      vouchersLoaded = true;
      if (dropdown && !dropdown.hidden) {
        renderDropdownOptions();
      }
    } catch (error) {
      vouchersLoaded = true;
      console.warn("Không tải được danh sách voucher:", error.message);
      if (dropdown && !dropdown.hidden) {
        renderDropdownOptions();
      }
    }
  }

  // ---------- Hiển thị trạng thái áp mã ----------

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
    if (dropdown && !dropdown.hidden) renderDropdownOptions();
  }

  function renderCleared() {
    discountRow.hidden = true;
    finalRow.hidden = true;
    removeButton.hidden = true;
    if (dropdown && !dropdown.hidden) renderDropdownOptions();
  }

  // ---------- Gọi API kiểm tra mã ----------

  async function checkVoucher(code) {
    const currentRequest = ++requestId;
    const orderAmount = getCurrentOrderAmount();

    if (orderAmount <= 0) {
      renderCleared();
      return;
    }

    setBusy(true);

    try {
      const data = await window.apiRequest("/vouchers/validate", {
        method: "POST",
        body: { code, orderAmount }
      });

      if (currentRequest !== requestId) return;

      saveCode(data.voucher.code);
      renderApplied(data);
      showMessage(`Đã áp dụng mã ${data.voucher.code}: giảm ${formatMoney(data.discountAmount)}.`, "success");
    } catch (error) {
      if (currentRequest !== requestId) return;
      renderCleared();
      if (error.status >= 400 && error.status < 500) clearCode();
      showMessage(error.message || "Không xác thực được mã giảm giá.", "error");
    } finally {
      if (currentRequest === requestId) setBusy(false);
    }
  }

  // ---------- Thao tác của người dùng ----------

  if (toggleButton) {
    toggleButton.addEventListener("click", () => {
      const willOpen = dropdown ? dropdown.hidden : false;
      setDropdownOpen(willOpen);
    });
  }

  if (dropdown) {
    dropdown.addEventListener("click", (event) => {
      const option = event.target.closest(".cart-voucher__option");
      if (!option) return;

      const code = option.dataset.voucherCode || "";
      const isEligible = option.dataset.eligible === "true";

      if (!isEligible) {
        const found = availableVouchers.find((item) => item.code === code);
        const minOrder = Number(found?.minOrderValue || 0);
        showMessage(`Đơn hàng cần tối thiểu ${formatMoney(minOrder)} để dùng mã ${code}.`, "error");
        return;
      }

      input.value = code;
      setDropdownOpen(false);
      checkVoucher(code);
    });
  }

  document.addEventListener("click", (event) => {
    if (voucherSection && !voucherSection.contains(event.target)) {
      setDropdownOpen(false);
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    setDropdownOpen(false);
    const code = input.value.trim().toUpperCase();

    if (!code) {
      showMessage("Vui lòng chọn hoặc nhập mã giảm giá.", "error");
      input.focus();
      return;
    }

    checkVoucher(code);
  });

  removeButton.addEventListener("click", () => {
    requestId += 1;
    clearCode();
    renderCleared();
    input.value = "";
    setBusy(false);
    showMessage("Đã bỏ mã giảm giá.", "info");
  });

  function revalidate() {
    if (dropdown && !dropdown.hidden) renderDropdownOptions();
    const code = loadSavedCode();
    if (code) checkVoucher(code);
  }

  document.addEventListener("sapTetCartChanged", revalidate);
  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key === CART_KEY || event.key === VOUCHER_KEY) {
      revalidate();
    }
  });

  // Khởi tạo
  loadAvailableVouchers();
  const savedCode = loadSavedCode();
  if (savedCode) {
    input.value = savedCode;
    checkVoucher(savedCode);
  }
})();