// Vẽ trang giỏ hàng: chọn dòng, sửa hộp tự phối, thiệp, gợi ý mua kèm.
// Dữ liệu và thao tác nằm ở js/cart.js; file này chỉ vẽ giao diện.
"use strict";

const cartHeading = document.querySelector("#cart-heading");
const cartLayout = document.querySelector("#cart-layout");
const cartList = document.querySelector("#cart-list");
const cartEmpty = document.querySelector("#cart-empty");
const summaryCount = document.querySelector("#summary-count");
const summaryTotal = document.querySelector("#summary-total");
const goCheckout = document.querySelector("#go-checkout-btn");
const suggestBox = document.querySelector("#cart-suggest");
const suggestList = document.querySelector("#cart-suggest-list");

function formatPrice(amount) {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

function escapeHTML(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Món bên trong hộp + thiệp và lời chúc (chỉ có ở dòng hộp tự phối)
function renderCustomDetails(product) {
  if (!product.isCustom) return "";
  const parts = Array.isArray(product.customItems) && product.customItems.length
    ? `<p class="cart-item__components">Bên trong hộp: ${product.customItems.map((item) =>
        `${escapeHTML(item.name)} × ${item.quantity}`).join("; ")}</p>`
    : "";
  const card = product.customCard
    ? `<div class="cart-item__card"><strong>Thiệp: ${escapeHTML(product.customCard.name)} (${formatPrice(product.customCard.price)})</strong>${
        product.cardMessage ? `<em>“${escapeHTML(product.cardMessage)}”</em>` : ""}</div>`
    : "";
  return parts + card;
}

function renderCartItem({ product, quantity, lineTotal }) {
  const id = escapeHTML(product.id);
  const name = escapeHTML(product.name);
  const detailURL = `product-detail.html?id=${encodeURIComponent(product.id)}`;
  const title = product.isCombo ? `<a href="${detailURL}">${name}</a>` : name;
  const selected = isLineSelected(product.id);
  const editLink = product.editUrl
    ? `<a class="cart-item__edit" href="${escapeHTML(product.editUrl)}">Sửa hộp</a>`
    : "";

  return `
    <li class="cart-item cart-item--selectable st-glass-card st-glass-card--cream st-hover-card" data-reveal="up">
      <input type="checkbox" class="cart-item__select" data-select data-id="${id}"${selected ? " checked" : ""} aria-label="Chọn ${name} để đặt mua">
      <div class="cart-item__image st-image-surface">
        <img src="${escapeHTML(product.image)}" alt="${name}" loading="lazy">
      </div>
      <div class="cart-item__info">
        <p class="cart-item__tag">${escapeHTML(product.category)}</p>
        <h2 class="cart-item__name">${title}</h2>
        <p class="cart-item__price">Đơn giá: ${formatPrice(product.price)}</p>
        ${renderCustomDetails(product)}
      </div>
      <div class="cart-item__actions">
        <div class="cart-qty" role="group" aria-label="Số lượng ${name}">
          <button type="button" class="qty-btn" data-action="decrease" data-id="${id}" aria-label="Giảm số lượng ${name}"${quantity <= 1 ? " disabled" : ""}>−</button>
          <span class="qty-value">${quantity}</span>
          <button type="button" class="qty-btn" data-action="increase" data-id="${id}" aria-label="Tăng số lượng ${name}">+</button>
        </div>
        <p class="cart-item__total">
          <span class="cart-item__total-label">Thành tiền</span>
          <strong>${formatPrice(lineTotal)}</strong>
        </p>
        ${editLink}
        <button type="button" class="cart-item__remove" data-action="remove" data-id="${id}" aria-label="Xóa ${name} khỏi giỏ hàng">Xóa</button>
      </div>
    </li>`;
}

function renderSelectBar(items) {
  const allSelected = items.every((item) => isLineSelected(item.product.id));
  return `
    <li class="cart-selectbar">
      <label><input type="checkbox" data-select-all${allSelected ? " checked" : ""}> Chọn tất cả (${items.length} dòng)</label>
      <span>Đã chọn: ${getSelectedCount()} sản phẩm</span>
    </li>`;
}

function updateCheckoutButton() {
  if (!goCheckout) return;
  const hasSelection = getSelectedItems().length > 0;
  goCheckout.classList.toggle("is-disabled", !hasSelection);
  goCheckout.setAttribute("aria-disabled", String(!hasSelection));
}

function renderSuggestions() {
  if (!suggestBox || !suggestList) return;
  const list = getSuggestions(3);
  suggestBox.hidden = list.length === 0 || getCartItems().length === 0;
  suggestList.innerHTML = list.map((p) => `
    <li class="cart-suggest__item">
      <img src="${escapeHTML(p.image)}" alt="${escapeHTML(p.name)}" loading="lazy">
      <strong>${escapeHTML(p.name)}</strong>
      <span>${formatPrice(p.price)}</span>
      <button type="button" class="btn-add-cart" data-add="${escapeHTML(p.id)}">Thêm vào giỏ</button>
    </li>`).join("");
}

// Nạp vài Combo vào cache để có thứ gợi ý (không cần đăng nhập)
async function loadSuggestions() {
  if (typeof window.apiRequest !== "function") return;
  try {
    const data = await window.apiRequest("/products?type=combo&limit=6");
    window.cacheProductsFromApi?.(Array.isArray(data?.items) ? data.items : []);
  } catch (error) {
    console.warn("Không tải được gợi ý mua kèm:", error.message);
  }
  renderSuggestions();
}

function renderCart() {
  const items = getCartItems();
  const isEmpty = items.length === 0;

  cartLayout.hidden = isEmpty;
  cartEmpty.hidden = !isEmpty;
  cartList.innerHTML = isEmpty ? "" : renderSelectBar(items) + items.map(renderCartItem).join("");
  if (!isEmpty && window.SapTetUI && typeof window.SapTetUI.reveal === "function") {
    window.SapTetUI.reveal(cartList);
  }
  summaryCount.textContent = getSelectedCount();
  summaryTotal.textContent = formatPrice(getSelectedTotal());
  updateCheckoutButton();
  renderSuggestions();
}

function restoreFocus(action, id) {
  for (const name of [action, "increase", "remove"]) {
    const target = cartList.querySelector(`[data-action="${name}"][data-id="${CSS.escape(id)}"]`);
    if (target && !target.disabled) {
      target.focus();
      return;
    }
  }
  cartHeading.focus();
}

cartList.addEventListener("click", (event) => {
  const button = event.target.closest("button[data-action]");
  if (!button || button.disabled) return;

  const { action, id } = button.dataset;
  if (action === "increase") increaseQuantity(id);
  else if (action === "decrease") decreaseQuantity(id);
  else if (action === "remove") removeFromCart(id);

  renderCart();
  restoreFocus(action, id);
});

// Tick từng dòng / chọn tất cả
cartList.addEventListener("change", (event) => {
  const box = event.target;
  let focusSelector = "[data-select-all]";
  if (box.matches("[data-select-all]")) {
    setAllSelected(box.checked);
  } else if (box.matches("[data-select]")) {
    setLineSelected(box.dataset.id, box.checked);
    focusSelector = `[data-select][data-id="${CSS.escape(box.dataset.id)}"]`;
  } else {
    return;
  }
  renderCart();
  cartList.querySelector(focusSelector)?.focus();
});

if (suggestList) {
  suggestList.addEventListener("click", (event) => {
    const button = event.target.closest("[data-add]");
    if (button) addToCart(button.dataset.add);
  });
}

// Chưa tick dòng nào thì không cho sang Checkout
if (goCheckout) {
  goCheckout.addEventListener("click", (event) => {
    if (goCheckout.getAttribute("aria-disabled") === "true") {
      event.preventDefault();
      alert("Bạn hãy chọn ít nhất một sản phẩm để thanh toán.");
    }
  });
}

document.addEventListener("sapTetCartChanged", renderCart);
window.addEventListener("storage", renderCart);

if (typeof products === "undefined" || !Array.isArray(products) || typeof getCartItems !== "function") {
  console.error("Thiếu data/products.js hoặc js/cart.js: kiểm tra thứ tự thẻ <script> trong cart.html");
  cartLayout.hidden = true;
  cartEmpty.hidden = false;
} else {
  renderCart();
  loadSuggestions();
}