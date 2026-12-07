/* SẮP TẾT — Recently viewed products */
(() => {
  "use strict";
  const KEY = "sapTetRecentlyViewed";
  const LIMIT = 8;

  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(KEY) || "[]");
      return Array.isArray(value) ? value : [];
    } catch (_) { return []; }
  };

  const write = items => {
    try { localStorage.setItem(KEY, JSON.stringify(items.slice(0, LIMIT))); }
    catch (error) { console.warn("Không thể lưu lịch sử sản phẩm đã xem:", error); }
  };

  const record = product => {
    if (!product || !(product.id || product.code) || !product.name) return;
    const id = String(product.code || product.id);
    const item = {
      id, name: String(product.name), price: Number(product.price) || 0,
      image: String(product.imageUrl || product.image || "images/logo-sap-tet.png"),
      category: String(product.category || "Hộp quà Tết"),
      viewedAt: Date.now()
    };
    const items = read().filter(row => String(row.id) !== id);
    items.unshift(item);
    write(items);
  };

  const escape = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[c]));
  const price = value => new Intl.NumberFormat("vi-VN").format(Number(value) || 0) + "đ";

  const render = container => {
    if (!container) return;
    const items = read();
    if (!items.length) {
      container.innerHTML = '<div class="account-empty"><span class="account-empty__icon">✦</span><h3>Chưa có sản phẩm nào</h3><p>Những hộp quà bạn xem sẽ được lưu tại đây để dễ dàng tìm lại.</p><a class="account-btn account-btn--primary" href="products.html">Khám phá hộp quà</a></div>';
      return;
    }
    const limit = Number(container.dataset.recentLimit) || items.length;
    container.innerHTML = items.slice(0, limit).map(item => {
      const id = encodeURIComponent(item.id);
      const image = escape(item.image);
      const name = escape(item.name);
      return `<article class="recent-card">
        <a class="recent-card__image" href="product-detail.html?id=${id}"><img src="${image}" alt="${name}" loading="lazy"></a>
        <div class="recent-card__content">
          <span class="recent-card__category">${escape(item.category)}</span>
          <h3><a href="product-detail.html?id=${id}">${name}</a></h3>
          <p>${price(item.price)}</p>
        </div>
      </article>`;
    }).join("");
  };

  window.SapTetRecentlyViewed = {
    record, getAll: read, render,
    clear() { localStorage.removeItem(KEY); render(document.querySelector("[data-recently-viewed]")); },
    storageKey: KEY
  };
  document.addEventListener("DOMContentLoaded", () => render(document.querySelector("[data-recently-viewed]")));
})();
