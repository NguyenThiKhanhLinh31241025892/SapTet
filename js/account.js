/* SẮP TẾT — Account navigation, profile & order history */
(() => {
  "use strict";
  const $ = (selector, scope = document) => scope.querySelector(selector);
  let currentUser = null;
  let currentProfile = null;
  let sessionError = null;
  let refreshing = null;
  let cachedOrders = [];
  let cachedCounts = {
    all: 0,
    pending_payment: 0,
    pending_delivery: 0,
    shipping: 0,
    completed: 0
  };
  let activeOrderStatus = "all";

  const readUser = () => currentUser;

  function notify(message, type = "info") {
    window.SapTetUI?.toast({ message, type });
  }

  const escapeHTML = value =>
    String(value ?? "").replace(/[&<>"']/g, c => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[c]));

  const formatVND = amount =>
    `${Number(amount || 0).toLocaleString("vi-VN")}đ`;

  const formatDateTime = value => {
    if (!value) return "—";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return d.toLocaleString("vi-VN", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  };

  async function refreshSession() {
    if (refreshing) return refreshing;
    refreshing = (async () => {
      sessionError = null;
      try {
        const data = await window.apiRequest("/auth/me");
        const user = data?.user;
        currentUser = user ? { ...user, name: user.fullName } : null;
      } catch (error) {
        currentUser = null;
        if (error.status !== 401) sessionError = error;
      }
      renderHeader();
      return currentUser;
    })();
    try {
      return await refreshing;
    } finally {
      refreshing = null;
    }
  }

  const icon =
    '<svg class="login-icon" xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"></circle><path d="M5 21v-2a7 7 0 0 1 14 0v2"></path></svg>';

  function renderHeader() {
    const mount = $("[data-account-nav]");
    if (!mount) return;
    const user = readUser();
    if (!user || !user.name) {
      mount.innerHTML = `<a class="login-link account-login-link" href="login.html" aria-label="Đăng nhập hoặc đăng ký" title="Đăng nhập / Đăng ký">${icon}<span class="login-text">Đăng nhập / Đăng ký</span></a>`;
      return;
    }
    const isAdmin = ["admin", "quản trị viên"].includes(
      String(user.role || "").trim().toLowerCase()
    );
    mount.innerHTML = `<div class="account-user-wrap">
      <button class="account-user-button" type="button" aria-label="Mở tài khoản" title="Tài khoản" aria-expanded="false" aria-haspopup="true">${icon}<span class="login-text">${escapeHTML(user.name)}</span><svg class="account-chevron" viewBox="0 0 20 20" aria-hidden="true"><path d="m5 7 5 5 5-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
      <div class="account-user-menu" hidden><span class="account-user-menu-name">${escapeHTML(user.name)}</span>${isAdmin ? `<a href="admin/products.html">Quản trị hệ thống</a>` : `<a href="account.html">Tài khoản của tôi</a><a href="order-tracking.html">Tra cứu đơn hàng</a>`}<button type="button" data-account-logout>Đăng xuất</button></div>
    </div>`;
    const button = $(".account-user-button", mount);
    const menu = $(".account-user-menu", mount);
    button.addEventListener("click", () => {
      const open = button.getAttribute("aria-expanded") === "true";
      button.setAttribute("aria-expanded", String(!open));
      menu.hidden = open;
    });
    $("[data-account-logout]", mount).addEventListener("click", logout);
    document.addEventListener("click", event => {
      if (!mount.contains(event.target)) {
        menu.hidden = true;
        button.setAttribute("aria-expanded", "false");
      }
    });
  }

  async function logout() {
    const user = await refreshSession();
    if (sessionError) {
      notify("Không thể xác minh phiên để đăng xuất. Hãy thử lại.", "error");
      return;
    }
    if (user) {
      try {
        await window.apiRequest("/auth/logout", { method: "POST" });
      } catch (error) {
        notify(error.message || "Không thể đăng xuất.", "error");
        return;
      }
    }
    currentUser = null;
    currentProfile = null;
    renderHeader();
    notify("Bạn đã đăng xuất.", "success");
    if (document.body.classList.contains("page-account")) {
      location.href = "login.html";
    }
  }

  function applyProfileToUI(profile) {
    const user = readUser();
    const displayName =
      profile?.fullName || user?.name || user?.fullName || "Quý khách";

    document
      .querySelectorAll("[data-account-name], [data-account-welcome]")
      .forEach(el => {
        el.textContent = displayName;
      });

    const avatar = $("[data-account-avatar]");
    if (avatar) {
      const initials = displayName
        .split(/\s+/)
        .filter(Boolean)
        .slice(-2)
        .map(part => part[0])
        .join("")
        .toUpperCase();
      avatar.textContent = initials || "ST";
    }

    if (currentUser && profile?.fullName) {
      currentUser.name = profile.fullName;
      currentUser.fullName = profile.fullName;
      renderHeader();
    }

    const nameInput = $("#profile-name");
    if (!nameInput) return;

    const birthdayFallback =
      profile?.birthday ||
      localStorage.getItem(`sapTetBirthday_${user?.id || "guest"}`) ||
      "";

    nameInput.value = profile?.fullName || user?.name || "";
    $("#profile-email").value = profile?.email || user?.email || "";
    $("#profile-phone").value = profile?.phone || "";
    $("#profile-birthday").value = birthdayFallback;
    $("#profile-address").value = profile?.address || "";
  }

  async function loadProfile() {
    try {
      const res = await window.apiRequest("/account/profile");
      currentProfile = res?.profile || null;
      applyProfileToUI(currentProfile);
    } catch (error) {
      applyProfileToUI(null);
      notify(error.message || "Không thể tải hồ sơ cá nhân.", "error");
    }
  }

  function renderOrderCounts() {
    Object.entries(cachedCounts).forEach(([key, count]) => {
      const badge = document.querySelector(`[data-order-count="${key}"]`);
      if (badge) badge.textContent = String(count);
    });
    document.querySelectorAll("[data-overview-order-count]").forEach(el => {
      el.textContent = String(cachedCounts.all || 0);
    });
  }

  function renderOrdersList() {
    const container = $("[data-orders-list]");
    if (!container) return;

    const list =
      activeOrderStatus === "all"
        ? cachedOrders
        : cachedOrders.filter(o => o.statusKey === activeOrderStatus);

    if (!list.length) {
      container.innerHTML = `<div class="account-empty">
        <span class="account-empty__icon">▤</span>
        <h3>Chưa có đơn hàng ở trạng thái này</h3>
        <p>Các đơn hàng phù hợp sẽ hiển thị tại đây ngay khi bạn đặt mua.</p>
        <a class="account-btn account-btn--primary" href="products.html">Khám phá hộp quà</a>
      </div>`;
      return;
    }

    container.innerHTML = list
      .map(order => {
        const itemsHtml = order.items
          .map(item => {
            const customHtml =
              item.isCustom && item.contents?.length
                ? `<ul class="order-item__contents">${item.contents
                    .map(
                      c =>
                        `<li>• ${escapeHTML(c.name)} × ${c.quantity} (${formatVND(c.unitPrice)})</li>`
                    )
                    .join("")}</ul>`
                : "";
            const cardHtml = item.cardName
              ? `<p class="order-item__card">Thiệp: ${escapeHTML(item.cardName)}${
                  item.cardMessage ? ` — "${escapeHTML(item.cardMessage)}"` : ""
                }</p>`
              : "";
            return `<div class="order-item-row">
              <img class="order-item__thumb" src="${escapeHTML(item.imageUrl)}" alt="${escapeHTML(item.name)}" onerror="this.src='images/logo-sap-tet.png'">
              <div class="order-item__info">
                <strong>${escapeHTML(item.name)}</strong>
                <span class="order-item__meta">Số lượng: ${item.quantity} × ${formatVND(item.unitPrice)}</span>
                ${cardHtml}
                ${customHtml}
              </div>
              <div class="order-item__price">${formatVND(item.subtotal)}</div>
            </div>`;
          })
          .join("");

        const shippingHtml = order.shipping
          ? `<div class="order-detail-box">
              <h4>Thông tin nhận hàng & Vận chuyển</h4>
              <p><strong>Người nhận:</strong> ${escapeHTML(order.shipping.receiverName)} (${escapeHTML(order.shipping.phone)})</p>
              <p><strong>Địa chỉ:</strong> ${escapeHTML(order.shipping.address)}</p>
              <p><strong>Đơn vị vận chuyển:</strong> ${escapeHTML(order.shipping.carrier)}${
                order.shipping.trackingCode
                  ? ` — Mã vận đơn: <code>${escapeHTML(order.shipping.trackingCode)}</code>`
                  : ""
              }</p>
            </div>`
          : "";

        return `<article class="order-card" data-order-id="${order.orderId}">
          <header class="order-card__header">
            <div>
              <strong class="order-card__code">Đơn hàng #${escapeHTML(order.orderCode)}</strong>
              <span class="order-card__date">Đặt lúc: ${escapeHTML(formatDateTime(order.orderDate))}</span>
            </div>
            <span class="order-badge order-badge--${escapeHTML(order.statusKey)}">${escapeHTML(order.statusLabel)}</span>
          </header>

          <div class="order-card__items">${itemsHtml}</div>

          <div class="order-card__summary">
            <span>Thanh toán: <strong>${escapeHTML(order.payment.method)}</strong> (${escapeHTML(order.payment.status)})</span>
            <span>Tổng thanh toán: <strong class="order-card__total">${formatVND(order.totalAmount)}</strong></span>
          </div>

          <div class="order-card__actions">
            <button type="button" class="account-btn account-btn--outline order-toggle-detail" data-toggle-order="${order.orderId}">Xem chi tiết đơn hàng</button>
            <a class="account-btn account-btn--outline" href="order-tracking.html?orderId=${encodeURIComponent(order.orderId)}">Theo dõi đơn hàng</a>
          </div>

          <div class="order-card__detail" id="order-detail-${order.orderId}" hidden>
            ${shippingHtml}
            <div class="order-detail-box">
              <h4>Chi tiết thanh toán</h4>
              ${order.voucherCode ? `<p><strong>Mã ưu đãi:</strong> ${escapeHTML(order.voucherCode)} (-${formatVND(order.discountAmount)})</p>` : ""}
              ${order.shipping ? `<p><strong>Phí vận chuyển:</strong> ${formatVND(order.shipping.shippingFee)}</p>` : ""}
              ${order.note ? `<p><strong>Ghi chú:</strong> ${escapeHTML(order.note)}</p>` : ""}
              <p><strong>Tổng cộng:</strong> ${formatVND(order.totalAmount)}</p>
            </div>
          </div>
        </article>`;
      })
      .join("");

    container.querySelectorAll("[data-toggle-order]").forEach(btn => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.toggleOrder;
        const detail = $(`#order-detail-${id}`);
        if (!detail) return;
        const willOpen = detail.hidden;
        detail.hidden = !willOpen;
        btn.textContent = willOpen ? "Thu gọn chi tiết" : "Xem chi tiết đơn hàng";
      });
    });
  }

  async function loadOrders() {
    const container = $("[data-orders-list]");
    if (container) {
      container.innerHTML = `<p class="account-panel-desc">Đang tải danh sách đơn hàng...</p>`;
    }
    try {
      const res = await window.apiRequest("/account/orders?status=all");
      cachedOrders = res?.orders || [];
      if (res?.counts) {
        cachedCounts = res.counts;
      }
      renderOrderCounts();
      renderOrdersList();
    } catch (error) {
      if (container) {
        container.innerHTML = `<div class="account-empty">
          <span class="account-empty__icon">▤</span>
          <h3>Không thể tải đơn hàng</h3>
          <p>${escapeHTML(error.message || "Vui lòng thử lại sau.")}</p>
        </div>`;
      }
    }
  }

  async function initDashboard() {
    if (!document.body.classList.contains("page-account")) return;

    applyProfileToUI(null);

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
      tabs.forEach(tab =>
        tab.classList.toggle("is-active", tab.dataset.accountTab === name)
      );
      moveIndicator(tabs.find(tab => tab.dataset.accountTab === name));
      panels.forEach(panel => {
        const active = panel.dataset.accountPanel === name;
        panel.classList.toggle("is-active", active);
        panel.hidden = !active;
      });
      if (name === "recent" && window.SapTetRecentlyViewed) {
        document
          .querySelectorAll("[data-recently-viewed]")
          .forEach(container => window.SapTetRecentlyViewed.render(container));
      }
      if (name === "orders") {
        renderOrdersList();
      }
    }

    tabs.forEach(tab =>
      tab.addEventListener("click", () => activate(tab.dataset.accountTab))
    );
    requestAnimationFrame(() =>
      moveIndicator(tabs.find(tab => tab.classList.contains("is-active")))
    );
    window.addEventListener("resize", () =>
      moveIndicator(tabs.find(tab => tab.classList.contains("is-active")))
    );
    document.querySelectorAll("[data-go-tab]").forEach(button =>
      button.addEventListener("click", () => activate(button.dataset.goTab))
    );

    // Chuyển tab 5 trạng thái đơn hàng
    document.querySelectorAll("[data-order-status]").forEach(btn => {
      btn.addEventListener("click", () => {
        activeOrderStatus = btn.dataset.orderStatus || "all";
        document
          .querySelectorAll("[data-order-status]")
          .forEach(el => el.classList.toggle("is-active", el === btn));
        renderOrdersList();
      });
    });

    // Lưu cập nhật hồ sơ cá nhân lên MySQL
    $("#account-profile-form").addEventListener("submit", async event => {
      event.preventDefault();
      const messageEl = $("#profile-message");
      const submitBtn = event.target.querySelector('button[type="submit"]');
      const fullName = $("#profile-name").value.trim();
      const phone = $("#profile-phone").value.trim();
      const birthday = $("#profile-birthday").value.trim();
      const address = $("#profile-address").value.trim();

      submitBtn.disabled = true;
      messageEl.textContent = "Đang lưu thay đổi...";

      try {
        const res = await window.apiRequest("/account/profile", {
          method: "PUT",
          body: { fullName, phone, birthday, address }
        });
        currentProfile = res?.profile || null;
        if (birthday && currentUser?.id) {
          localStorage.setItem(`sapTetBirthday_${currentUser.id}`, birthday);
        } else if (!birthday && currentUser?.id) {
          localStorage.removeItem(`sapTetBirthday_${currentUser.id}`);
        }
        applyProfileToUI(currentProfile);
        messageEl.textContent = "Đã lưu thông tin hồ sơ thành công.";
        notify("Cập nhật hồ sơ thành công!", "success");
      } catch (error) {
        messageEl.textContent = error.message || "Không thể lưu hồ sơ.";
        notify(error.message || "Lỗi cập nhật hồ sơ.", "error");
      } finally {
        submitBtn.disabled = false;
      }
    });

    document
      .querySelectorAll("[data-clear-recently-viewed]")
      .forEach(button =>
        button.addEventListener("click", () => {
          window.SapTetRecentlyViewed?.clear();
          updateRecentCount();
        })
      );

    $("[data-account-page-logout]")?.addEventListener("click", logout);
    updateRecentCount();

    await Promise.all([loadProfile(), loadOrders()]);
  }

  function updateRecentCount() {
    const count = window.SapTetRecentlyViewed?.getAll().length || 0;
    document.querySelectorAll("[data-recent-count]").forEach(el => {
      el.textContent = String(count);
    });
  }

  window.SapTetAccount = { getUser: readUser, refreshSession, logout };

  document.addEventListener("DOMContentLoaded", async () => {
    try {
      localStorage.removeItem("sapTetAccount");
    } catch (_) {}
    if (
      !$("[data-account-nav]") &&
      !document.body.classList.contains("page-account")
    ) {
      return;
    }
    renderHeader();
    const user = await refreshSession();
    if (document.body.classList.contains("page-account")) {
      if (sessionError) {
        $(".account-layout").hidden = true;
        $(".account-intro-copy").textContent =
          "Không thể kiểm tra phiên. Vui lòng tải lại trang.";
        return;
      }
      if (!user) {
        location.replace("login.html");
        return;
      }
      initDashboard();
    }
  });
})();