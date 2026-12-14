/* ========================================================================== */
/* SẮP TẾT · AI CHATBOT WIDGET LOGIC (Task 3.5.11.3)                          */
/* Kết nối API POST /api/chatbot qua window.apiRequest                        */
/* ========================================================================== */

(function () {
  if (document.getElementById("st-chatbot-root")) return;

  const WELCOME_MESSAGE =
    "Xin chào! Mình là trợ lý tư vấn quà Tết của Sắp Tết 🧧\nBạn đang tìm hộp quà biếu ai, ngân sách khoảng bao nhiêu hay thích vị trà/mứt/hạt nào để mình gợi ý nhé?";

  const QUICK_SUGGESTIONS = [
    "Quà biếu bố mẹ dưới 500k",
    "Hộp quà sang trọng biếu sếp",
    "Gợi ý combo quà Tết chay",
    "Quà Tết tầm 300k tặng bạn bè"
  ];

  const FALLBACK_IMG = "images/logo-sap-tet.png";

  const state = {
    isOpen: false,
    isLoading: false,
    history: [] // Lưu tối đa 4 lượt hội thoại gần nhất gửi lên backend
  };

  function formatVnd(amount) {
    return `${Number(amount || 0).toLocaleString("vi-VN")}đ`;
  }

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function createWidgetMarkup() {
    const root = document.createElement("div");
    root.id = "st-chatbot-root";
    root.className = "st-chatbot";

    const chipsHtml = QUICK_SUGGESTIONS.map(
      (q) =>
        `<button type="button" class="st-chatbot__chip" data-question="${escapeHtml(q)}">${escapeHtml(q)}</button>`
    ).join("");

    root.innerHTML = `
      <section class="st-chatbot__window" id="st-chatbot-window" role="dialog" aria-label="Trợ lý tư vấn quà Sắp Tết" hidden>
        <header class="st-chatbot__header">
          <div class="st-chatbot__brand">
            <div class="st-chatbot__avatar" aria-hidden="true">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M12 8V4H8"/>
                <rect width="16" height="12" x="4" y="8" rx="2"/>
                <path d="M2 14h2"/>
                <path d="M20 14h2"/>
                <path d="M15 13v2"/>
                <path d="M9 13v2"/>
              </svg>
            </div>
            <div class="st-chatbot__title-group">
              <h2 class="st-chatbot__title">Trợ lý quà Sắp Tết</h2>
              <p class="st-chatbot__subtitle"><span class="st-chatbot__dot" aria-hidden="true"></span>Tư vấn chọn quà &amp; ngân sách</p>
            </div>
          </div>
          <div class="st-chatbot__header-actions">
            <button type="button" class="st-chatbot__icon-btn" id="st-chatbot-reset" title="Làm mới cuộc trò chuyện" aria-label="Làm mới cuộc trò chuyện">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
                <path d="M3 3v5h5"/>
              </svg>
            </button>
            <button type="button" class="st-chatbot__icon-btn" id="st-chatbot-close" title="Đóng chat" aria-label="Đóng cửa sổ chat">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M18 6 6 18"/>
                <path d="m6 6 12 12"/>
              </svg>
            </button>
          </div>
        </header>

        <div class="st-chatbot__messages" id="st-chatbot-messages" role="log" aria-live="polite"></div>

        <div class="st-chatbot__suggestions" id="st-chatbot-suggestions" aria-label="Câu hỏi gợi ý">
          ${chipsHtml}
        </div>

        <form class="st-chatbot__form" id="st-chatbot-form" autocomplete="off">
          <input
            type="text"
            class="st-chatbot__input"
            id="st-chatbot-input"
            maxlength="500"
            placeholder="Hỏi gợi ý hộp quà, ngân sách..."
            aria-label="Nhập câu hỏi tư vấn quà Tết"
          />
          <button type="submit" class="st-chatbot__send" id="st-chatbot-send" aria-label="Gửi tin nhắn">
            <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="m22 2-7 20-4-9-9-4Z"/>
              <path d="M22 2 11 13"/>
            </svg>
          </button>
        </form>
      </section>

      <button
        type="button"
        class="st-chatbot__launcher"
        id="st-chatbot-launcher"
        aria-expanded="false"
        aria-controls="st-chatbot-window"
      >
        <span class="st-chatbot__launcher-icon" aria-hidden="true">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
            <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>
          </svg>
        </span>
        <span class="st-chatbot__launcher-text">Tư vấn quà Tết</span>
        <span class="st-chatbot__launcher-badge" aria-hidden="true"></span>
      </button>
    `;

    document.body.appendChild(root);
    return root;
  }

  const rootEl = createWidgetMarkup();
  const windowEl = rootEl.querySelector("#st-chatbot-window");
  const launcherEl = rootEl.querySelector("#st-chatbot-launcher");
  const closeEl = rootEl.querySelector("#st-chatbot-close");
  const resetEl = rootEl.querySelector("#st-chatbot-reset");
  const messagesEl = rootEl.querySelector("#st-chatbot-messages");
  const suggestionsEl = rootEl.querySelector("#st-chatbot-suggestions");
  const formEl = rootEl.querySelector("#st-chatbot-form");
  const inputEl = rootEl.querySelector("#st-chatbot-input");
  const sendEl = rootEl.querySelector("#st-chatbot-send");

  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  function setControlsDisabled(disabled) {
    state.isLoading = disabled;
    inputEl.disabled = disabled;
    sendEl.disabled = disabled;
    suggestionsEl.querySelectorAll(".st-chatbot__chip").forEach((btn) => {
      btn.disabled = disabled;
    });
  }

  function renderProductCards(recommendations, filterUrl) {
    const items = Array.isArray(recommendations) ? recommendations : [];
    if (items.length === 0 && !filterUrl) return null;

    const wrap = document.createElement("div");
    wrap.className = "st-chat-products";

    items.forEach((item) => {
      const card = document.createElement("article");
      card.className = "st-chat-card";

      const imgSrc = item.imageUrl ? escapeHtml(item.imageUrl) : FALLBACK_IMG;
      const detailUrl = `product-detail.html?id=${encodeURIComponent(item.code || item.id || "")}`;
      const hasDiscount = Number(item.originalPrice) > Number(item.price);

      card.innerHTML = `
        <img
          class="st-chat-card__img"
          src="${imgSrc}"
          alt="${escapeHtml(item.name)}"
          loading="lazy"
          onerror="this.onerror=null;this.src='${FALLBACK_IMG}';"
        />
        <div class="st-chat-card__body">
          <h3 class="st-chat-card__name" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</h3>
          <div class="st-chat-card__price-row">
            <span class="st-chat-card__price">${formatVnd(item.price)}</span>
            ${hasDiscount ? `<span class="st-chat-card__old-price">${formatVnd(item.originalPrice)}</span>` : ""}
          </div>
          <a class="st-chat-card__link" href="${escapeHtml(detailUrl)}">Xem chi tiết</a>
        </div>
      `;

      wrap.appendChild(card);
    });

    if (filterUrl) {
      const filterLink = document.createElement("a");
      filterLink.className = "st-chat-filter-btn";
      filterLink.href = filterUrl;
      filterLink.textContent = "Xem thêm sản phẩm trong bộ lọc →";
      wrap.appendChild(filterLink);
    }

    return wrap;
  }

  function appendMessage({ sender, text, recommendations, filterUrl, isError }) {
    const row = document.createElement("div");
    row.className = `st-chat-msg st-chat-msg--${sender}${isError ? " st-chat-msg--error" : ""}`;

    const bubble = document.createElement("div");
    bubble.className = "st-chat-msg__bubble";
    bubble.textContent = text;
    row.appendChild(bubble);

    if (sender === "bot") {
      const cardsBlock = renderProductCards(recommendations, filterUrl);
      if (cardsBlock) {
        row.appendChild(cardsBlock);
      }
    }

    messagesEl.appendChild(row);
    scrollToBottom();
    return row;
  }

  function showTypingIndicator() {
    const row = document.createElement("div");
    row.className = "st-chat-msg st-chat-msg--bot";
    row.id = "st-chatbot-typing";
    row.innerHTML = `
      <div class="st-chat-typing" aria-label="Trợ lý đang soạn câu trả lời">
        <span></span><span></span><span></span>
      </div>
    `;
    messagesEl.appendChild(row);
    scrollToBottom();
  }

  function hideTypingIndicator() {
    const typingEl = document.getElementById("st-chatbot-typing");
    if (typingEl) typingEl.remove();
  }

  function initConversation() {
    messagesEl.innerHTML = "";
    state.history = [];
    appendMessage({
      sender: "bot",
      text: WELCOME_MESSAGE
    });
  }

  function toggleChat(forceOpen) {
    const nextState = typeof forceOpen === "boolean" ? forceOpen : !state.isOpen;
    state.isOpen = nextState;
    windowEl.hidden = !nextState;
    launcherEl.setAttribute("aria-expanded", String(nextState));

    if (nextState) {
      scrollToBottom();
      setTimeout(() => inputEl.focus(), 60);
    }
  }

  async function sendQuestion(rawText) {
    const message = String(rawText || "").trim();
    if (!message || state.isLoading) return;

    appendMessage({ sender: "user", text: message });
    inputEl.value = "";
    setControlsDisabled(true);
    showTypingIndicator();

    try {
      if (typeof window.apiRequest !== "function") {
        throw new Error("API client chưa sẵn sàng.");
      }

      const data = await window.apiRequest("/api/chatbot", {
        method: "POST",
        body: {
          message,
          history: state.history.slice(-4)
        }
      });

      hideTypingIndicator();

      const replyText =
        data?.reply ||
        "Mình đã tìm thấy một số gợi ý phù hợp dành cho bạn:";

      appendMessage({
        sender: "bot",
        text: replyText,
        recommendations: data?.recommendations || [],
        filterUrl: data?.filterUrl || ""
      });

      // Lưu lịch sử hội thoại cho các câu hỏi nối tiếp
      state.history.push(
        { role: "user", text: message },
        { role: "model", text: replyText }
      );
      if (state.history.length > 6) {
        state.history = state.history.slice(-6);
      }
    } catch (err) {
      hideTypingIndicator();
      const errorMsg =
        err?.message ||
        "Hệ thống tư vấn đang bận. Bạn thử lại sau giây lát hoặc xem danh mục sản phẩm nhé!";

      appendMessage({
        sender: "bot",
        text: errorMsg,
        filterUrl: "products.html",
        isError: true
      });
    } finally {
      setControlsDisabled(false);
      inputEl.focus();
    }
  }

  // Sự kiện UI
  launcherEl.addEventListener("click", () => toggleChat());
  closeEl.addEventListener("click", () => toggleChat(false));

  resetEl.addEventListener("click", () => {
    if (state.isLoading) return;
    initConversation();
    inputEl.focus();
  });

  suggestionsEl.addEventListener("click", (e) => {
    const chip = e.target.closest(".st-chatbot__chip");
    if (!chip) return;
    const question = chip.getAttribute("data-question");
    if (question) sendQuestion(question);
  });

  formEl.addEventListener("submit", (e) => {
    e.preventDefault();
    sendQuestion(inputEl.value);
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && state.isOpen) {
      toggleChat(false);
      launcherEl.focus();
    }
  });

  // Khởi tạo lời chào đầu tiên
  initConversation();
})();