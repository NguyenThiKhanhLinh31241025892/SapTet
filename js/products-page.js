
// SẮP TẾT — Combo catalog: API thật + lọc kết hợp + sắp xếp + giỏ hàng.
"use strict";

(function () {
  const $ = (selector) => document.querySelector(selector);

  const comboList = $("#combo-list");
  const searchInput = $("#combo-search");
  const categoryInput = $("#combo-category");
  const sortInput = $("#combo-sort");
  const minPriceInput = $("#combo-min-price");
  const maxPriceInput = $("#combo-max-price");
  const ratingInput = $("#combo-rating");
  const tasteInput = $("#combo-taste");
  const recipientInput = $("#combo-recipient");
  const promotionInput = $("#combo-promotion");
  const clearButton = $("#combo-clear-filters");
  const results = $("#combo-results");
  const notice = $("#combo-notice");
  const filterSection = $(".catalog-filter");
  const filterToggle = $("#combo-filter-toggle");
  const filterPanel = $("#combo-filter-panel");

  if (!comboList || !searchInput || !categoryInput || !sortInput ||
      !minPriceInput || !maxPriceInput || !ratingInput || !tasteInput ||
      !recipientInput || !promotionInput || !clearButton) {
    console.error("Thiếu thành phần catalog/bộ lọc trên products.html.");
    return;
  }

  let combos = [];

  const PRODUCT_THUMBNAILS = {
    "CB-001": "images/combo-khoi-xuan.webp",
    "CB-002": "images/combo-an-khang.png",
    "CB-003": "images/combo-thinh-vuong.webp",
    "CB-004": "images/combo-tra-xuan.png",
    "CB-005": "images/combo-mut-truyen-thong.png",
    "CB-006": "images/combo-hat-dinh-duong.png"
  };

  function formatVND(amount) {
    return `${new Intl.NumberFormat("vi-VN").format(Number(amount) || 0)}đ`;
  }

  function escapeHTML(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;").replace(/</g, "&lt;")
      .replace(/>/g, "&gt;").replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function normalizeText(value) {
    return String(value ?? "").normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/Đ/g, "D")
      .toLocaleLowerCase("vi-VN").trim();
  }

  function resolveImageURL(rawUrl) {
    if (!rawUrl) return "images/logo-sap-tet.png";
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
    return String(rawUrl).replace(/^\/+/, "");
  }

  function setFilterOpen(open) {
    if (!filterSection || !filterToggle || !filterPanel) return;

    filterSection.classList.toggle("is-open", open);
    filterToggle.setAttribute("aria-expanded", String(open));
    filterPanel.inert = !open;

    const label = filterToggle.querySelector(".catalog-filter__toggle-label");
    if (label) {
      label.textContent = open ? "Thu gọn bộ lọc" : "Hiển thị tiêu chí";
    }
  }

  if (filterToggle && filterPanel && filterSection) {
    setFilterOpen(false);

    filterToggle.addEventListener("click", () => {
      setFilterOpen(filterToggle.getAttribute("aria-expanded") !== "true");
    });
  }

  function populateSelect(select, values, placeholder) {
    if (!select) return;

    const current = select.value;

    select.innerHTML = `<option value="">${escapeHTML(placeholder)}</option>`;

    [...new Set(values.filter(
      value => value !== null && value !== undefined && value !== ""
    ))]
      .sort((a, b) => String(a).localeCompare(String(b), "vi"))
      .forEach(value => {
        const option = document.createElement("option");
        option.value = String(value);
        option.textContent = String(value);
        select.appendChild(option);
      });

    if ([...select.options].some(option => option.value === current)) {
      select.value = current;
    }
  }

  function populateFilters() {
    populateSelect(categoryInput, combos.map(p => p.category), "Tất cả danh mục");
    populateSelect(tasteInput, combos.map(p => p.taste), "Tất cả phong cách");
    populateSelect(recipientInput, combos.map(p => p.recipient), "Tất cả đối tượng");
  }

  // =========================================================
  // 1. RENDER PRODUCT CARDS
  // Đã gộp trải nghiệm xem 3D vào trang chi tiết sản phẩm.
  // =========================================================

  function renderProducts(list) {
    if (!list.length) {
      comboList.innerHTML = `
        <div class="catalog-empty st-state st-state--empty">
          <h3>Chưa tìm thấy hộp quà phù hợp</h3>
          <p>Hãy thử thay đổi điều kiện lọc hoặc xóa bộ lọc nhé.</p>
          <button type="button" class="catalog-empty__button" data-empty-clear>
            Xóa tất cả bộ lọc
          </button>
        </div>`;
      return;
    }

    comboList.innerHTML = list.map((product, index) => {
      const productId = String(product.code || product.id);
      const code = productId.trim().toUpperCase();
      const id = escapeHTML(productId);
      const name = escapeHTML(product.name);
      const category = escapeHTML(product.category || "Hộp quà Tết");

      const image =
        PRODUCT_THUMBNAILS[code] || product.imageUrl || product.image;

      const rating = Number(product.rating);
      const hasRating = Number.isFinite(rating) && rating > 0;
      const discount = Number(product.discountPercent) || 0;

      const detailURL =
        `product-detail.html?id=${encodeURIComponent(productId)}`;

      return `
        <article class="catalog-card st-glass-card st-glass-card--wine st-hover-card"
          data-reveal="up" data-reveal-delay="${index % 4 + 1}">

          <a class="catalog-card__image st-image-surface"
            href="${detailURL}"
            aria-label="Xem chi tiết ${name}">

            <img
              src="${escapeHTML(resolveImageURL(image))}"
              alt="${name}"
              loading="lazy">
          </a>

          <div class="catalog-card__body">

            <p class="catalog-card__tag">${category}</p>

            <h3>${name}</h3>

            <p class="catalog-card__price">
              ${formatVND(product.price)}
            </p>

            <div class="catalog-card__meta">
              <span class="catalog-card__rating">
                ${hasRating
                  ? `★ ${rating.toFixed(1)} / 5`
                  : "Chưa có đánh giá"}
              </span>

              ${discount > 0
                ? `<span class="catalog-card__discount">Giảm ${discount}%</span>`
                : ""}
            </div>

            <div class="catalog-card__actions">
              <a class="st-btn st-btn--outline st-btn--sm catalog-card__link"
                href="${detailURL}">
                Xem chi tiết →
              </a>
            </div>

            <button type="button"
              class="st-btn st-btn--primary st-btn--md st-btn--full catalog-card__add"
              data-add-cart="${id}">
              Thêm vào giỏ hàng
            </button>

          </div>
        </article>`;
    }).join("");

    if (window.SapTetUI && typeof window.SapTetUI.reveal === "function") {
      window.SapTetUI.reveal(comboList);
    }
  }

  // =========================================================
  // 2. FILTER & SORT
  // =========================================================

  function applyFilters() {
    const keyword = normalizeText(searchInput.value);
    const category = categoryInput.value;
    const taste = tasteInput.value;
    const recipient = recipientInput.value;

    const minPrice =
      minPriceInput.value === "" ? null : Number(minPriceInput.value);

    const maxPrice =
      maxPriceInput.value === "" ? null : Number(maxPriceInput.value);

    const minRating =
      ratingInput.value === "" ? null : Number(ratingInput.value);

    const promotion = promotionInput.value;

    let filtered = combos.filter(product => {
      const price = Number(product.price) || 0;
      const rating = Number(product.rating);
      const discount = Number(product.discountPercent) || 0;

      return normalizeText(product.name).includes(keyword) &&
        (!category || product.category === category) &&
        (!taste || product.taste === taste) &&
        (!recipient || product.recipient === recipient) &&
        (minPrice === null || price >= minPrice) &&
        (maxPrice === null || price <= maxPrice) &&
        (minRating === null ||
          (Number.isFinite(rating) && rating >= minRating)) &&
        (!promotion ||
          (promotion === "yes" ? discount > 0 : discount <= 0));
    });

    switch (sortInput.value) {
      case "price_asc":
        filtered.sort((a, b) => Number(a.price) - Number(b.price));
        break;

      case "price_desc":
        filtered.sort((a, b) => Number(b.price) - Number(a.price));
        break;

      case "rating_desc":
        filtered.sort(
          (a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0)
        );
        break;

      case "name_asc":
        filtered.sort(
          (a, b) => String(a.name).localeCompare(String(b.name), "vi")
        );
        break;
    }

    renderProducts(filtered);

    results.textContent =
      `Hiển thị ${filtered.length}/${combos.length} hộp quà`;

    notice.textContent = "";
  }

  // =========================================================
  // 3. CLEAR FILTERS
  // =========================================================

  function clearFilters() {
    searchInput.value = "";
    categoryInput.value = "";
    sortInput.value = "default";
    minPriceInput.value = "";
    maxPriceInput.value = "";
    ratingInput.value = "";
    tasteInput.value = "";
    recipientInput.value = "";
    promotionInput.value = "";

    applyFilters();
  }

  // =========================================================
  // 4. LOAD COMBOS FROM API
  // =========================================================

  async function loadCombosFromAPI() {
    comboList.innerHTML =
      '<p class="catalog-empty">Đang tải danh sách hộp quà...</p>';

    results.textContent = "";

    try {
      if (typeof window.apiRequest !== "function") {
        throw new Error(
          "Chưa nạp được API client. Kiểm tra api-config.js và api-client.js."
        );
      }

      const data = await window.apiRequest(
        "/products?type=combo&limit=50"
      );

      combos = Array.isArray(data?.items) ? data.items : [];

      populateFilters();
      applyFilters();

    } catch (error) {
      console.error("Lỗi API danh sách Combo:", error);

      comboList.innerHTML = `
        <div class="catalog-empty">
          <h3>Không tải được danh sách hộp quà</h3>
          <p>
            ${escapeHTML(error.message || "Không kết nối được với máy chủ.")}
          </p>
          <button type="button"
            class="catalog-empty__button"
            data-retry-load>
            Thử tải lại
          </button>
        </div>`;

      results.textContent = "Không thể tải danh sách hộp quà.";
    }
  }

  // =========================================================
  // 5. EVENT LISTENERS
  // =========================================================

  [
    [searchInput, "input"],
    [categoryInput, "change"],
    [sortInput, "change"],
    [minPriceInput, "input"],
    [maxPriceInput, "input"],
    [ratingInput, "change"],
    [tasteInput, "change"],
    [recipientInput, "change"],
    [promotionInput, "change"]
  ].forEach(([element, eventName]) => {
    element.addEventListener(eventName, applyFilters);
  });

  clearButton.addEventListener("click", clearFilters);

  // =========================================================
  // 6. ADD TO CART
  // =========================================================

  comboList.addEventListener("click", event => {
    if (event.target.closest("[data-empty-clear]")) {
      clearFilters();
      return;
    }

    if (event.target.closest("[data-retry-load]")) {
      loadCombosFromAPI();
      return;
    }

    const button = event.target.closest("button[data-add-cart]");
    if (!button) return;

    const id = button.dataset.addCart;

    if (typeof window.addToCart !== "function") {
      notice.textContent =
        "Chưa nạp được chức năng giỏ hàng. Vui lòng thử lại.";
      return;
    }

    const ok = window.addToCart(id);

    const chosen = combos.find(
      product => String(product.code || product.id) === id
    );

    if (ok && chosen) {
      if (window.SapTetUI &&
          typeof window.SapTetUI.toast === "function") {

        window.SapTetUI.toast({
          message: `Đã thêm ${chosen.name} vào giỏ hàng.`,
          type: "success"
        });

      } else {
        notice.textContent =
          `Đã thêm ${chosen.name} vào giỏ hàng.`;
      }

    } else {
      notice.textContent =
        "Không thể thêm sản phẩm vào giỏ hàng.";
    }
  });

  // Khởi chạy
  loadCombosFromAPI();

})();
