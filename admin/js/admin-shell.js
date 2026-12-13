/* SẮP TẾT ADMIN — shared Wine Glass navigation shell. */
(function () {
  "use strict";
  const body = document.body;
  if (!body || !body.classList.contains("st-admin")) return;

  const pages = [
    { key: "index", href: "index.html", label: "Tổng quan", icon: "⌂" },
    { key: "products", href: "products.html", label: "Sản phẩm & Combo", icon: "▧" },
    { key: "categories", href: "categories.html", label: "Danh mục", icon: "▦" },
    { key: "orders", href: "orders.html", label: "Đơn hàng", icon: "▤" },
    { key: "promotions", href: "promotions.html", label: "Voucher & Ưu đãi", icon: "◇" },
    { key: "users", href: "users.html", label: "Người dùng", icon: "♙" }
  ];
  const titles = {
    index: ["Tổng quan", "TỔNG QUAN HỆ THỐNG", "Theo dõi hoạt động kinh doanh Sắp Tết."],
    products: ["Quản lý sản phẩm", "DANH MỤC SẢN PHẨM", "Quản lý sản phẩm, combo, thiệp và mẫu hộp."],
    categories: ["Quản lý danh mục", "TỔ CHỨC DANH MỤC", "Quản lý cấu trúc danh mục sản phẩm."],
    orders: ["Quản lý đơn hàng", "VẬN HÀNH ĐƠN HÀNG", "Theo dõi và xử lý các đơn hàng của khách."],
    promotions: ["Voucher & ưu đãi", "QUẢN LÝ KHUYẾN MÃI", "Thiết lập và theo dõi chương trình ưu đãi."],
    users: ["Quản lý người dùng", "KHÁCH HÀNG & TÀI KHOẢN", "Quản lý hồ sơ và trạng thái tài khoản."]
  };
  const key = body.dataset.adminPage || "index";
  const current = titles[key] || titles.index;

  const sidebar = document.createElement("aside");
  sidebar.className = "admin-sidebar st-glass-panel st-glass-panel--wine";
  sidebar.setAttribute("aria-label", "Điều hướng quản trị");
  sidebar.innerHTML = `
    <a class="admin-brand" href="index.html" aria-label="Sắp Tết Admin — Tổng quan">
      <span class="admin-brand-mark" aria-hidden="true"><img src="../images/sap-tet-logo-white.png" alt=""></span>
      <span class="admin-brand-copy"><strong>SẮP TẾT</strong><span>ADMIN WORKSPACE</span></span>
    </a>
    <nav class="admin-nav" aria-label="Menu chính">
      <span class="admin-nav-label">Workspace</span>
      ${pages.map(item => `<a class="admin-nav-link" href="${item.href}" ${item.key === key ? 'aria-current="page"' : ""}><span class="admin-nav-icon" aria-hidden="true">${item.icon}</span><span>${item.label}</span></a>`).join("")}
    </nav>
    <div class="admin-sidebar-footer">
      <span class="admin-nav-label">Website</span>
      <a href="../index.html">↗ &nbsp; Xem cửa hàng Sắp Tết</a>
    </div>`;
  const scrim = document.createElement("div");
  scrim.className = "admin-sidebar-scrim";
  scrim.setAttribute("aria-hidden", "true");

  const topbar = document.createElement("div");
  topbar.className = "admin-topbar st-glass-panel st-glass-panel--cream";
  topbar.innerHTML = `
    <div class="admin-topbar-left">
      <button class="admin-menu-toggle st-btn st-btn--ghost st-btn--sm" type="button" aria-label="Mở menu" aria-expanded="false">☰</button>
      <div><span class="admin-topbar-eyebrow">${current[1]}</span><strong class="admin-topbar-title">${current[0]}</strong></div>
    </div>
    <span class="admin-topbar-meta">SẮP TẾT · ADMIN</span>`;

  body.insertBefore(sidebar, body.firstChild);
  body.insertBefore(scrim, sidebar.nextSibling);
  const main = body.querySelector("main.container, .container");
  if (main) {
    body.insertBefore(topbar, main);
  } else {
    body.appendChild(topbar);
  }
  const toggle = topbar.querySelector(".admin-menu-toggle");
  const close = () => {
    body.classList.remove("admin-nav-open");
    toggle.setAttribute("aria-expanded", "false");
  };
  toggle.addEventListener("click", () => {
    const open = body.classList.toggle("admin-nav-open");
    toggle.setAttribute("aria-expanded", String(open));
  });
  scrim.addEventListener("click", close);
  sidebar.querySelectorAll("a").forEach(link => link.addEventListener("click", close));
  document.addEventListener("keydown", event => { if (event.key === "Escape") close(); });
})();