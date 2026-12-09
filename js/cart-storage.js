// Giữ giỏ hàng local; đồng bộ Customer cần PIC Cart hoàn thiện.
"use strict";

(function () {
  const CART_KEY = "sapTetCart";

  let memoryCart = [];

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
      return true;
    } catch (error) {
      console.error("Không lưu được giỏ hàng vào localStorage:", error);
      return false;
    }
  }

  // Giữ nguyên giỏ local cho checkout. /sync hiện là cộng dồn, không phải thay thế.
  // Không tự gửi lại toàn bộ giỏ khi tải trang/thay đổi số lượng.
  function isCustomerLoggedIn() { return window.SapTetAccount?.getUser()?.role === "customer"; }
  async function callCartApi(path = "", options = {}) {
    if ((options.method || "GET").toUpperCase() !== "GET") {
      throw new Error("Đồng bộ giỏ hàng Customer cần hoàn thiện cùng PIC Cart.");
    }
    return window.apiRequest("/cart" + path, options);
  }
  async function pullCustomerCartFromServer() {
    if (!isCustomerLoggedIn()) return null;
    return callCartApi(); // Không ghi đè giỏ local hoặc làm mất dữ liệu.
  }
  async function syncGuestCartOnLogin() {
    throw new Error("Chưa bật đồng bộ tự động; cần xử lý merge giỏ không cộng trùng.");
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