/* SẮP TẾT · Shared UI behavior.
 * Provides a reusable toast API and progressive-enhancement scroll reveal.
 * No framework or third-party dependency is required.
 */
"use strict";

(function () {
  const TOAST_DEFAULT_DURATION = 3200;
  const TOAST_TYPES = new Set(["success", "error", "warning", "info"]);
  let toastTimer = null;
  let toastRemovalTimer = null;
  let activeToast = null;
  let toastRegion = null;

  function getToastRegion() {
    if (toastRegion && document.body.contains(toastRegion)) return toastRegion;
    toastRegion = document.getElementById("st-toast-region");

    if (!toastRegion) {
      toastRegion = document.createElement("div");
      toastRegion.id = "st-toast-region";
      toastRegion.className = "st-toast-region";
      toastRegion.setAttribute("aria-label", "Thông báo");
      document.body.appendChild(toastRegion);
    }
    return toastRegion;
  }

  function closeToast() {
    if (toastTimer) window.clearTimeout(toastTimer);
    if (toastRemovalTimer) window.clearTimeout(toastRemovalTimer);
    toastTimer = null;
    toastRemovalTimer = null;

    if (!activeToast) return;
    const current = activeToast;
    activeToast = null;
    current.classList.remove("is-visible");
    toastRemovalTimer = window.setTimeout(() => {
      current.remove();
      toastRemovalTimer = null;
    }, 220);
  }

  function toast(options) {
    const config = typeof options === "string" ? { message: options } : (options || {});
    const message = String(config.message || "").trim();
    if (!message) return null;

    const type = TOAST_TYPES.has(config.type) ? config.type : "info";
    const duration = Number.isFinite(Number(config.duration))
      ? Math.max(0, Number(config.duration))
      : TOAST_DEFAULT_DURATION;
    const dismissible = Boolean(config.dismissible) || duration === 0;

    closeToast();
    const region = getToastRegion();
    const node = document.createElement("div");
    node.className = `cart-toast st-toast st-toast--${type}`;
    node.setAttribute("role", type === "error" ? "alert" : "status");

    const icon = document.createElement("span");
    icon.className = "cart-toast__icon";
    icon.setAttribute("aria-hidden", "true");
    icon.textContent = type === "success" ? "✓" : type === "error" ? "!" : type === "warning" ? "!" : "i";

    const text = document.createElement("span");
    text.className = "cart-toast__message";
    text.textContent = message;
    node.append(icon, text);

    if (dismissible) {
      const closeButton = document.createElement("button");
      closeButton.type = "button";
      closeButton.className = "cart-toast__close";
      closeButton.setAttribute("aria-label", "Đóng thông báo");
      closeButton.textContent = "×";
      closeButton.addEventListener("click", closeToast);
      node.appendChild(closeButton);
    }

    region.replaceChildren(node);
    activeToast = node;
    window.requestAnimationFrame(() => {
      if (activeToast === node) node.classList.add("is-visible");
    });

    if (duration > 0) toastTimer = window.setTimeout(closeToast, duration);
    return node;
  }

  let revealObserver = null;
  const observedRevealTargets = new WeakSet();

  function reveal(root) {
    const scope = root || document;
    const targets = [];
    if (scope.nodeType === 1 && scope.matches && scope.matches("[data-reveal]")) {
      targets.push(scope);
    }
    if (scope.querySelectorAll) {
      targets.push(...scope.querySelectorAll("[data-reveal]"));
    }
    if (!targets.length) return;

    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduceMotion || !("IntersectionObserver" in window)) {
      targets.forEach((element) => element.classList.add("is-revealed"));
      return;
    }

    document.documentElement.classList.add("st-scroll-reveal-ready");
    if (!revealObserver) {
      revealObserver = new IntersectionObserver((entries, currentObserver) => {
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("is-revealed");
          currentObserver.unobserve(entry.target);
        });
      }, {
        threshold: 0.12,
        rootMargin: "0px 0px -8% 0px"
      });
    }

    targets.forEach((element) => {
      if (observedRevealTargets.has(element) || element.classList.contains("is-revealed")) return;
      observedRevealTargets.add(element);
      revealObserver.observe(element);
    });
  }


  const parallaxTargets = Array.from(document.querySelectorAll("[data-parallax]"));
  let parallaxFrame = 0;

  function updateParallax() {
    parallaxFrame = 0;
    if (!parallaxTargets.length) return;
    const viewportCenter = window.innerHeight * 0.5;
    parallaxTargets.forEach((element) => {
      const rect = element.getBoundingClientRect();
      const speed = Math.max(0, Math.min(0.12, Number(element.dataset.parallax) || 0));
      const distance = (viewportCenter - (rect.top + rect.height * 0.5)) * speed;
      const offset = Math.max(-28, Math.min(28, distance));
      element.style.setProperty("--st-parallax-y", `${offset.toFixed(1)}px`);
    });
  }

  function requestParallaxUpdate() {
    if (parallaxFrame || !parallaxTargets.length) return;
    parallaxFrame = window.requestAnimationFrame(updateParallax);
  }

  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (parallaxTargets.length && !prefersReducedMotion) {
    window.addEventListener("scroll", requestParallaxUpdate, { passive: true });
    window.addEventListener("resize", requestParallaxUpdate, { passive: true });
    requestParallaxUpdate();
  }

  window.SapTetUI = Object.assign(window.SapTetUI || {}, {
    toast,
    closeToast,
    reveal,
    refreshReveal: reveal
  });

  reveal(document);
})();
