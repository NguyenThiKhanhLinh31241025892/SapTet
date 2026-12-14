
// BƯỚC 4 - Hiển thị chi tiết combo hộp quà Tết phối sẵn từ Backend API.
// Nguồn dữ liệu: GET /api/products/:code (qua window.apiRequest)
"use strict";

(function () {
  const FALLBACK_IMAGE = "images/logo-sap-tet.png";

  const LEGACY_ID_MAP = {
    "combo-001": "CB-001",
    "combo-002": "CB-002",
    "combo-003": "CB-003",
    "combo-004": "CB-004"
  };

  // Hỗ trợ cả URL mới (?id=) và URL cũ (?code=)
  const params = new URLSearchParams(window.location.search);
  const rawId = (
    params.get("id") ||
    params.get("code") ||
    ""
  ).trim();

  // Chuyển mã sản phẩm cũ sang mã Backend
  const productId = LEGACY_ID_MAP[rawId.toLowerCase()] || rawId;

  const loadingView = document.querySelector("#detail-loading");
  const detailView = document.querySelector("#detail-view");
  const notFoundView = document.querySelector("#detail-not-found");
  const errorMessage = document.querySelector("#detail-error-message");
  const breadcrumbName = document.querySelector("#detail-breadcrumb-name");

  const imageFrame = document.querySelector("#detail-image-frame");
  const imageBadge = document.querySelector("#detail-image-badge");
  const imageElement = document.querySelector("#detail-image");
  const imageCaption = document.querySelector("#detail-image-caption");
  const galleryNote = document.querySelector("#detail-gallery-note");

  const idElement = document.querySelector("#detail-id");
  const ratingElement = document.querySelector("#detail-rating");
  const nameElement = document.querySelector("#detail-name");
  const categoryElement = document.querySelector("#detail-category");
  const discountElement = document.querySelector("#detail-discount");
  const stockBadgeElement = document.querySelector("#detail-stock-badge");
  const priceElement = document.querySelector("#detail-price");
  const descriptionElement = document.querySelector("#detail-description");
  const highlightsElement = document.querySelector("#detail-highlights");

  const componentsSection = document.querySelector("#detail-components-section");
  const componentsCount = document.querySelector("#detail-components-count");
  const componentsList = document.querySelector("#detail-components-list");

  const qtyDecBtn = document.querySelector("#detail-qty-dec");
  const qtyIncBtn = document.querySelector("#detail-qty-inc");
  const qtyInput = document.querySelector("#detail-qty-input");
  const qtyHint = document.querySelector("#detail-qty-hint");
  const addButton = document.querySelector("#detail-add-button");
  const addLabel = document.querySelector("#detail-add-label");
  const statusElement = document.querySelector("#detail-status");

  const reviewsSection = document.querySelector("#detail-reviews-section");
  const reviewsList = document.querySelector("#detail-reviews-list");
  const reviewNotice = document.querySelector("#detail-review-notice");
  const reviewForm = document.querySelector("#detail-review-form");
  const starPicker = document.querySelector("#detail-star-picker");
  const starText = document.querySelector("#detail-star-text");
  const ratingInput = document.querySelector("#detail-review-rating");
  const commentInput = document.querySelector("#detail-review-comment");
  const charCountElement = document.querySelector("#detail-review-char-count");
  const reviewSubmitBtn = document.querySelector("#detail-review-submit");
  const reviewStatusElement = document.querySelector("#detail-review-status");

  const relatedSection = document.querySelector("#detail-related-section");
  const relatedGrid = document.querySelector("#detail-related-grid");

  // ---------- 1. Hàm định dạng dữ liệu ----------
  function formatVND(price) {
    return new Intl.NumberFormat("vi-VN", {
      style: "currency",
      currency: "VND",
      maximumFractionDigits: 0
    }).format(Number(price) || 0);
  }

  function escapeHTML(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function resolveImageURL(rawUrl) {
    if (!rawUrl || typeof rawUrl !== "string") return "";

    const trimmed = rawUrl.trim();

    if (!trimmed) return "";
    if (/^https?:\/\//i.test(trimmed)) return trimmed;

    return trimmed.replace(/^\/+/, "");
  }

  // ---------- 2. Xử lý trạng thái hình ảnh ----------
  function setupProductImage(rawUrl, altText, isOutOfStock) {
    const resolved = resolveImageURL(rawUrl);

    if (imageFrame) {
      imageFrame.classList.remove(
        "is-loaded",
        "is-fallback",
        "is-out-of-stock"
      );

      imageFrame.classList.add("is-loading");

      if (isOutOfStock) {
        imageFrame.classList.add("is-out-of-stock");
      }
    }

    if (imageBadge) {
      if (isOutOfStock) {
        imageBadge.textContent = "TẠM HẾT HÀNG";
        imageBadge.dataset.state = "out-of-stock";
        imageBadge.hidden = false;
      } else {
        imageBadge.hidden = true;
      }
    }

    const applyFallback = () => {
      if (imageElement.dataset.fallbackApplied === "true") return;

      imageElement.dataset.fallbackApplied = "true";
      imageElement.src = FALLBACK_IMAGE;
      imageElement.alt = `${altText} (ảnh minh họa Sắp Tết)`;

      if (imageFrame) {
        imageFrame.classList.remove("is-loading");
        imageFrame.classList.add("is-loaded", "is-fallback");
      }

      if (galleryNote) {
        galleryNote.textContent =
          "Hình ảnh sản phẩm đang được cập nhật — hiển thị biểu trưng Sắp Tết.";
      }
    };

    imageElement.dataset.fallbackApplied = "false";
    imageElement.alt = altText;

    if (!resolved) {
      applyFallback();
      return;
    }

    imageElement.onload = function () {
      if (imageFrame) {
        imageFrame.classList.remove("is-loading");
        imageFrame.classList.add("is-loaded");
      }
    };

    imageElement.onerror = applyFallback;
    imageElement.src = resolved;
  }

  // ---------- 3. Kiểm tra số lượng & tồn kho ----------
  function getExistingCartQty(code) {
    if (typeof window.getCartItems !== "function") return 0;

    const found = window.getCartItems().find(
      (line) => line.product && line.product.id === code
    );

    return found ? Number(found.quantity) || 0 : 0;
  }

  function setupQuantityValidator(product, code) {
    const stock = Number(product.stock ?? 0);
    const apiMax = Number(product.maxQuantity ?? stock);
    const maxAllowed = Math.max(0, Math.min(stock, apiMax, 99));

    function syncControls(requestedQty) {
      const inCartQty = getExistingCartQty(code);
      const remainingCanAdd = Math.max(0, maxAllowed - inCartQty);

      if (maxAllowed <= 0 || !product.inStock) {
        qtyInput.value = 0;
        qtyInput.disabled = true;
        qtyDecBtn.disabled = true;
        qtyIncBtn.disabled = true;
        addButton.disabled = true;

        if (addLabel) addLabel.textContent = "Tạm hết hàng";

        if (qtyHint) {
          qtyHint.textContent = "Sản phẩm hiện đã hết hàng trong kho.";
        }

        return 0;
      }

      if (remainingCanAdd <= 0) {
        qtyInput.value = 0;
        qtyInput.disabled = true;
        qtyDecBtn.disabled = true;
        qtyIncBtn.disabled = true;
        addButton.disabled = true;

        if (addLabel) {
          addLabel.textContent = "Đã đạt giới hạn trong giỏ";
        }

        if (qtyHint) {
          qtyHint.textContent =
            `Bạn đã thêm tối đa ${maxAllowed} hộp vào giỏ hàng.`;
        }

        return 0;
      }

      qtyInput.disabled = false;
      addButton.disabled = false;

      if (addLabel) {
        addLabel.textContent = "Thêm vào giỏ hàng";
      }

      let val = Math.floor(Number(requestedQty));

      if (!Number.isFinite(val) || val < 1) val = 1;

      if (val > remainingCanAdd) {
        val = remainingCanAdd;

        showStatus(
          `Chỉ có thể thêm tối đa ${remainingCanAdd} hộp nữa (tồn kho: ${stock}).`,
          "warning"
        );
      }

      qtyInput.min = "1";
      qtyInput.max = String(remainingCanAdd);
      qtyInput.value = String(val);

      qtyDecBtn.disabled = val <= 1;
      qtyIncBtn.disabled = val >= remainingCanAdd;

      if (qtyHint) {
        qtyHint.textContent = inCartQty > 0
          ? `Còn ${stock} hộp (đã có ${inCartQty} trong giỏ)`
          : `Tối đa ${maxAllowed} hộp / đơn`;
      }

      return val;
    }

    qtyDecBtn.addEventListener("click", () => {
      showStatus("", "info");
      syncControls(Number(qtyInput.value) - 1);
    });

    qtyIncBtn.addEventListener("click", () => {
      showStatus("", "info");
      syncControls(Number(qtyInput.value) + 1);
    });

    qtyInput.addEventListener("change", () => {
      syncControls(qtyInput.value);
    });

    document.addEventListener("sapTetCartChanged", () => {
      syncControls(Number(qtyInput.value) || 1);
    });

    return syncControls;
  }

  // ---------- 4. Render đánh giá ----------
  function renderRating(rating, reviewCount) {
    if (!ratingElement) return;

    const count = Number(reviewCount) || 0;

    if (rating === null || rating === undefined || count === 0) {
      ratingElement.innerHTML =
        `<span class="detail-rating__empty">Chưa có đánh giá</span>`;
      return;
    }

    const score = Number(rating).toFixed(1);
    const fullStars = Math.round(Number(rating));

    const stars =
      "★".repeat(Math.min(5, Math.max(0, fullStars))) +
      "☆".repeat(Math.max(0, 5 - fullStars));

    ratingElement.innerHTML = `
      <span class="detail-rating__stars" aria-hidden="true">${stars}</span>
      <strong>${score}/5</strong>
      <span class="detail-rating__count">(${count} đánh giá)</span>
    `;
  }

  // ---------- 5. Render thông tin nổi bật ----------
  function renderHighlights(product) {
    if (!highlightsElement) return;

    const items = [];

    if (product.taste) {
      items.push(
        `Hương vị chủ đạo: <strong>${escapeHTML(product.taste)}</strong>`
      );
    }

    if (product.recipient) {
      items.push(
        `Phù hợp biếu tặng: <strong>${escapeHTML(product.recipient)}</strong>`
      );
    }

    if (product.isVegetarian) {
      items.push("Phù hợp cho <strong>người ăn chay</strong>");
    }

    if (product.shelfLifeDays) {
      items.push(
        `Hạn sử dụng: <strong>${Number(product.shelfLifeDays)} ngày</strong> kể từ ngày đóng gói`
      );
    }

    if (!items.length) {
      items.push(
        "Combo hộp quà phối sẵn, đóng gói chỉn chu theo tiêu chuẩn Sắp Tết"
      );
    }

    highlightsElement.innerHTML = items.map((text) => `
      <div class="detail-highlight">
        <span class="detail-highlight__icon" aria-hidden="true">✦</span>
        <span>${text}</span>
      </div>
    `).join("");
  }

  // ---------- 6. Render thành phần trong hộp quà ----------
  function renderComponents(components) {
    if (!componentsSection || !componentsList) return;

    if (!Array.isArray(components) || components.length === 0) {
      componentsSection.hidden = true;
      return;
    }

    const totalItems = components.reduce(
      (sum, item) => sum + (Number(item.quantity) || 1),
      0
    );

    if (componentsCount) {
      componentsCount.textContent =
        `${components.length} loại · ${totalItems} món`;
    }

    componentsList.innerHTML = components.map((item) => {
      const imgSrc = resolveImageURL(item.imageUrl) || FALLBACK_IMAGE;
      const outOfStock = Number(item.stock ?? 1) <= 0;

      return `
        <li class="detail-component-item ${outOfStock ? "is-depleted" : ""}">
          <img
            src="${escapeHTML(imgSrc)}"
            alt="${escapeHTML(item.name)}"
            loading="lazy"
            onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}';"
          >

          <div class="detail-component-item__info">
            <p class="detail-component-item__name">
              ${escapeHTML(item.name)}
            </p>

            <p class="detail-component-item__meta">
              <span>Mã: ${escapeHTML(item.code)}</span>
              <span>•</span>
              <span>Đơn giá lẻ: ${formatVND(item.price)}</span>
            </p>
          </div>

          <span class="detail-component-item__qty">
            ×${Number(item.quantity) || 1}
          </span>
        </li>
      `;
    }).join("");

    componentsSection.hidden = false;
  }

  // ---------- 7. Xử lý đánh giá khách hàng ----------
  const STAR_LABELS = {
    1: "1/5 — Chưa hài lòng",
    2: "2/5 — Tạm ổn",
    3: "3/5 — Bình thường",
    4: "4/5 — Hài lòng",
    5: "5/5 — Rất hài lòng"
  };

  function setSelectedStars(value) {
    const score = Math.min(5, Math.max(1, Number(value) || 5));

    if (ratingInput) {
      ratingInput.value = String(score);
    }

    if (starText) {
      starText.textContent = STAR_LABELS[score] || `${score}/5 sao`;
    }

    if (starPicker) {
      starPicker.querySelectorAll(".detail-star-btn").forEach((btn) => {
        const btnVal = Number(btn.dataset.rating);
        btn.classList.toggle("is-active", btnVal <= score);
      });
    }
  }

  function showReviewStatus(message, type) {
    if (!reviewStatusElement) return;

    reviewStatusElement.textContent = message;
    reviewStatusElement.dataset.state = type || "info";
  }

  function renderReviewEligibility(eligibility) {
    if (!reviewNotice || !reviewForm) return;

    if (!eligibility) {
      reviewNotice.hidden = true;
      reviewForm.hidden = true;
      return;
    }

    if (eligibility.canReview) {
      reviewNotice.hidden = true;
      reviewForm.hidden = false;
      return;
    }

    reviewForm.hidden = true;
    reviewNotice.hidden = false;

    if (!eligibility.isLoggedIn) {
      reviewNotice.innerHTML =
        `${escapeHTML(eligibility.reason)} <a href="login.html">Đăng nhập ngay →</a>`;
    } else {
      reviewNotice.textContent = eligibility.reason;
    }
  }

  function renderReviews(reviews, eligibility = null) {
    if (!reviewsSection || !reviewsList) return;

    reviewsSection.hidden = false;
    renderReviewEligibility(eligibility);

    if (!Array.isArray(reviews) || reviews.length === 0) {
      reviewsList.innerHTML = `
        <p class="detail-reviews__empty">
          Chưa có đánh giá nào cho hộp quà này.
          Hãy là người đầu tiên chia sẻ cảm nhận sau khi mua hàng!
        </p>
      `;
      return;
    }

    reviewsList.innerHTML = reviews.map((rv) => {
      const stars =
        "★".repeat(Math.min(5, Math.max(1, Number(rv.rating) || 5))) +
        "☆".repeat(Math.max(0, 5 - (Number(rv.rating) || 5)));

      const dateText = rv.createdAt
        ? new Date(rv.createdAt).toLocaleDateString("vi-VN")
        : "";

      return `
        <article class="detail-review-card">
          <div class="detail-review-card__top">
            <strong>${escapeHTML(rv.userName || "Khách hàng Sắp Tết")}</strong>
            <span class="detail-review-card__stars" aria-label="${rv.rating} sao">
              ${stars}
            </span>
          </div>

          <p class="detail-review-card__comment">
            ${escapeHTML(rv.comment || "")}
          </p>

          ${dateText
            ? `<time class="detail-review-card__date">${dateText}</time>`
            : ""}
        </article>
      `;
    }).join("");
  }

  async function refreshReviewsFromAPI(code) {
    try {
      // Nạp CSRF token nếu người dùng đang đăng nhập
      await window.apiRequest("/auth/me").catch(() => null);

      const reviewData = await window.apiRequest(
        `/reviews/${encodeURIComponent(code)}`
      );

      if (reviewData) {
        renderRating(reviewData.rating, reviewData.reviewCount);
        renderReviews(reviewData.reviews, reviewData.eligibility);
      }
    } catch (err) {
      console.warn("Không tải được trạng thái đánh giá:", err.message);
    }
  }

  function setupReviewComposer(code) {
    if (starPicker) {
      starPicker.addEventListener("click", (e) => {
        const btn = e.target.closest(".detail-star-btn");
        if (!btn) return;

        setSelectedStars(btn.dataset.rating);
      });
    }

    if (commentInput && charCountElement) {
      commentInput.addEventListener("input", () => {
        charCountElement.textContent =
          `${commentInput.value.length}/500 ký tự`;
      });
    }

    if (reviewForm) {
      reviewForm.addEventListener("submit", async (e) => {
        e.preventDefault();
        showReviewStatus("", "info");

        const rating = Number(ratingInput?.value || 5);
        const comment = (commentInput?.value || "").trim();

        if (comment.length < 5) {
          showReviewStatus(
            "Vui lòng nhập nhận xét tối thiểu 5 ký tự.",
            "error"
          );

          commentInput?.focus();
          return;
        }

        if (reviewSubmitBtn) {
          reviewSubmitBtn.disabled = true;
        }

        try {
          const updated = await window.apiRequest(
            `/reviews/${encodeURIComponent(code)}`,
            {
              method: "POST",
              body: { rating, comment }
            }
          );

          if (commentInput) commentInput.value = "";

          if (charCountElement) {
            charCountElement.textContent = "0/500 ký tự";
          }

          setSelectedStars(5);

          renderRating(updated.rating, updated.reviewCount);
          renderReviews(updated.reviews, updated.eligibility);

          if (
            window.SapTetUI &&
            typeof window.SapTetUI.toast === "function"
          ) {
            window.SapTetUI.toast({
              message: "Đã gửi đánh giá sản phẩm thành công!",
              type: "success"
            });
          }
        } catch (err) {
          showReviewStatus(
            err.message || "Không thể gửi đánh giá.",
            "error"
          );

          if (
            window.SapTetUI &&
            typeof window.SapTetUI.toast === "function"
          ) {
            window.SapTetUI.toast({
              message: err.message || "Không thể gửi đánh giá.",
              type: "error"
            });
          }
        } finally {
          if (reviewSubmitBtn) {
            reviewSubmitBtn.disabled = false;
          }
        }
      });
    }
  }

  // ---------- 8. Render sản phẩm liên quan ----------
  function renderRelated(related) {
    if (!relatedSection || !relatedGrid) return;

    if (!Array.isArray(related) || related.length === 0) {
      relatedSection.hidden = true;
      return;
    }

    relatedGrid.innerHTML = related.map((item) => {
      const code = encodeURIComponent(item.code || item.id);
      const imgSrc = resolveImageURL(item.imageUrl) || FALLBACK_IMAGE;

      const ratingBadge = item.rating
        ? `<span class="detail-related-card__rating">★ ${Number(item.rating).toFixed(1)}</span>`
        : "";

      return `
        <a class="detail-related-card" href="product-detail.html?id=${code}">
          <div class="detail-related-card__img-wrap">
            ${ratingBadge}

            <img
              src="${escapeHTML(imgSrc)}"
              alt="${escapeHTML(item.name)}"
              loading="lazy"
              onerror="this.onerror=null;this.src='${FALLBACK_IMAGE}';"
            >
          </div>

          <div class="detail-related-card__body">
            <span class="detail-related-card__cat">
              ${escapeHTML(item.category || "Hộp quà Tết")}
            </span>

            <h3>${escapeHTML(item.name)}</h3>

            <p class="detail-related-card__price">
              ${formatVND(item.price)}
            </p>
          </div>
        </a>
      `;
    }).join("");

    relatedSection.hidden = false;
  }

  // ---------- 9. Trạng thái không tìm thấy sản phẩm ----------
  function showNotFound(message) {
    if (loadingView) loadingView.hidden = true;
    if (detailView) detailView.hidden = true;
    if (reviewsSection) reviewsSection.hidden = true;
    if (relatedSection) relatedSection.hidden = true;
    if (notFoundView) notFoundView.hidden = false;

    if (errorMessage) {
      errorMessage.textContent = message;
    }

    document.title = "Không tìm thấy hộp quà | Sắp Tết";
  }

  function showStatus(message, type) {
    if (!statusElement) return;

    statusElement.textContent = message;
    statusElement.dataset.state = type || "info";
  }

  // ---------- 10. Gọi API và khởi tạo trang ----------
  async function loadDetailFromAPI() {
    if (!productId) {
      showNotFound(
        "Đường dẫn chưa có mã combo. Vui lòng chọn một hộp quà từ trang danh sách."
      );
      return;
    }

    if (typeof window.apiRequest !== "function") {
      showNotFound(
        "Chưa nạp được cấu hình kết nối API (api-client.js)."
      );
      return;
    }

    try {
      const data = await window.apiRequest(
        `/products/${encodeURIComponent(productId)}`
      );

      const product = data?.product || data;

      if (!product) {
        showNotFound(
          `Không tìm thấy sản phẩm có mã "${productId}".`
        );
        return;
      }

      if (typeof window.cacheProductsFromApi === "function") {
        window.cacheProductsFromApi([
          product,
          ...(product.related || [])
        ]);
      }

      const code = String(product.code || product.id || productId);
      const stock = Number(product.stock ?? 0);
      const isOutOfStock = !product.inStock || stock <= 0;

      setupProductImage(
        product.imageUrl || product.image,
        product.name,
        isOutOfStock
      );

      if (imageCaption) {
        imageCaption.textContent = product.type === "combo"
          ? "COMBO HỘP QUÀ PHỐI SẴN"
          : "SẢN PHẨM TUYỂN CHỌN SẮP TẾT";
      }

      if (idElement) idElement.textContent = code;
      if (nameElement) nameElement.textContent = product.name;

      if (categoryElement) {
        categoryElement.textContent =
          product.category || "Hộp quà Tết phối sẵn";
      }

      if (priceElement) {
        priceElement.textContent = formatVND(product.price);
      }

      if (descriptionElement) {
        descriptionElement.textContent = product.description || "";
      }

      if (breadcrumbName) {
        breadcrumbName.textContent = product.name;
      }

      if (discountElement) {
        if (
          product.discountPercent &&
          Number(product.discountPercent) > 0
        ) {
          discountElement.textContent =
            `Tiết kiệm ${Number(product.discountPercent)}%`;

          discountElement.hidden = false;
        } else {
          discountElement.hidden = true;
        }
      }

      if (stockBadgeElement) {
        stockBadgeElement.textContent = isOutOfStock
          ? "Hết hàng"
          : `Còn ${stock} hộp`;

        stockBadgeElement.dataset.state = isOutOfStock ? "out" : "in";
      }

      renderRating(product.rating, product.reviewCount);
      renderHighlights(product);
      renderComponents(product.components);
      renderReviews(product.reviews);
      renderRelated(product.related);

      setupReviewComposer(code);
      refreshReviewsFromAPI(code);

      const syncControls = setupQuantityValidator(product, code);
      syncControls(1);

      document.title = `${product.name} | Sắp Tết`;

      const metaDescription = document.querySelector(
        'meta[name="description"]'
      );

      if (metaDescription) {
        metaDescription.setAttribute(
          "content",
          `${product.name} - ${product.description || ""}`
        );
      }

      if (loadingView) {
        loadingView.hidden = true;
      }

      if (detailView) {
        detailView.hidden = false;
      }

      if (window.SapTetRecentlyViewed) {
        window.SapTetRecentlyViewed.record({
          id: code,
          name: product.name,
          price: product.price,
          image: product.imageUrl || product.image,
          category: product.category || "Hộp quà Tết"
        });
      }

      if (
        window.SapTetUI &&
        typeof window.SapTetUI.reveal === "function"
      ) {
        window.SapTetUI.reveal(detailView);
      }

      // ---------- 11. Thêm sản phẩm vào giỏ hàng ----------
      if (addButton) {
        addButton.addEventListener("click", function () {
          if (typeof addToCart !== "function") {
            showStatus(
              "Chức năng giỏ hàng chưa sẵn sàng.",
              "warning"
            );
            return;
          }

          const requestedQty = syncControls(qtyInput.value);

          if (requestedQty < 1) {
            showStatus(
              "Không thể thêm số lượng này vào giỏ hàng.",
              "error"
            );
            return;
          }

          try {
            const added = addToCart(code, requestedQty);

            if (added) {
              const msg =
                `Đã thêm ${requestedQty} × ${product.name} vào giỏ hàng.`;

              if (
                window.SapTetUI &&
                typeof window.SapTetUI.toast === "function"
              ) {
                window.SapTetUI.toast({
                  message: msg,
                  type: "success"
                });

                showStatus("", "success");
              } else {
                showStatus(msg, "success");
              }

              syncControls(1);
            } else {
              const errMsg =
                "Số lượng vượt quá tồn kho hiện có trong giỏ hàng.";

              if (
                window.SapTetUI &&
                typeof window.SapTetUI.toast === "function"
              ) {
                window.SapTetUI.toast({
                  message: errMsg,
                  type: "error"
                });
              }

              showStatus(errMsg, "error");
            }
          } catch (error) {
            showStatus(
              "Chưa thể thêm hộp quà vào giỏ. Vui lòng thử lại.",
              "error"
            );

            console.error("Lỗi khi gọi addToCart:", error);
          }
        });
      }
    } catch (error) {
      console.error("Lỗi khi gọi API chi tiết sản phẩm:", error);

      showNotFound(
        error.message || `Không tìm thấy sản phẩm có mã "${productId}".`
      );
    }
  }

  loadDetailFromAPI();
})();
