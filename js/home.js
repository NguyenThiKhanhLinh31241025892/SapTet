
// Trang chủ: Kết nối API Combo nổi bật & Popup Voucher (1 lần/phiên)
"use strict";

(function () {
  // Đổi mã này theo đúng mã voucher thật trong server/db/vouchers.sql của nhóm
  const FEATURED_VOUCHER_CODE = "TET10";
  // Mức đơn tham chiếu để gọi POST /api/vouchers/validate lấy thông tin giảm giá thật
  const SAMPLE_ORDER_AMOUNT = 1000000;

  // Khớp với key trong js/cart-voucher.js để trang Giỏ hàng tự động nhận mã
  const VOUCHER_STORAGE_KEY = "sapTetVoucher";
  // Key sessionStorage đảm bảo popup chỉ tự bật tối đa 1 lần trong phiên
  const POPUP_SESSION_KEY = "sapTetHomeVoucherShown";

  document.addEventListener("DOMContentLoaded", () => {
    loadFeaturedCombos();
    initVoucherPopup();
    initHomeStory();
    initHeroDepth();
    initStoryGiftInteraction();
  });

  function formatMoney(amount) {
    return `${new Intl.NumberFormat("vi-VN").format(Number(amount) || 0)}đ`;
  }

  function initHomeStory() {
    const story = document.querySelector("[data-home-story]");
    if (!story) return;

    const chapters = Array.from(story.querySelectorAll("[data-story-chapter]"));
    const panels = Array.from(story.querySelectorAll("[data-story-panel]"));
    const progressLabel = story.querySelector("[data-story-progress]");
    let scheduled = false;

    const updateStory = () => {
      const bounds = story.getBoundingClientRect();
      const travel = Math.max(1, story.offsetHeight - window.innerHeight);
      const progress = Math.max(0, Math.min(1, -bounds.top / travel));
      const step = Math.min(2, Math.floor(progress * 3));

      story.dataset.step = String(step);
      story.style.setProperty("--story-progress", progress.toFixed(3));

      chapters.forEach((chapter, index) => {
        const active = index === step;
        chapter.classList.toggle("is-active", active);
        chapter.setAttribute("aria-hidden", String(!active));
      });

      panels.forEach((panel, index) => {
        const active = index === step;
        panel.classList.toggle("is-active", active);
        panel.setAttribute("aria-hidden", String(!active));
        panel.inert = !active;
      });

      if (progressLabel) {
        const nextLabel = `0${step + 1}`;
        if (progressLabel.textContent !== nextLabel) {
          progressLabel.textContent = nextLabel;
          progressLabel.classList.remove("is-ticking");
          void progressLabel.offsetWidth;
          progressLabel.classList.add("is-ticking");
        }
      }

      scheduled = false;
    };

    const scheduleUpdate = () => {
      if (scheduled) return;
      scheduled = true;
      window.requestAnimationFrame(updateStory);
    };

    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate, { passive: true });
    updateStory();
  }

  function initHeroDepth() {
    const stage = document.querySelector("[data-home-hero-stage]");

    if (!stage || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return;

    let frame = 0;

    stage.addEventListener("pointermove", (event) => {
      const bounds = stage.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;

      if (frame) return;

      frame = window.requestAnimationFrame(() => {
        stage.style.setProperty("--pointer-x", `${x * -18}px`);
        stage.style.setProperty("--pointer-y", `${y * -14}px`);
        frame = 0;
      });
    });

    stage.addEventListener("pointerleave", () => {
      stage.style.setProperty("--pointer-x", "0px");
      stage.style.setProperty("--pointer-y", "0px");
    });
  }

  function initStoryGiftInteraction() {
    const stage = document.querySelector("[data-story-stage]");

    if (!stage || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    if (!window.matchMedia?.("(hover: hover) and (pointer: fine)").matches) return;

    let frame = 0;
    const cards = Array.from(stage.querySelectorAll(".story-gift-card"));

    stage.addEventListener("pointermove", (event) => {
      const bounds = stage.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;

      if (frame) return;

      frame = window.requestAnimationFrame(() => {
        cards.forEach((card) => {
          const depth = Number(card.style.getPropertyValue("--depth")) || 1;
          card.style.setProperty("--lift-x", `${x * -13 * depth}px`);
          card.style.setProperty("--lift-y", `${y * -11 * depth}px`);
        });

        frame = 0;
      });
    });

    stage.addEventListener("pointerleave", () => {
      cards.forEach((card) => {
        card.style.setProperty("--lift-x", "0px");
        card.style.setProperty("--lift-y", "0px");
      });
    });
  }

  function escapeHtml(text) {
    const div = document.createElement("div");
    div.textContent = text ?? "";
    return div.innerHTML;
  }

  // =========================================================
  // 1. HIỂN THỊ COMBO NỔI BẬT TỪ API (/api/products?type=combo)
  // =========================================================
  async function loadFeaturedCombos() {
    const carousel = document.querySelector("#san-pham-noi-bat .product-carousel");
    if (!carousel) return;

    // Trạng thái Loading
    carousel.innerHTML = `
      <p class="home-state-message" role="status">
        Đang tải danh sách hộp quà Tết nổi bật...
      </p>
    `;

    try {
      const data = await window.apiRequest("/products?type=combo");
      const items = Array.isArray(data)
        ? data
        : (data?.items || data?.products || []);

      const combos = items.slice(0, 4);

      // Trạng thái Empty
      if (combos.length === 0) {
        carousel.innerHTML = `
          <p class="home-state-message">
            Hiện chưa có hộp quà nổi bật nào. Vui lòng quay lại sau!
          </p>
        `;
        return;
      }

      // Render danh sách combo nổi bật
      carousel.innerHTML = combos.map((item, idx) => {
        const productCode = String(item.code || item.id || "").trim();
        const normalizedCode = productCode.toUpperCase();

        // Dùng ?id= để đồng bộ với detail.js
        const detailUrl = productCode
          ? `product-detail.html?id=${encodeURIComponent(productCode)}`
          : "products.html";

        // Ưu tiên hình ảnh Thịnh Vượng đã được cập nhật
        const image = normalizedCode === "CB-003" ||
          normalizedCode === "COMBO-003"
          ? "images/combo-thinh-vuong.webp"
          : (item.image || item.thumbnail || `images/product-${(idx % 4) + 1}.png`);

        const badgeText = item.badge ||
          (idx === 0 ? "BÁN CHẠY" : idx === 1 ? "ĐƯỢC YÊU THÍCH" : "");

        const badgeClass = idx === 1
          ? "product-badge product-badge-gold"
          : "product-badge";

        return `
          <article class="product-card">
            <a
              href="${detailUrl}"
              class="product-image-link"
              aria-label="Xem chi tiết ${escapeHtml(item.name)}"
            >
              ${badgeText
                ? `<span class="${badgeClass}">${escapeHtml(badgeText)}</span>`
                : ""}
              <img
                class="product-image"
                src="${escapeHtml(image)}"
                alt="${escapeHtml(item.name)}"
                loading="lazy"
              >
            </a>

            <div class="product-info">
              <p class="product-category">
                ${escapeHtml(item.category || item.tagline || "HỘP QUÀ TẾT")}
              </p>

              <h3 class="product-name">
                <a href="${detailUrl}">${escapeHtml(item.name)}</a>
              </h3>

              <p class="product-description">
                ${escapeHtml(
                  item.short_description ||
                  item.description ||
                  "Gói trọn hương vị Tết truyền thống trong thiết kế sang trọng."
                )}
              </p>

              <div class="product-bottom">
                <p class="product-price">${formatMoney(item.price)}</p>

                <a href="${detailUrl}" class="product-detail-link">
                  <span>Xem chi tiết</span>
                  <span class="product-detail-arrow" aria-hidden="true">→</span>
                </a>
              </div>
            </div>
          </article>
        `;
      }).join("");

    } catch (error) {
      console.error("Lỗi tải Combo nổi bật:", error);

      // Trạng thái Error
      carousel.innerHTML = `
        <p class="home-state-message home-state-message--error" role="alert">
          Không thể tải dữ liệu hộp quà từ máy chủ (${escapeHtml(error.message)}).
        </p>
      `;
    }
  }

  // =========================================================
  // 2. POPUP VOUCHER (1 LẦN/PHIÊN + LẤY MÃ THẬT TỪ API)
  // =========================================================
  function initVoucherPopup() {
    const popup = document.getElementById("voucher-popup");
    const triggerBtn = document.getElementById("voucher-trigger-btn");
    const closeTargets = document.querySelectorAll("[data-voucher-close]");
    const codeEl = document.getElementById("voucher-popup-code");
    const descEl = document.getElementById("voucher-popup-desc");
    const copyBtn = document.getElementById("voucher-popup-copy");
    const feedbackEl = document.getElementById("voucher-popup-feedback");

    if (!popup || !codeEl || !descEl || !copyBtn) return;

    let validatedCode = "";
    let isLoaded = false;

    async function fetchVoucherFromApi() {
      copyBtn.disabled = true;
      descEl.textContent = "Đang kiểm tra ưu đãi từ hệ thống...";

      try {
        const data = await window.apiRequest("/vouchers/validate", {
          method: "POST",
          body: {
            code: FEATURED_VOUCHER_CODE,
            orderAmount: SAMPLE_ORDER_AMOUNT
          }
        });

        if (!data || !data.voucher || !data.voucher.code) {
          codeEl.textContent = "HẾT MÃ";
          descEl.textContent = "Hiện tại chưa có mã khuyến mãi khả dụng.";
          return;
        }

        validatedCode = data.voucher.code;
        codeEl.textContent = validatedCode;

        descEl.textContent =
          data.voucher.description ||
          `Nhập mã ${validatedCode} để được giảm ngay ${formatMoney(data.discountAmount)} cho đơn hàng quà Tết!`;

        copyBtn.disabled = false;
        isLoaded = true;

      } catch (error) {
        console.error("Lỗi lấy mã voucher:", error);

        codeEl.textContent = "CHƯA CÓ MÃ";
        descEl.textContent = error.message || "Không thể kiểm tra mã ưu đãi lúc này.";
        copyBtn.disabled = true;
      }
    }

    function openPopup() {
      popup.classList.add("is-open");
      popup.setAttribute("aria-hidden", "false");

      if (!isLoaded) {
        fetchVoucherFromApi();
      }
    }

    function closePopup() {
      popup.classList.remove("is-open");
      popup.setAttribute("aria-hidden", "true");
    }

    // Đóng popup qua nút X hoặc click ra nền tối
    closeTargets.forEach((el) => {
      el.addEventListener("click", closePopup);
    });

    // Đóng bằng phím ESC
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && popup.classList.contains("is-open")) {
        closePopup();
      }
    });

    // Mở lại popup thủ công bất cứ lúc nào
    if (triggerBtn) {
      triggerBtn.addEventListener("click", openPopup);
    }

    // Nút "Lấy mã": Copy clipboard + lưu vào sapTetVoucher
    copyBtn.addEventListener("click", async () => {
      if (!validatedCode) return;

      try {
        localStorage.setItem(VOUCHER_STORAGE_KEY, validatedCode);
      } catch (e) {
        console.warn("Không lưu được localStorage:", e);
      }

      try {
        await navigator.clipboard.writeText(validatedCode);
      } catch {
        // Bỏ qua nếu trình duyệt chặn clipboard trên HTTP
      }

      copyBtn.textContent = "Đã lấy mã ✓";

      if (feedbackEl) {
        feedbackEl.textContent =
          `Đã lưu mã ${validatedCode}! Mã sẽ tự động áp dụng khi bạn vào Giỏ hàng.`;
        feedbackEl.hidden = false;
      }
    });

    // Tự động bật tối đa 1 lần / phiên sau lần tương tác đầu tiên
    let hasShownInSession = false;

    try {
      hasShownInSession = sessionStorage.getItem(POPUP_SESSION_KEY) === "1";
    } catch {
      hasShownInSession = false;
    }

    if (!hasShownInSession) {
      const interactionEvents = ["scroll", "click", "keydown", "touchstart"];

      const handleFirstInteraction = () => {
        interactionEvents.forEach((evt) => {
          window.removeEventListener(evt, handleFirstInteraction);
        });

        try {
          sessionStorage.setItem(POPUP_SESSION_KEY, "1");
        } catch {
          // Ignore storage error
        }

        openPopup();
      };

      interactionEvents.forEach((evt) => {
        window.addEventListener(evt, handleFirstInteraction, { passive: true });
      });
    }
  }
})();
