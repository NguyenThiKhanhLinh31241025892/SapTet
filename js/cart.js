// BƯỚC 5 - Logic giỏ hàng dùng chung của website Sắp Tết (Yến Vy).
// Tuân theo docs/data-contract.md:
//   - Một dòng giỏ hàng: { id, quantity } (id tham chiếu products, quantity là số nguyên >= 1).
//   - Giá và tên LẤY TỪ mảng `products` (data/products.js) hoặc cache API, KHÔNG lưu giá/tổng tiền trong giỏ.
//   - Khóa localStorage dùng chung: "sapTetCart".
//   - saveCart(cart) / loadCart() do Phương Vy viết trong js/cart-storage.js; file này dùng lại nếu có.
// Thứ tự nạp: data/products.js -> (js/cart-storage.js nếu có) -> js/cart.js -> js/cart-page.js
"use strict";

(function () {
  const CART_KEY = window.SAP_TET_CART_KEY || "sapTetCart";  // phải trùng khóa trong data-contract
  const MAX_QUANTITY = 99;         // giới hạn số lượng mỗi dòng
  const CART_CHANGED_EVENT = "sapTetCartChanged";

  // ---------- 1. Đọc / ghi giỏ (ưu tiên hàm của Phương Vy) ----------

  // Chuẩn hóa dữ liệu đọc ra: bỏ dòng hỏng, ép quantity về số nguyên 1..MAX.
  function sanitizeCart(raw) {
    if (!Array.isArray(raw)) return [];
    const merged = new Map();
    raw.forEach((line) => {
      if (!line || typeof line.id !== "string") return;
      const quantity = Math.floor(Number(line.quantity));
      if (!Number.isFinite(quantity) || quantity < 1) return;
      const safeQuantity = Math.min(quantity, MAX_QUANTITY);

      if (line.type === "custom") {
        if (typeof line.boxId !== "string" || !Array.isArray(line.items) || !line.items.length) return;
        const itemQuantities = new Map();
        line.items.forEach((item) => {
          if (!item || typeof item.id !== "string") return;
          const qty = Math.floor(Number(item.quantity));
          if (Number.isFinite(qty) && qty > 0) {
            itemQuantities.set(item.id, Math.min((itemQuantities.get(item.id) || 0) + qty, MAX_QUANTITY));
          }
        });
        if (!itemQuantities.size) return;
        merged.set(line.id, {
          id: line.id,
          type: "custom",
          quantity: safeQuantity,
          boxId: line.boxId,
          items: Array.from(itemQuantities, ([id, quantity]) => ({ id, quantity })),
          ...(line.cardId ? { cardId: line.cardId } : {}),
          ...(line.cardMessage ? { cardMessage: line.cardMessage } : {})
        });
        return;
      }

      if (line.type && line.type !== "combo") return;
      const existing = merged.get(line.id);
      const count = existing ? existing.quantity : 0;
      merged.set(line.id, { id: line.id, quantity: Math.min(count + safeQuantity, MAX_QUANTITY) });
    });
    return Array.from(merged.values());
  }

  function readCart() {
    if (typeof window.loadCart === "function") {
      return sanitizeCart(window.loadCart());
    }
    try {
      return sanitizeCart(JSON.parse(localStorage.getItem(CART_KEY)));
    } catch (error) {
      console.warn("Không đọc được giỏ hàng, dùng giỏ trống:", error);
      return [];
    }
  }

  function writeCart(cart) {
    if (typeof window.saveCart === "function") {
      window.saveCart(cart);
    } else {
      try {
        localStorage.setItem(CART_KEY, JSON.stringify(cart));
      } catch (error) {
        console.error("Không lưu được giỏ hàng:", error);
      }
    }
    notifyCartChanged();
  }

  // ---------- 2. Tra cứu sản phẩm (hỗ trợ cả data/products.js lẫn API MySQL) ----------

  const API_CACHE_KEY = "sapTetApiProductsCache";

  function normalizeApiProduct(p) {
    if (!p || typeof p !== "object") return null;
    const id = String(p.code || p.id || "");
    if (!id) return null;
    const stock = p.stock !== undefined && p.stock !== null ? Number(p.stock) : null;
    const maxQty = p.maxQuantity !== undefined && p.maxQuantity !== null
      ? Number(p.maxQuantity)
      : (stock !== null ? Math.max(0, Math.min(stock, MAX_QUANTITY)) : MAX_QUANTITY);

    return {
      ...p,
      id,
      image: p.imageUrl || p.image || "images/logo-sap-tet.png",
      price: Number(p.price) || 0,
      stock,
      maxQuantity: maxQty,
      isCombo: p.type ? p.type === "combo" : (p.isCombo ?? id.startsWith("CB-"))
    };
  }

  function getCachedApiProducts() {
    try {
      const cached = JSON.parse(localStorage.getItem(API_CACHE_KEY));
      return Array.isArray(cached) ? cached : [];
    } catch {
      return [];
    }
  }

  function cacheProductsFromApi(list) {
    if (!Array.isArray(list) || !list.length) return;
    const map = new Map(getCachedApiProducts().map((p) => [p.id, p]));
    list.forEach((raw) => {
      const normalized = normalizeApiProduct(raw);
      if (normalized) map.set(normalized.id, normalized);
    });
    try {
      localStorage.setItem(API_CACHE_KEY, JSON.stringify(Array.from(map.values())));
    } catch { }
  }

  function findProduct(productId) {
    const targetId = String(productId || "");
    const cached = getCachedApiProducts().find((p) => p && p.id === targetId);
    if (cached) return cached;

    if (typeof products !== "undefined" && Array.isArray(products)) {
      return products.find((p) => p && String(p.code || p.id) === targetId);
    }
    return undefined;
  }

  // Tự động bắt dữ liệu từ cả API danh sách (/products) lẫn API chi tiết (/products/:code)
  const origFetch = window.fetch;
  if (typeof origFetch === "function" && !window.__sapTetFetchWrapped) {
    window.__sapTetFetchWrapped = true;
    window.fetch = async function (...args) {
      const response = await origFetch.apply(this, args);
      try {
        const url = typeof args[0] === "string" ? args[0] : args[0]?.url || "";
        if (url.includes("/products")) {
          const clone = response.clone();
          clone.json().then((payload) => {
            const rawData = payload?.data?.items || payload?.items || payload?.data || payload;
            const list = Array.isArray(rawData)
              ? rawData
              : (rawData && typeof rawData === "object" && (rawData.code || rawData.id) ? [rawData] : []);

            if (list.length) {
              // Lưu luôn cả sản phẩm liên quan nếu có trong chi tiết
              const extraRelated = list.flatMap((item) => Array.isArray(item.related) ? item.related : []);
              cacheProductsFromApi([...list, ...extraRelated]);
              notifyCartChanged();
            }
          }).catch(() => { });
        }
      } catch { }
      return response;
    };
  }

  // ---------- 3. Thao tác giỏ hàng ----------

  function getEffectiveLimit(product) {
    if (!product) return MAX_QUANTITY;
    if (typeof product.maxQuantity === "number" && Number.isFinite(product.maxQuantity)) {
      return Math.max(0, Math.min(product.maxQuantity, MAX_QUANTITY));
    }
    if (typeof product.stock === "number" && Number.isFinite(product.stock)) {
      return Math.max(0, Math.min(product.stock, MAX_QUANTITY));
    }
    return MAX_QUANTITY;
  }

  // Thêm sản phẩm với số lượng tùy chọn (mặc định 1), có kiểm tra tồn kho.
  function addToCart(productId, quantity = 1) {
    const product = findProduct(productId);
    if (!product) {
      console.warn(`addToCart: không có sản phẩm "${productId}"`);
      return false;
    }

    const addQty = Math.floor(Number(quantity));
    if (!Number.isFinite(addQty) || addQty < 1) return false;

    const limit = getEffectiveLimit(product);
    if (limit <= 0) return false;

    const cart = readCart();
    const line = cart.find((item) => item.id === productId);
    const currentQty = line ? line.quantity : 0;

    if (currentQty + addQty > limit) {
      return false;
    }

    if (line) {
      line.quantity = currentQty + addQty;
    } else {
      cart.push({ id: productId, quantity: addQty });
    }
    writeCart(cart);
    return true;
  }

  function findGiftBox(id) {
    const cached = getCachedApiProducts().find(p => p.id === id && p.type === "box");
    if (cached) return cached;
    return typeof giftBoxes !== "undefined" && Array.isArray(giftBoxes)
      ? giftBoxes.find(entry => entry.id === id) : null;
  }

  // Chuẩn hóa selection từ Customize thành các trường lưu trong giỏ. Trả null nếu không hợp lệ.
  function buildCustomFields(selection) {
    if (!selection || !selection.box || !Array.isArray(selection.items)) return null;
    const box = findGiftBox(selection.box.id);
    if (!box) return null;

    const items = selection.items.map((line) => ({
      id: line.id,
      quantity: Math.floor(Number(line.quantity))
    }));
    const invalid = !items.length || items.some((item) => {
      const product = findProduct(item.id);
      return !Number.isInteger(item.quantity) || item.quantity < 1 ||
        item.quantity > MAX_QUANTITY || !product || product.isCombo !== false;
    });
    if (invalid) return null;

    const fields = { boxId: box.id, items };
    const cardId = selection.card && selection.card.id ? String(selection.card.id) : "";
    if (cardId) {
      if (!findProduct(cardId)) return null;
      fields.cardId = cardId;
      const message = String(selection.cardMessage || "").trim().slice(0, 250);
      if (message) fields.cardMessage = message;
    }
    return fields;
  }

  function addCustomToCart(selection) {
    const fields = buildCustomFields(selection);
    if (!fields) return false;
    const uniqueID = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    const cart = readCart();
    cart.push({ id: uniqueID, type: "custom", quantity: 1, ...fields });
    writeCart(cart);
    return uniqueID;
  }

  function updateCustomInCart(lineId, selection) {
    const fields = buildCustomFields(selection);
    if (!fields) return false;
    const cart = readCart();
    const index = cart.findIndex((line) => line.id === lineId && line.type === "custom");
    if (index < 0) return false;
    cart[index] = { id: lineId, type: "custom", quantity: cart[index].quantity, ...fields };
    writeCart(cart);
    return true;
  }

  function getCustomLine(lineId) {
    return readCart().find((line) => line.id === lineId && line.type === "custom") || null;
  }

  function increaseQuantity(productId) {
    const product = findProduct(productId);
    const limit = getEffectiveLimit(product);
    const cart = readCart();
    const line = cart.find((item) => item.id === productId);
    if (!line || line.quantity >= limit) return false;
    line.quantity += 1;
    writeCart(cart);
    return true;
  }

  function decreaseQuantity(productId) {
    const cart = readCart();
    const line = cart.find((item) => item.id === productId);
    if (!line || line.quantity <= 1) return false;
    line.quantity -= 1;
    writeCart(cart);
    return true;
  }

  function removeFromCart(productId) {
    const cart = readCart();
    const next = cart.filter((item) => item.id !== productId);
    if (next.length === cart.length) return false;
    writeCart(next);
    return true;
  }

  // ---------- 4. Tính toán ----------

  function getCartItems() {
    return readCart().map((line) => {
      if (line.type === "custom") {
        const box = findGiftBox(line.boxId);
        if (!box) return null;
        const parts = line.items.map((item) => {
          const itemProduct = findProduct(item.id);
          if (!itemProduct || itemProduct.isCombo !== false) return null;
          return {
            name: itemProduct.name,
            id: item.id,
            quantity: item.quantity,
            price: itemProduct.price
          };
        });
        if (parts.some((part) => !part)) return null;
        const card = line.cardId ? findProduct(line.cardId) : null;
        if (line.cardId && !card) return null;
        const cardPrice = card ? card.price : 0;

        const boxUnitPrice = box.price + cardPrice + parts.reduce((sum, item) =>
          sum + item.price * item.quantity, 0);
        const product = {
          id: line.id,
          name: `Hộp quà tự thiết kế – ${box.name}`,
          category: "Hộp quà tự phối",
          image: box.image,
          price: boxUnitPrice,
          isCombo: false,
          isCustom: true,
          customBox: { id: box.id, name: box.name, price: box.price },
          customItems: parts,
          customCard: card ? { id: card.id, name: card.name, price: card.price } : null,
          cardMessage: line.cardMessage || "",
          editUrl: `customize.html?edit=${encodeURIComponent(line.id)}`
        };
        return { product, quantity: line.quantity, lineTotal: boxUnitPrice * line.quantity };
      }
      const product = findProduct(line.id);
      if (!product) return null;
      return { product, quantity: line.quantity, lineTotal: product.price * line.quantity };
    }).filter(Boolean);
  }

  function getCartCount() {
    return getCartItems().reduce((sum, item) => sum + item.quantity, 0);
  }

  function getCartTotal() {
    return getCartItems().reduce((sum, item) => sum + item.lineTotal, 0);
  }
  // ---------- 4b. Chọn dòng để đặt mua ----------
  // Lưu danh sách dòng BỎ CHỌN, nên dòng mới thêm vào mặc định được chọn.
  const UNSELECTED_KEY = "sapTetCartUnselected";

  function readUnselected() {
    try {
      const raw = JSON.parse(sessionStorage.getItem(UNSELECTED_KEY));
      return Array.isArray(raw) ? raw.filter((id) => typeof id === "string") : [];
    } catch {
      return [];
    }
  }

  function writeUnselected(ids) {
    try { sessionStorage.setItem(UNSELECTED_KEY, JSON.stringify(ids)); } catch { }
    notifyCartChanged();
  }

  function isLineSelected(id) {
    return !readUnselected().includes(id);
  }

  function setLineSelected(id, checked) {
    const set = new Set(readUnselected());
    if (checked) set.delete(id); else set.add(id);
    writeUnselected(Array.from(set));
  }

  function setAllSelected(checked) {
    writeUnselected(checked ? [] : readCart().map((line) => line.id));
  }

  function getSelectedItems() {
    const off = new Set(readUnselected());
    return getCartItems().filter((item) => !off.has(item.product.id));
  }

  function getSelectedCount() {
    return getSelectedItems().reduce((sum, item) => sum + item.quantity, 0);
  }

  function getSelectedTotal() {
    return getSelectedItems().reduce((sum, item) => sum + item.lineTotal, 0);
  }
  // Các dòng giỏ (dạng thô) đang được tick, để Checkout đối chiếu
  function getSelectedRawCart() {
    const off = new Set(readUnselected());
    return readCart().filter((line) => !off.has(line.id));
  }
  // Gọi sau khi đặt hàng thành công: xóa các dòng đã chọn, giữ dòng chưa chọn.
  function removeSelectedFromCart() {
    const off = new Set(readUnselected());
    writeCart(readCart().filter((line) => off.has(line.id)));
    writeUnselected([]);
  }

  // Gợi ý mua kèm: món lẻ/combo đã có trong cache API và chưa nằm trong giỏ.
  function getSuggestions(limit = 3) {
    const inCart = new Set(readCart().map((line) => line.id));
    return getCachedApiProducts()
      .filter((p) => p && ["item", "combo"].includes(p.type) &&
        !inCart.has(p.id) && getEffectiveLimit(p) > 0)
      .slice(0, limit);
  }

  // ---------- 5. Đồng bộ biểu tượng giỏ hàng ----------

  function updateCartBadge() {
    const count = getCartCount();
    document.querySelectorAll("[data-cart-count]").forEach((badge) => {
      badge.textContent = count;
      badge.hidden = count === 0;
    });
    document.querySelectorAll("[data-cart-link]").forEach((link) => {
      link.setAttribute("aria-label", count > 0 ? `Giỏ hàng, ${count} sản phẩm` : "Giỏ hàng");
    });
  }

  function notifyCartChanged() {
    updateCartBadge();
    document.dispatchEvent(new CustomEvent(CART_CHANGED_EVENT));
  }

  // ---------- 6. Công khai các hàm ----------
  Object.assign(window, {
    addToCart,
    addCustomToCart,
    increaseQuantity,
    decreaseQuantity,
    removeFromCart,
    getCartItems,
    getCartCount,
    getCartTotal,
    updateCartBadge,
    cacheProductsFromApi,
    updateCustomInCart,
    getCustomLine,
    isLineSelected,
    setLineSelected,
    setAllSelected,
    getSelectedItems,
    getSelectedCount,
    getSelectedTotal,
    removeSelectedFromCart,
    getSuggestions,
    getSelectedRawCart,
  });

  document.addEventListener("DOMContentLoaded", updateCartBadge);
  window.addEventListener("storage", (event) => {
    if (event.key === null || event.key === CART_KEY) updateCartBadge();
  });
})();