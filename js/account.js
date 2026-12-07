/* SẮP TẾT — Account navigation and dashboard */
(() => {
  "use strict";
  const STORAGE_KEY = "sapTetAccount";
  const PROFILE_KEY = "sapTetAccountProfile";
  const $ = (selector, scope=document) => scope.querySelector(selector);
  const readUser = () => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "null"); }
    catch (_) { return null; }
  };
  const readProfile = () => {
    try { return JSON.parse(localStorage.getItem(PROFILE_KEY) || "{}"); }
    catch (_) { return {}; }
  };
  const escapeHTML = value => String(value || "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const icon = '<svg class="login-icon" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M5 21v-2a7 7 0 0 1 14 0v2"></path></svg>';

  function renderHeader() {
    const mount = $("[data-account-nav]");
    if (!mount) return;
    const user = readUser();
    if (!user || !user.name) {
      mount.innerHTML = `<a class="login-link account-login-link" href="login.html">${icon}<span class="login-text">Đăng nhập / Đăng ký</span></a>`;
      return;
    }
    mount.innerHTML = `<div class="account-user-wrap">
      <button class="account-user-button" type="button" aria-expanded="false" aria-haspopup="true">${icon}<span class="login-text">${escapeHTML(user.name)}</span><svg class="account-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <div class="account-user-menu" hidden><span class="account-user-menu-name">${escapeHTML(user.name)}</span><a href="account.html">Tài khoản của tôi</a><button type="button" data-account-logout>Đăng xuất</button></div>
    </div>`;
    const button = $(".account-user-button", mount), menu = $(".account-user-menu", mount);
    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!open)); menu.hidden = open;
    });
    $("[data-account-logout]", mount).addEventListener("click", logout);
    document.addEventListener("click", event => {
      if (!mount.contains(event.target)) { menu.hidden = true; button.setAttribute("aria-expanded", "false"); }
    });
  }

  function logout() {
    localStorage.removeItem(STORAGE_KEY);
    renderHeader();
    if (window.SapTetUI?.toast) window.SapTetUI.toast({message:"Bạn đã đăng xuất.",type:"success"});
    if (document.body.classList.contains("page-account")) window.location.href = "login.html";
  }

  function initDashboard() {
    if (!document.body.classList.contains("page-account")) return;
    const user = readUser();
    const profile = readProfile();
    const displayName = profile.name || user?.name || "Quý khách";
    document.querySelectorAll("[data-account-name], [data-account-welcome]").forEach(el => el.textContent = displayName);
    const avatar = $("[data-account-avatar]");
    if (avatar) avatar.textContent = displayName.split(/\s+/).slice(-2).map(part => part[0]).join("").toUpperCase();

    $("#profile-name").value = profile.name || user?.name || "";
    $("#profile-email").value = user?.email || "";
    $("#profile-phone").value = profile.phone || "";
    $("#profile-birthday").value = profile.birthday || "";
    $("#profile-address").value = profile.address || "";

    const tabs = [...document.querySelectorAll("[data-account-tab]")];
    const panels = [...document.querySelectorAll("[data-account-panel]")];
    function moveIndicator(activeTab) {
      const menu = $(".account-menu");
      if (!menu || !activeTab) return;
      menu.style.setProperty("--indicator-top", `${activeTab.offsetTop}px`);
      menu.style.setProperty("--indicator-height", `${activeTab.offsetHeight}px`);
      menu.style.setProperty("--indicator-left", `${activeTab.offsetLeft}px`);
      menu.style.setProperty("--indicator-width", `${activeTab.offsetWidth}px`);
    }
    function activate(name) {
      tabs.forEach(tab => tab.classList.toggle("is-active", tab.dataset.accountTab === name));
      moveIndicator(tabs.find(tab => tab.dataset.accountTab === name));
      panels.forEach(panel => {
        const active = panel.dataset.accountPanel === name;
        panel.classList.toggle("is-active", active);
        panel.hidden = !active;
      });
      if (name === "recent" && window.SapTetRecentlyViewed) {
        document.querySelectorAll("[data-recently-viewed]").forEach(container => window.SapTetRecentlyViewed.render(container));
      }
    }
    tabs.forEach(tab => tab.addEventListener("click", () => activate(tab.dataset.accountTab)));
    requestAnimationFrame(() => moveIndicator(tabs.find(tab => tab.classList.contains("is-active"))));
    window.addEventListener("resize", () => moveIndicator(tabs.find(tab => tab.classList.contains("is-active"))));
    document.querySelectorAll("[data-go-tab]").forEach(button => button.addEventListener("click", () => activate(button.dataset.goTab)));

    $("#account-profile-form").addEventListener("submit", event => {
      event.preventDefault();
      const updated = {
        name: $("#profile-name").value.trim(),
        phone: $("#profile-phone").value.trim(),
        birthday: $("#profile-birthday").value,
        address: $("#profile-address").value.trim()
      };
      if (updated.name.length < 2) {
        $("#profile-message").textContent = "Vui lòng nhập họ và tên hợp lệ.";
        return;
      }
      localStorage.setItem(PROFILE_KEY, JSON.stringify(updated));
      const current = readUser();
      if (current) {
        current.name = updated.name;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(current));
      }
      document.querySelectorAll("[data-account-name], [data-account-welcome]").forEach(el => el.textContent = updated.name);
      if (avatar) avatar.textContent = updated.name.split(/\s+/).slice(-2).map(part => part[0]).join("").toUpperCase();
      renderHeader();
      $("#profile-message").textContent = "Thông tin đã được lưu.";
      if (window.SapTetUI?.toast) window.SapTetUI.toast({message:"Đã cập nhật thông tin cá nhân.",type:"success"});
    });

    document.querySelectorAll("[data-clear-recently-viewed]").forEach(button => button.addEventListener("click", () => {
      window.SapTetRecentlyViewed?.clear();
      updateRecentCount();
    }));
    $("[data-account-page-logout]")?.addEventListener("click", logout);
    updateRecentCount();
  }

  function updateRecentCount() {
    const count = window.SapTetRecentlyViewed?.getAll().length || 0;
    document.querySelectorAll("[data-recent-count]").forEach(el => el.textContent = String(count));
  }

  window.SapTetAccount = {
    setUser(user) {
      if (!user || !user.name) return;
      localStorage.setItem(STORAGE_KEY, JSON.stringify({name:user.name,email:user.email || ""}));
      renderHeader();
    },
    getUser: readUser,
    logout,
    storageKey: STORAGE_KEY
  };

  document.addEventListener("DOMContentLoaded", () => {
    renderHeader();
    initDashboard();
  });
})();
