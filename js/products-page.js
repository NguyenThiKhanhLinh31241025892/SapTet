// SẮP TẾT - Combo phối sẵn từ API (dùng apiRequest chung của nhóm), tìm kiếm / lọc / sắp xếp và thêm giỏ.
"use strict";

(function () {
  const comboList = document.querySelector("#combo-list");
  const searchInput = document.querySelector("#combo-search");
  const categoryInput = document.querySelector("#combo-category");
  const sortInput = document.querySelector("#combo-sort");
  const results = document.querySelector("#combo-results");
  const notice = document.querySelector("#combo-notice");

  let combos = [];
  // Ánh xạ ảnh thumbnail theo mã sản phẩm
  const PRODUCT_THUMBNAILS = {
    "CB-001": "images/combo-khoi-xuan.webp",
    "CB-002": "images/combo-an-khang.png",
    "CB-003": "images/combo-thinh-vuong.webp",
    "CB-004": "images/combo-tra-xuan.png",
    "CB-005": "images/combo-mut-truyen-thong.png",
    "CB-006": "images/combo-hat-dinh-duong.png"
  };

  function formatVND(amount) {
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

  function normalizeText(value) {
    return String(value ?? "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLocaleLowerCase("vi-VN")
      .trim();
  }

  function resolveImageURL(rawUrl) {
    if (!rawUrl) return "images/logo-sap-tet.png";
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
    return rawUrl.replace(/^\/+/, "");
  }

  function renderProducts(list) {
    if (!comboList) return;
    if (!Array.isArray(list) || list.length === 0) {
      comboList.innerHTML = '<p class="catalog-empty st-state st-state--empty">Không tìm thấy hộp quà phù hợp với điều kiện đã chọn.</p>';
      return;
    }

    comboList.innerHTML = list.map((product, index) => {
      const productId = String(product.code || product.id);
      const id = escapeHTML(productId);
      const name = escapeHTML(product.name);
      const productCode = productId.trim().toUpperCase();

      const has3DModel = [
        "CB-001",
        "CB-002",
        "CB-003",
        "CB-004",
        "CB-005",
        "CB-006"
      ].includes(productCode);

      const threeDButton = has3DModel
        ? `
    <button
      type="button"
      class="st-btn st-btn--outline st-btn--sm catalog-card__3d"
      data-view-3d
      data-product-code="${escapeHTML(productCode)}"
      aria-label="Xem mô hình 3D ${name}">
      <span aria-hidden="true">◇</span> Xem 3D
    </button>
  `
        : "";
      const category = escapeHTML(product.category || "Hộp quà Tết");
      const thumbnailPath =
        PRODUCT_THUMBNAILS[productCode] ||
        product.imageUrl ||
        product.image;

      const imageSrc = escapeHTML(resolveImageURL(thumbnailPath));
      const detailURL = `product-detail.html?id=${encodeURIComponent(productId)}`;

      return `
        <article class="catalog-card st-glass-card st-glass-card--wine st-hover-card" data-reveal="up" data-reveal-delay="${index % 4 + 1}">
          <a class="catalog-card__image st-image-surface" href="${detailURL}" aria-label="Xem chi tiết ${name}">
            <img src="${imageSrc}" alt="${name}" loading="lazy">
          </a>
          <div class="catalog-card__body">
            <p class="catalog-card__tag">${category}</p>
            <h3>${name}</h3>
            <p class="catalog-card__price">${formatVND(product.price)}</p>
           <a class="st-btn st-btn--outline st-btn--sm catalog-card__link"
   href="${detailURL}">
   Xem chi tiết →
</a>

${threeDButton}

<button
  type="button"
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

  function populateCategories(list) {
    categoryInput.innerHTML = '<option value="">Tất cả danh mục</option>';
    const uniqueCategories = Array.from(
      new Set(list.map((product) => product.category).filter(Boolean))
    );
    uniqueCategories.forEach((category) => {
      const option = document.createElement("option");
      option.value = category;
      option.textContent = category;
      categoryInput.appendChild(option);
    });
  }

  function applyFilters() {
    const search = normalizeText(searchInput.value);
    const category = categoryInput.value;
    const sorted = combos.filter((product) =>
      normalizeText(product.name).includes(search) && (!category || product.category === category)
    );

    if (sortInput.value === "asc") sorted.sort((a, b) => Number(a.price) - Number(b.price));
    if (sortInput.value === "desc") sorted.sort((a, b) => Number(b.price) - Number(a.price));

    renderProducts(sorted);
    results.textContent = `Hiển thị ${sorted.length}/${combos.length} hộp quà`;
    notice.textContent = "";
  }

  async function loadCombosFromAPI() {
    comboList.innerHTML = '<p class="catalog-empty">Đang tải danh sách hộp quà...</p>';
    results.textContent = "";

    try {
      const data = await window.apiRequest("/products?type=combo&limit=100");
      combos = Array.isArray(data?.items) ? data.items : [];
      populateCategories(combos);
      applyFilters();
    } catch (error) {
      console.error("Lỗi khi gọi API /products?type=combo:", error);
      comboList.innerHTML = `<p class="catalog-empty">${escapeHTML(error.message || "Không kết nối được với máy chủ.")}</p>`;
      results.textContent = "Hiển thị 0/0 hộp quà";
    }
  }

  if (!comboList || !searchInput || !categoryInput || !sortInput) {
    console.error("Thiếu vùng danh sách hoặc bộ lọc trên products.html");
    return;
  }

  searchInput.addEventListener("input", applyFilters);
  categoryInput.addEventListener("change", applyFilters);
  sortInput.addEventListener("change", applyFilters);

  comboList.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-add-cart]");
    if (!button) return;
    const id = button.dataset.addCart;

    if (typeof window.addToCart !== "function") {
      notice.textContent = "Chưa nạp được chức năng giỏ hàng. Vui lòng thử lại.";
      return;
    }

    const ok = window.addToCart(id);
    const chosen = combos.find((product) => String(product.code || product.id) === id);
    if (ok && chosen) {
      if (window.SapTetUI && typeof window.SapTetUI.toast === "function") {
        window.SapTetUI.toast({ message: `Đã thêm ${chosen.name} vào giỏ hàng.`, type: "success" });
        notice.textContent = "";
      } else {
        notice.textContent = `Đã thêm ${chosen.name} vào giỏ. Nhấn biểu tượng giỏ hàng để xem.`;
      }
    } else if (window.SapTetUI && typeof window.SapTetUI.toast === "function") {
      notice.textContent = "";
      window.SapTetUI.toast({ message: "Không thể thêm sản phẩm vào giỏ hàng.", type: "error" });
    } else {
      notice.textContent = "Không thể thêm sản phẩm vào giỏ hàng.";
    }
  });

  loadCombosFromAPI();
})();