// BƯỚC 4 - Trang Customize: chọn sản phẩm đơn lẻ, chọn mẫu hộp, tính tổng tiền, cảnh báo ngân sách.
// Dữ liệu lấy trực tiếp từ Backend API (/api/products?type=item và /api/products?type=box).
(function () {
  "use strict";

  const MAX_QTY = 99; // tối đa 99 cái cho mỗi sản phẩm
  const MESSAGE_MAX = 250;
  const editId = new URLSearchParams(window.location.search).get("edit");
  const DRAFT_KEY = "sapTetCustomDraft";
  const $ = (selector) => document.querySelector(selector);

  let cardsList = [];
  let angleIndex = 0;
  let draftReady = false;
  const boxDims = new Map(); // mã hộp -> { width, depth } (cm)

  const capacityStatus = $("#capacity-status");
  const cardSection = $("#card-section");
  const cardEnabledEl = $("#card-enabled");
  const cardOptions = $("#card-options");
  const cardSelect = $("#card-select");
  const cardMessageEl = $("#card-message");
  const cardCountEl = $("#card-count");
  const cardPreviewEl = $("#card-preview");
  const suggestBtn = $("#suggest-btn");
  const suggestBox = $("#suggest-box");
  const suggestMsg = $("#suggest-msg");
  const suggestList = $("#suggest-list");

  // Class lọc danh mục đang dùng trong customize.css (bộ lọc vẫn là CSS thuần).
  const CATEGORY_CLASS = {
    "Mứt": "cat-banh",
    "Trà": "cat-tra",
    "Hạt": "cat-hat",
    "Bánh": "cat-uong",
    "Kẹo": "cat-uong",
    "Trái cây sấy": "cat-khac"
  };
  const grid = document.querySelector("#product-grid");
  const pickedCountEl = document.querySelector("#picked-count");
  const boxLabelEl = document.querySelector("#box-label");
  const itemsTotalEl = document.querySelector("#items-total");
  const pickedTotalEl = document.querySelector("#picked-total");
  const budgetInput = document.querySelector("#budget-input");
  const budgetStatus = document.querySelector("#budget-status");

  const modal = document.querySelector("#product-modal");
  const modalImage = document.querySelector("#modal-image");
  const modalTitle = document.querySelector("#modal-title");
  const modalPrice = document.querySelector("#modal-price");
  const modalDesc = document.querySelector("#modal-desc");
  const modalAdd = document.querySelector("#modal-add");
  const modalQty = document.querySelector("#modal-qty");
  const modalQtyValue = document.querySelector("#modal-qty-value");

  let items = [];
  let giftBoxes = [];
  const quantities = new Map(); // id sản phẩm -> số lượng (> 0)
  const cards = new Map(); // id sản phẩm -> thẻ <article>

  let budget = 0; // 0 = chưa nhập ngân sách
  let modalId = null; // sản phẩm đang xem trong popup
  let lastOpener = null; // phần tử đã mở popup, để trả focus khi đóng

  /* ===== Tiện ích ===== */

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

  function resolveImageURL(rawUrl) {
    if (!rawUrl) return "images/logo-sap-tet.png";
    if (/^https?:\/\//i.test(rawUrl)) return rawUrl;
    return rawUrl.replace(/^\/+/, "");
  }

  function findItem(id) {
    return items.find((product) => product.id === id) || null;
  }

  function getQuantity(id) {
    return quantities.get(id) || 0;
  }

  /* ===== Vẽ danh sách sản phẩm (chỉ vẽ một lần) ===== */

  function renderCard(product, index) {
    const id = escapeHTML(product.id);
    const name = escapeHTML(product.name);
    const catClass = CATEGORY_CLASS[product.category] || "";

    return `
        <article class="product-card ${catClass}" style="--i:${index + 1}" data-id="${id}">
          <a href="#" class="card-media" data-action="detail" data-id="${id}" aria-label="Xem chi tiết ${name}">
            <img src="${escapeHTML(product.image)}" alt="${name}" loading="lazy">
            <span class="card-tag">${escapeHTML(product.category)}</span>
          </a>
          <div class="card-body">
            <h3 class="card-title"><a href="#" data-action="detail" data-id="${id}">${name}</a></h3>
            <p class="card-price">${formatVND(product.price)}</p>
          </div>
          <div class="card-actions">
            <button type="button" class="btn btn-outline" data-action="detail" data-id="${id}" aria-label="Xem chi tiết ${name}">Xem chi tiết</button>
            <div class="pick-cell">
              <button type="button" class="btn btn-pick" data-action="add" data-id="${id}" aria-label="Chọn ${name}">+ Chọn sản phẩm</button>
              <div class="qty-control" role="group" aria-label="Số lượng ${name}" hidden>
                <button type="button" data-action="dec" data-id="${id}" aria-label="Giảm số lượng ${name}">−</button>
                <span class="qty-value" aria-live="polite">1</span>
                <button type="button" data-action="inc" data-id="${id}" aria-label="Tăng số lượng ${name}">+</button>
              </div>
            </div>
          </div>
        </article>`;
  }

  function renderProducts() {
    if (!grid) {
      console.error("Không tìm thấy #product-grid trong customize.html");
      return;
    }
    if (items.length === 0) {
      grid.innerHTML = '<p class="catalog-empty" role="status">Hiện chưa có sản phẩm để chọn.</p>';
      return;
    }

    cards.clear();
    grid.innerHTML = items.map(renderCard).join("");
    grid.querySelectorAll(".product-card").forEach((card) => cards.set(card.dataset.id, card));
  }

  /* ===== Tìm kiếm, lọc danh mục và sắp xếp món quà lẻ ===== */
  const customSearch = document.querySelector("#custom-search");
  const customSort = document.querySelector("#custom-sort");
  const customResults = document.querySelector("#custom-results");
  const emptyState = document.querySelector(".products-panel .empty-state");
  const CATEGORY_BY_RADIO = {
    "f-all": null,
    "f-banh": ["Mứt"],
    "f-tra": ["Trà"],
    "f-hat": ["Hạt"],
    "f-uong": ["Bánh", "Kẹo"],
    "f-khac": ["Trái cây sấy"]
  };
  function normalizeText(value) {
    return String(value ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/đ/g, "d").replace(/Đ/g, "D").toLocaleLowerCase("vi-VN").trim();
  }

  function applyProductFilters() {
    if (!grid || !customSearch || !customSort) return;
    const search = normalizeText(customSearch.value);
    const selectedRadio = document.querySelector('input[name="filter"]:checked');
    const selectedCategory = selectedRadio ? CATEGORY_BY_RADIO[selectedRadio.id] : null;
    const arranged = items.slice();

    if (customSort.value === "asc") arranged.sort((a, b) => a.price - b.price);
    if (customSort.value === "desc") arranged.sort((a, b) => b.price - a.price);

    let matched = 0;
    arranged.forEach((product) => {
      const card = cards.get(product.id);
      if (!card) return;
      grid.appendChild(card);
      const visible = normalizeText(product.name).includes(search) &&
        (!selectedCategory || selectedCategory.includes(product.category))
      card.hidden = !visible;
      card.style.display = visible ? "" : "none";
      if (visible) matched++;
    });

    if (emptyState) {
      emptyState.textContent = "Không tìm thấy sản phẩm phù hợp với từ khóa và danh mục đã chọn.";
      emptyState.hidden = matched !== 0;
      emptyState.style.display = matched === 0 ? "block" : "none";
    }
    if (customResults) customResults.textContent = `Hiển thị ${matched}/${items.length} sản phẩm`;
  }

  /* ===== Mẫu hộp ===== */

  function getBoxInputs() {
    return Array.from(document.querySelectorAll('input[name="box"]'));
  }

  function findBox(id) {
    return giftBoxes.find((box) => box.id === id || box.radioValue === id) || null;
  }

  function getSelectedBox() {
    const checked = document.querySelector('input[name="box"]:checked');
    return checked ? findBox(checked.value) : null;
  }

  function renderBoxLabels() {
    const inputs = getBoxInputs();
    inputs.forEach((input, idx) => {
      // Khớp theo mã hoặc theo thứ tự 1, 2, 3 từ API
      const box = findBox(input.value) || giftBoxes[idx] || null;
      if (!box) return;
      box.radioValue = input.value;

      const label = document.querySelector(`label[for="${input.id}"]`);
      if (!label) return;
      const nameEl = label.querySelector(".box-name");
      if (nameEl) nameEl.textContent = box.name;
      const thumb = label.querySelector("img");
      if (thumb && box.image) {
        thumb.src = box.image;
        thumb.alt = box.name;
        thumb.onerror = () => { thumb.onerror = null; thumb.src = "images/logo-sap-tet.png"; };
      }
    });
  }

  /* ===== Sức chứa: món lớn xếp trước, xoay 90° nếu cần, không thu nhỏ ===== */

  function canPack(box, entries) {
    const dims = box && boxDims.get(box.id);
    if (!dims) return true; // chưa có kích thước hộp thì không chặn

    const units = [];
    entries.forEach(({ w, d, qty }) => {
      if (!w || !d) return;
      for (let i = 0; i < qty; i++) units.push({ w, d });
    });
    units.sort((a, b) => b.w * b.d - a.w * a.d);

    let free = [{ x: 0, y: 0, w: dims.width, h: dims.depth }];
    for (const unit of units) {
      let placed = false;
      for (let i = 0; i < free.length && !placed; i++) {
        const rect = free[i];
        for (const [w, h] of [[unit.w, unit.d], [unit.d, unit.w]]) {
          if (w <= rect.w && h <= rect.h) {
            free.splice(
              i, 1,
              { x: rect.x + w, y: rect.y, w: rect.w - w, h },
              { x: rect.x, y: rect.y + h, w: rect.w, h: rect.h - h }
            );
            placed = true;
            break;
          }
        }
      }
      if (!placed) return false;
    }
    return true;
  }

  function entriesWith(changedId, changedQty) {
    const map = new Map(quantities);
    if (changedId) {
      if (changedQty > 0) map.set(changedId, changedQty);
      else map.delete(changedId);
    }
    const entries = [];
    map.forEach((qty, id) => {
      const product = findItem(id);
      if (product) entries.push({ w: product.size.w, d: product.size.d, qty });
    });
    return entries;
  }

  function setCapacity(text, isBad) {
    if (!capacityStatus) return;
    capacityStatus.textContent = text;
    capacityStatus.classList.toggle("is-over", Boolean(isBad));
  }

  // true = các món hiện tại vừa hộp đang chọn
  function checkCapacity() {
    const box = getSelectedBox();
    if (!box) { setCapacity("", false); return true; }
    const fits = canPack(box, entriesWith());
    setCapacity(
      fits ? "" : `${box.name} không đủ chỗ cho các món đã chọn. Hãy bỏ bớt món hoặc chọn hộp lớn hơn.`,
      !fits
    );
    return fits;
  }

  async function loadBoxDetail(box) {
    try {
      const detail = await window.apiRequest(`/products/${encodeURIComponent(box.id)}`);
      const dim = detail?.showcase?.view2d?.dimensions;
      if (dim?.widthCm && dim?.depthCm) {
        boxDims.set(box.id, { width: Number(dim.widthCm), depth: Number(dim.depthCm) });
      }
    } catch (error) {
      console.warn(`Không lấy được kích thước hộp ${box.id}:`, error.message);
    }
  }

  /* ===== 3 góc ảnh hộp ===== */

  function boxAngles(box) {
    return [
      { label: "Mặt trước", url: `images/showcase/texture/${box.id}-front.png` },
      { label: "Mặt trên", url: `images/showcase/texture/${box.id}-top.png` },
      { label: "Từ trên xuống", url: `images/showcase/topdown/${box.id}.png` }
    ];
  }
  const angleProbe = new Map();

  function probeImage(url) {
    if (angleProbe.has(url)) {
      return Promise.resolve(angleProbe.get(url));
    }

    return new Promise((resolve) => {
      const im = new Image();

      im.onload = () => {
        angleProbe.set(url, true);
        resolve(true);
      };

      im.onerror = () => {
        angleProbe.set(url, false);
        resolve(false);
      };

      im.src = url;
    });
  }

  async function renderAngle() {
    const img = $("#box-angle-img");
    const box = getSelectedBox();

    if (!img || !box) return;

    const angles = boxAngles(box);
    const ok = await Promise.all(angles.map((a) => probeImage(a.url)));

    if (getSelectedBox() !== box) return;

    const available = angles
      .map((_, i) => (ok[i] ? i : -1))
      .filter((i) => i >= 0);

    if (!available.includes(angleIndex)) {
      angleIndex = available.length ? available[0] : 0;
    }

    const chain = [
      ok[angleIndex] ? angles[angleIndex].url : "",
      box.image,
      "images/logo-sap-tet.png"
    ].filter(Boolean);

    let step = 0;

    img.onerror = () => {
      step += 1;

      if (step < chain.length) {
        img.src = chain[step];
      } else {
        img.onerror = null;
      }
    };

    img.src = chain[0];
    img.alt = ok[angleIndex]
      ? `${box.name} - ${angles[angleIndex].label}`
      : box.name;

    const tabs = $(".angle-tabs");

    if (tabs) {
      tabs.hidden = available.length < 2;
    }

    document.querySelectorAll("[data-angle]").forEach((button) => {
      const idx = Number(button.dataset.angle);

      button.hidden = !ok[idx];

      const active = idx === angleIndex;

      button.classList.toggle("is-active", active);
      button.setAttribute("aria-pressed", String(active));
    });
  }

  function onBoxChange() {
    angleIndex = 0;
    renderAngle();
    updateSummary();
    checkCapacity();
  }

  /* ===== Thiệp & lời chúc ===== */

  function renderCardOptions() {
    if (!cardSection) return;
    cardSection.hidden = cardsList.length === 0;
    if (!cardSelect) return;
    cardSelect.innerHTML = cardsList.map((card) =>
      `<option value="${escapeHTML(card.id)}">${escapeHTML(card.name)} (${formatVND(card.price)})</option>`
    ).join("");
  }

  function getSelectedCard() {
    if (!cardEnabledEl || !cardEnabledEl.checked) return null;
    return cardsList.find((card) => card.id === cardSelect.value) || null;
  }

  function onCardChange() {
    if (!cardEnabledEl) return;
    cardOptions.hidden = !cardEnabledEl.checked;
    const text = cardMessageEl.value.slice(0, MESSAGE_MAX);
    if (text !== cardMessageEl.value) cardMessageEl.value = text;
    cardCountEl.textContent = text.length;
    cardPreviewEl.textContent = text.trim() || "Lời chúc của bạn sẽ hiện ở đây.";
    updateSummary();
  }

  function restoreFromCartLine(lineId) {
    const line = typeof window.getCustomLine === "function" ? window.getCustomLine(lineId) : null;
    if (!line) return false;

    const radio = getBoxInputs().find((input) => {
      const box = findBox(input.value);
      return box && box.id === line.boxId;
    });
    if (radio) radio.checked = true;

    quantities.clear();
    line.items.forEach(({ id, quantity }) => {
      if (findItem(id)) quantities.set(id, quantity);
    });

    if (cardEnabledEl && line.cardId && cardsList.some((card) => card.id === line.cardId)) {
      cardEnabledEl.checked = true;
      cardSelect.value = line.cardId;
      cardMessageEl.value = String(line.cardMessage || "").slice(0, MESSAGE_MAX);
    }
    onCardChange();
    return true;
  }
  /* ===== Giữ lựa chọn khi reload (sessionStorage) ===== */

  function saveDraft() {
    if (!draftReady || editId) return;
    try {
      const checked = $('input[name="box"]:checked');
      sessionStorage.setItem(DRAFT_KEY, JSON.stringify({
        box: checked ? checked.value : "",
        quantities: Array.from(quantities),
        budget,
        cardEnabled: Boolean(cardEnabledEl && cardEnabledEl.checked),
        cardCode: cardSelect ? cardSelect.value : "",
        message: cardMessageEl ? cardMessageEl.value : ""
      }));
    } catch (_) { /* trình duyệt chặn storage thì bỏ qua */ }
  }

  function restoreDraft() {
    let draft;
    try { draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) || "null"); } catch (_) { return; }
    if (!draft) return;

    const radio = getBoxInputs().find((input) => input.value === draft.box);
    if (radio) radio.checked = true;

    (draft.quantities || []).forEach(([id, qty]) => {
      if (findItem(id) && Number(qty) > 0) quantities.set(id, Math.min(MAX_QTY, Number(qty)));
    });

    if (draft.budget > 0 && budgetInput) budgetInput.value = String(draft.budget);

    if (cardEnabledEl && draft.cardEnabled && cardsList.length) {
      cardEnabledEl.checked = true;
      if (cardsList.some((card) => card.id === draft.cardCode)) cardSelect.value = draft.cardCode;
      cardMessageEl.value = String(draft.message || "").slice(0, MESSAGE_MAX);
    }
    onCardChange();
  }
  /* ===== Gợi ý món theo ngân sách ===== */

  function showSuggestMessage(text, isError) {
    suggestBox.hidden = false;
    suggestMsg.textContent = text;
    suggestMsg.classList.toggle("is-error", Boolean(isError));
  }

  function renderSuggestions(list) {
    suggestList.innerHTML = list.map((raw) => {
      const id = escapeHTML(String(raw.code || raw.id));
      const name = escapeHTML(raw.name);
      return `
        <li class="suggest-item">
          <img src="${escapeHTML(resolveImageURL(raw.imageUrl))}" alt="" loading="lazy">
          <div><strong>${name}</strong><span>${formatVND(Number(raw.price) || 0)}</span></div>
          <button type="button" data-suggest-add="${id}" aria-label="Thêm ${name} vào hộp">+ Thêm</button>
        </li>`;
    }).join("");
  }

  async function handleSuggest() {
    if (budget <= 0) {
      showSuggestMessage("Hãy nhập ngân sách dự kiến trước để nhận gợi ý.", true);
      suggestList.innerHTML = "";
      budgetInput.focus();
      return;
    }
    const remaining = budget - getTotals().grandTotal;
    if (remaining <= 0) {
      showSuggestMessage("Hộp đã hết hoặc vượt ngân sách, không còn chỗ để gợi ý thêm.", true);
      suggestList.innerHTML = "";
      return;
    }

    suggestBtn.disabled = true;
    showSuggestMessage("Đang tìm món phù hợp...");
    suggestList.innerHTML = "";
    try {
      const data = await window.apiRequest(`/recommendations?remainingBudget=${remaining}`);
      // Bỏ món đã có trong hộp
      const fresh = (Array.isArray(data?.items) ? data.items : [])
        .filter((raw) => !quantities.has(String(raw.code || raw.id)));
      if (fresh.length === 0) {
        showSuggestMessage(`Không có món mới phù hợp với ${formatVND(remaining)} còn lại.`, true);
        return;
      }
      window.cacheProductsFromApi?.(fresh);
      renderSuggestions(fresh);
      showSuggestMessage(`Còn ${formatVND(remaining)}. Gợi ý ${fresh.length} món vừa ngân sách:`);
    } catch (error) {
      showSuggestMessage(error.message || "Không lấy được gợi ý. Hãy thử lại.", true);
    } finally {
      suggestBtn.disabled = false;
    }
  }

  function handleSuggestAdd(event) {
    const button = event.target.closest("[data-suggest-add]");
    if (!button) return;
    const id = button.dataset.suggestAdd;
    if (!findItem(id)) {
      showSuggestMessage("Món này chưa có trong danh sách chọn. Hãy tải lại trang.", true);
      return;
    }
    const before = getQuantity(id);
    setQuantity(id, before + 1); // tự kiểm sức chứa, cập nhật hộp và tổng tiền
    if (getQuantity(id) > before) {
      button.disabled = true;
      button.textContent = "Đã thêm";
    }
    const remaining = budget - getTotals().grandTotal;
    showSuggestMessage(remaining >= 0
      ? `Đã thêm. Còn ${formatVND(remaining)} trong ngân sách.`
      : `Đã thêm. Vượt ngân sách ${formatVND(-remaining)}.`, remaining < 0);
  }
  /* ===== Showcase 2D ===== */
  function refreshShowcase() {
    if (!window.Showcase2D) return;
    const box = getSelectedBox();
    const dims = box && boxDims.get(box.id);
    const entries = [];
    quantities.forEach((qty, id) => {
      const p = findItem(id);
      if (p) entries.push({ id, name: p.name, w: p.size.w, d: p.size.d, qty });
    });
    const card = getSelectedCard();
    window.Showcase2D.render({
      box: box && dims ? { id: box.id, name: box.name, width: dims.width, depth: dims.depth } : null,
      entries,
      card: card ? { id: card.id, name: card.name } : null,
      message: card ? cardMessageEl.value.trim() : ""
    }, {
      onChange: (id, delta) => setQuantity(id, getQuantity(id) + delta),
      onClear: (id) => setQuantity(id, 0)
    });
  }
  /* ===== Tính tổng ===== */

  function getTotals() {
    let count = 0;
    let itemsTotal = 0;

    quantities.forEach((quantity, id) => {
      const product = findItem(id);
      if (!product) return;
      count += quantity;
      itemsTotal += product.price * quantity;
    });

    const box = getSelectedBox();
    const boxPrice = box ? box.price : 0;
    const card = getSelectedCard();
    const cardPrice = card ? card.price : 0;
    return { count, itemsTotal, box, boxPrice, card, cardPrice, grandTotal: itemsTotal + boxPrice + cardPrice };
  }

  /* ===== Cập nhật giao diện ===== */

  function updateCard(id) {
    const card = cards.get(id);
    if (!card) return;
    const quantity = getQuantity(id);

    card.classList.toggle("is-selected", quantity > 0);
    card.querySelector('[data-action="add"]').hidden = quantity > 0;
    card.querySelector(".qty-control").hidden = quantity === 0;
    card.querySelector(".qty-value").textContent = quantity;
    card.querySelector('[data-action="inc"]').disabled = quantity >= MAX_QTY;
  }

  function updateModal() {
    if (!modalId) return;
    const quantity = getQuantity(modalId);
    modalAdd.hidden = quantity > 0;
    modalQty.hidden = quantity === 0;
    modalQtyValue.textContent = quantity;
    modalQty.querySelector('[data-action="inc"]').disabled = quantity >= MAX_QTY;
  }

  function updateBudgetStatus(grandTotal) {
    budgetStatus.classList.remove("is-ok", "is-over");

    if (budget <= 0) {
      budgetInput.setAttribute("aria-invalid", "false");
      budgetStatus.textContent = "Nhập ngân sách để biết hộp quà còn hay vượt bao nhiêu.";
      return;
    }

    const difference = budget - grandTotal;
    if (difference < 0) {
      budgetInput.setAttribute("aria-invalid", "true");
      budgetStatus.classList.add("is-over");
      budgetStatus.textContent = `Vượt ngân sách ${formatVND(-difference)}. Hãy bỏ bớt sản phẩm hoặc đổi mẫu hộp.`;
    } else if (difference === 0) {
      budgetInput.setAttribute("aria-invalid", "false");
      budgetStatus.classList.add("is-ok");
      budgetStatus.textContent = "Tổng giá trị đúng bằng ngân sách.";
    } else {
      budgetInput.setAttribute("aria-invalid", "false");
      budgetStatus.classList.add("is-ok");
      budgetStatus.textContent = `Còn lại ${formatVND(difference)} trong ngân sách.`;
    }
  }

  function updateSummary() {
    const totals = getTotals();
    pickedCountEl.textContent = totals.count;
    boxLabelEl.textContent = totals.box ? totals.box.name : "Chưa chọn";
    itemsTotalEl.textContent = formatVND(totals.itemsTotal);
    pickedTotalEl.textContent = formatVND(totals.grandTotal);
    updateBudgetStatus(totals.grandTotal);
    saveDraft();
    refreshShowcase();
  }

  /* ===== Thao tác chọn ===== */

  function setQuantity(id, quantity) {
    const product = findItem(id);
    if (!product) return;
    const safe = Math.max(0, Math.min(MAX_QTY, Math.floor(quantity)));

    // Chỉ kiểm sức chứa khi TĂNG số lượng
    if (safe > getQuantity(id) && !canPack(getSelectedBox(), entriesWith(id, safe))) {
      setCapacity(`Hộp đã đầy, không còn chỗ cho "${product.name}". Hãy bỏ bớt món hoặc chọn hộp lớn hơn.`, true);
      return;
    }

    if (safe === 0) quantities.delete(id);
    else quantities.set(id, safe);

    updateCard(id);
    updateModal();
    updateSummary();
    checkCapacity();
  }

  function keepFocus(scope, action, id) {
    const quantity = getQuantity(id);
    let target = action;
    if (quantity === 0) target = "add";
    else if (action === "add") target = "inc";
    else if (quantity >= MAX_QTY) target = "dec";

    const button = scope.querySelector(`[data-action="${target}"]`);
    if (button && !button.disabled && button.offsetParent !== null) button.focus();
  }

  /* ===== Popup chi tiết ===== */

  function openModal(id, opener) {
    const product = findItem(id);
    if (!product || !modal) return;

    modalId = id;
    lastOpener = opener || null;

    modalImage.src = product.image;
    modalImage.alt = product.name;
    modalTitle.textContent = product.name;
    modalPrice.textContent = `Giá bán: ${formatVND(product.price)}`;
    modalDesc.textContent = product.description || "Sản phẩm tuyển chọn chất lượng cao cho giỏ quà Tết.";
    updateModal();

    modal.classList.add("is-open");
    document.body.classList.add("modal-open");
    modal.querySelector(".modal-close").focus();
  }

  function closeModal() {
    if (!modal || !modal.classList.contains("is-open")) return;
    modal.classList.remove("is-open");
    document.body.classList.remove("modal-open");
    modalId = null;

    if (lastOpener && document.contains(lastOpener) && lastOpener.offsetParent !== null) {
      lastOpener.focus();
    }
    lastOpener = null;
  }

  function trapFocus(event) {
    const focusable = Array.from(modal.querySelectorAll("button")).filter(
      (button) => !button.disabled && button.offsetParent !== null && button.tabIndex !== -1
    );
    if (focusable.length === 0) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  }

  /* ===== Ngân sách ===== */

  function handleBudgetInput() {
    const digits = budgetInput.value.replace(/\D/g, "").slice(0, 12);
    budget = digits ? Number(digits) : 0;
    budgetInput.value = budget > 0 ? new Intl.NumberFormat("vi-VN").format(budget) : "";
    updateSummary();
  }

  /* ===== Thêm toàn bộ HỘP QUÀ TỰ PHỐI vào giỏ ===== */
  const addCustomButton = document.querySelector("#custom-add-cart");
  const customCartStatus = document.querySelector("#custom-cart-status");

  function showCartStatus(message, state = "error") {
    if (!customCartStatus) return;
    customCartStatus.textContent = message;
    customCartStatus.dataset.state = state;
  }

  function handleAddCustomToCart() {
    const selection = window.getCustomSelection();
    if (!selection.box) {
      showCartStatus("Bạn hãy chọn mẫu hộp trước khi thêm vào giỏ.");
      return;
    }
    if (selection.items.length === 0) {
      showCartStatus("Bạn cần chọn ít nhất một món quà để hoàn tất hộp tự phối.");
      return;
    }
    if (!checkCapacity()) {
      showCartStatus("Các món đã chọn không vừa hộp. Hãy bỏ bớt món hoặc chọn hộp lớn hơn.");
      return;
    }
    if (selection.budget > 0 && selection.total > selection.budget) {
      const over = formatVND(selection.total - selection.budget);
      if (!window.confirm(`Hộp quà đang vượt ngân sách ${over}. Bạn vẫn muốn thêm vào giỏ?`)) {
        budgetInput.focus();
        return;
      }
    }
    if (editId) {
      if (typeof window.updateCustomInCart !== "function" ||
        !window.updateCustomInCart(editId, selection)) {
        showCartStatus("Không cập nhật được hộp trong giỏ. Hãy thử lại.");
        return;
      }
      showCartStatus("Đã cập nhật hộp quà trong giỏ.", "success");
      window.location.href = "cart.html";
      return;
    }

    if (typeof window.addCustomToCart !== "function") {
      showCartStatus("Chưa tải được chức năng giỏ hàng. Hãy kiểm tra js/cart.js.");
      return;
    }
    const newId = window.addCustomToCart(selection);
    if (!newId) {
      showCartStatus("Không thể thêm hộp quà vào giỏ. Hãy thử lại.");
      return;
    }
    try { sessionStorage.removeItem(DRAFT_KEY); } catch (_) { }
    showCartStatus("Đã thêm hộp quà tự phối vào giỏ.", "success");
    window.location.href = "cart.html";
  }

  /* ===== Sự kiện ===== */

  function handleClick(event) {
    const control = event.target.closest("[data-action]");
    if (!control) return;

    const action = control.dataset.action;
    if (action === "close") {
      closeModal();
      return;
    }

    const id = control.dataset.id || modalId;
    if (!id || !findItem(id)) return;

    if (action === "detail") {
      event.preventDefault();
      openModal(id, control);
      return;
    }

    if (action === "add" || action === "inc") setQuantity(id, getQuantity(id) + 1);
    else if (action === "dec") setQuantity(id, getQuantity(id) - 1);
    else return;

    keepFocus(control.closest(".product-card") || modal, action, id);
  }

  async function loadCatalogFromAPI() {
    if (grid) {
      grid.innerHTML = '<p class="catalog-empty" role="status">Đang tải danh sách sản phẩm từ máy chủ...</p>';
    }

    try {
      const [itemData, boxData, cardData] = await Promise.all([
        window.apiRequest("/products?type=item&limit=50"),
        window.apiRequest("/products?type=box&limit=20"),
        window.apiRequest("/products?type=card&limit=20").catch(() => null)
      ]);

      const rawItems = Array.isArray(itemData?.items) ? itemData.items : [];
      items = rawItems.map((raw) => {
        const dim = raw.showcase?.view2d?.dimensions || {};
        return {
          id: String(raw.code || raw.id),
          name: raw.name,
          category: raw.category || "Khác",
          price: Number(raw.price || 0),
          image: resolveImageURL(raw.imageUrl || raw.image),
          description: raw.description || "",
          size: { w: Number(dim.widthCm) || 0, d: Number(dim.depthCm) || 0 }
        };
      });

      // Bỏ các dòng CUST-... (hộp custom do test tạo ra)
      const rawBoxes = (Array.isArray(boxData?.items) ? boxData.items : [])
        .filter((raw) => !String(raw.code || "").startsWith("CUST-"));
      const rawCards = Array.isArray(cardData?.items) ? cardData.items : [];

      window.cacheProductsFromApi?.([...rawItems, ...rawBoxes, ...rawCards]);

      giftBoxes = rawBoxes.map((raw) => ({
        id: String(raw.code || raw.id),
        name: raw.name,
        price: Number(raw.price || 0),
        image: resolveImageURL(raw.imageUrl || raw.image)
      }));
      cardsList = rawCards.map((raw) => ({
        id: String(raw.code || raw.id),
        name: raw.name,
        price: Number(raw.price || 0)
      }));

      await Promise.all(giftBoxes.map(loadBoxDetail));

      renderProducts();
      renderBoxLabels();
      renderCardOptions();
      if (!(editId && restoreFromCartLine(editId))) restoreDraft();
      applyProductFilters();
      items.forEach((product) => updateCard(product.id));
      handleBudgetInput();
      renderAngle();
      checkCapacity();
      draftReady = true;
    } catch (error) {
      console.error("Lỗi tải dữ liệu trang Customize từ API:", error);
      if (grid) {
        grid.innerHTML = `<p class="catalog-empty" role="status">${escapeHTML(error.message || "Không kết nối được với máy chủ.")}</p>`;
      }
      if (customResults) customResults.textContent = "Hiển thị 0/0 sản phẩm";
    }
  }

  function init() {
    if (customSearch) customSearch.addEventListener("input", applyProductFilters);
    if (customSort) customSort.addEventListener("change", applyProductFilters);
    document.querySelectorAll('input[name="filter"]').forEach((radio) => {
      radio.addEventListener("change", applyProductFilters);
    });

    document.addEventListener("click", handleClick);
    document.addEventListener("keydown", (event) => {
      if (!modal || !modal.classList.contains("is-open")) return;
      if (event.key === "Escape") closeModal();
      else if (event.key === "Tab") trapFocus(event);
    });
    getBoxInputs().forEach((input) => input.addEventListener("change", onBoxChange));
    document.querySelectorAll("[data-angle]").forEach((button) => {
      button.addEventListener("click", () => {
        angleIndex = Number(button.dataset.angle) || 0;
        renderAngle();
      });
    });
    if (cardEnabledEl) cardEnabledEl.addEventListener("change", onCardChange);
    if (cardSelect) cardSelect.addEventListener("change", onCardChange);
    if (cardMessageEl) cardMessageEl.addEventListener("input", onCardChange);
    budgetInput.addEventListener("input", handleBudgetInput);
    if (addCustomButton) addCustomButton.addEventListener("click", handleAddCustomToCart);
    if (editId && addCustomButton) addCustomButton.textContent = "Lưu thay đổi hộp quà";
    if (suggestBtn) suggestBtn.addEventListener("click", handleSuggest);
    if (suggestList) suggestList.addEventListener("click", handleSuggestAdd);
    loadCatalogFromAPI();
  }

  window.getCustomSelection = function () {
    const totals = getTotals();
    return {
      box: totals.box ? { id: totals.box.id, name: totals.box.name, price: totals.box.price } : null,
      items: Array.from(quantities, ([id, quantity]) => ({ id, quantity })),
      card: totals.card ? { id: totals.card.id, name: totals.card.name, price: totals.card.price } : null,
      cardMessage: totals.card ? cardMessageEl.value.trim() : "",
      itemsTotal: totals.itemsTotal,
      total: totals.grandTotal,
      budget
    };
  };

  init();
})();