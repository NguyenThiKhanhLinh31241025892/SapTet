/* SẮP TẾT — Account navigation
 * Frontend account state is isolated here so it can be replaced by the
 * backend session/API integration without changing the shared header markup.
 */
(() => {
  "use strict";

  const STORAGE_KEY = "sapTetAccount";
  const readUser = () => {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null");
    } catch (_) {
      return null;
    }
  };

  const escapeHTML = value => String(value || "").replace(/[&<>"']/g, ch => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[ch]));

  const icon = '<svg class="login-icon" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M5 21v-2a7 7 0 0 1 14 0v2"></path></svg>';

  function render() {
    const mount = document.querySelector("[data-account-nav]");
    if (!mount) return;

    const user = readUser();
    if (!user || !user.name) {
      mount.innerHTML = `<a class="login-link account-login-link" href="login.html">${icon}<span class="login-text">Đăng nhập / Đăng ký</span></a>`;
      return;
    }

    mount.innerHTML = `
      <div class="account-user-wrap">
        <button class="account-user-button" type="button" aria-expanded="false" aria-haspopup="true">
          ${icon}<span class="login-text">${escapeHTML(user.name)}</span>
          <svg class="account-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </button>
        <div class="account-user-menu" hidden>
          <span class="account-user-menu-name">${escapeHTML(user.name)}</span>
          <a href="account.html">Tài khoản của tôi</a>
          <button type="button" data-account-logout>Đăng xuất</button>
        </div>
      </div>`;

    const button = mount.querySelector(".account-user-button");
    const menu = mount.querySelector(".account-user-menu");

    button.addEventListener("click", () => {
      const isOpen = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!isOpen));
      menu.hidden = isOpen;
    });

    mount.querySelector("[data-account-logout]").addEventListener("click", () => {
      localStorage.removeItem(STORAGE_KEY);
      render();
      if (window.SapTetUI?.toast) {
        window.SapTetUI.toast({ message: "Bạn đã đăng xuất.", type: "success" });
      }
    });

    document.addEventListener("click", event => {
      if (!mount.contains(event.target)) {
        menu.hidden = true;
        button.setAttribute("aria-expanded", "false");
      }
    });
  }

  window.SapTetAccount = {
    setUser(user) {
      if (!user || !user.name) return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({
        name: user.name,
        email: user.email || ""
      }));
      render();
    },
    getUser: readUser,
    logout() {
      localStorage.removeItem(STORAGE_KEY);
      render();
    },
    storageKey: STORAGE_KEY
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", render);
  } else {
    render();
  }
})();
