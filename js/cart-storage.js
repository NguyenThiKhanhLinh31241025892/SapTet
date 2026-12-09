// Giữ giỏ hàng local; đồng bộ Customer cần PIC Cart hoàn thiện.
// BƯỚC 5 - Lưu / khôi phục giỏ hàng bằng localStorage & đồng bộ API MySQL (js/cart-storage.js).
"use strict";

(function () {
  const CART_KEY = "sapTetCart";
  const API_CART_URL = "http://127.0.0.1:8080/api/cart";

  let memoryCart = [];
  let isSyncingFromServer = false;
  let syncTimer = null;

  function isValidLine(line) {
    return line !== null && typeof line === "object" &&
      typeof line.id === "string" && line.id !== "";
  }

  function loadCart() {
    let raw;
    try {
      raw = localStorage.getItem(CART_KEY);
    } catch (error) {
      console.warn("Không truy cập được localStorage, dùng giỏ tạm trong bộ nhớ:", error);
      return JSON.parse(JSON.stringify(memoryCart));
    }

    if (raw === null || raw === "") return [];

    try {
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        console.warn("Dữ liệu giỏ hàng không phải mảng, dùng giỏ trống.");
        return [];
      }
      return parsed.filter(isValidLine);
    } catch (error) {
      console.warn("Dữ liệu giỏ hàng bị hỏng (JSON lỗi), dùng giỏ trống:", error);
      return [];
    }
  }

  function saveCart(cart) {
    if (!Array.isArray(cart)) {
      console.warn("saveCart: giỏ hàng phải là một mảng.");
      return false;
    }
    let json;
    try {
      json = JSON.stringify(cart);
      memoryCart = JSON.parse(json);
    } catch (error) {
      console.error("saveCart: không chuyển được giỏ hàng sang JSON:", error);
      return false;
    }
    try {
      localStorage.setItem(CART_KEY, json);
      // Nếu đã đăng nhập và thay đổi đến từ thao tác người dùng -> đẩy đồng bộ lên MySQL
      if (!isSyncingFromServer && isCustomerLoggedIn()) {
        schedulePushToServer(cart);
      }
      return true;
    } catch (error) {
      console.error("Không lưu được giỏ hàng vào localStorage:", error);
      return false;
    }
  }

  // ---------- Cầu nối đồng bộ API MySQL cho Customer ----------

  function getAuthToken() {
    return (
      localStorage.getItem("sapTetToken") ||
      localStorage.getItem("access_token") ||
      localStorage.getItem("token") ||
      ""
    );
  }

  function isCustomerLoggedIn() {
    return Boolean(getAuthToken());
  }

  async function callCartApi(path = "", options = {}) {
    const token = getAuthToken();
    const res = await fetch(`${API_CART_URL}${path}`, {
      ...options,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(options.headers || {})
      }
    });
    const payload = await res.json();
    if (!res.ok) {
      throw new Error(payload.message || "Lỗi đồng bộ giỏ hàng với máy chủ.");
    }
    return payload.data;
  }

  function applyServerItems(items) {
    isSyncingFromServer = true;
    try {
      saveCart(items || []);
      document.dispatchEvent(new CustomEvent("sapTetCartChanged"));
    } finally {
      isSyncingFromServer = false;
    }
  }

  // Kéo giỏ hàng từ MySQL về cập nhật lại giao diện
  async function pullCustomerCartFromServer() {
    if (!isCustomerLoggedIn()) return null;
    const serverCart = await callCartApi("");
    applyServerItems(serverCart.items || []);
    return serverCart;
  }

  // Đồng bộ giỏ hàng từ Guest localStorage lên MySQL khi Customer đăng nhập
  async function syncGuestCartOnLogin() {
    if (!isCustomerLoggedIn()) return null;
    const guestItems = loadCart();

    if (guestItems.length > 0) {
      const merged = await callCartApi("/sync", {
        method: "POST",
        body: JSON.stringify({ items: guestItems })
      });
      applyServerItems(merged.items || []);
      return merged;
    }
    return await pullCustomerCartFromServer();
  }

  // Tự động đẩy thay đổi lên server khi người dùng thêm/sửa/xóa lúc đang đăng nhập
  function schedulePushToServer(cartItems) {
    clearTimeout(syncTimer);
    syncTimer = setTimeout(async () => {
      try {
        const synced = await callCartApi("/sync", {
          method: "POST",
          body: JSON.stringify({ items: cartItems })
        });
        applyServerItems(synced.items || []);
      } catch (err) {
        console.warn("Không đồng bộ được giỏ hàng lên server:", err.message);
      }
    }, 250);
  }

  // Tự động kiểm tra và đồng bộ ngay khi mở trang nếu đã có Token đăng nhập
  if (typeof window !== "undefined") {
    window.addEventListener("DOMContentLoaded", () => {
      if (isCustomerLoggedIn()) {
        syncGuestCartOnLogin().catch((err) => {
          console.warn("Lỗi khởi tạo đồng bộ giỏ hàng:", err.message);
        });
      }
    });
  }

  Object.assign(window, {
    loadCart,
    saveCart,
    SAP_TET_CART_KEY: CART_KEY,
    CartApiSync: {
      isCustomerLoggedIn,
      callCartApi,
      pullCustomerCartFromServer,
      syncGuestCartOnLogin
    }
  });
})();