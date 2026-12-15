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

  function initRepeatableMaskTransitions() {
    const targets = Array.from(document.querySelectorAll("[data-mask-transition=\"circle\"]"));
    const reduceMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!targets.length || reduceMotion) return;

    document.documentElement.classList.add("st-mask-transition-ready");
    let frame = 0;

    function updateMaskProgress() {
      frame = 0;
      const viewportHeight = Math.max(1, window.innerHeight);

      targets.forEach((element) => {
        const rect = element.getBoundingClientRect();
        // Keep the story fully revealed at center, then spread the reversible
        // transition over a generous scroll distance in both directions.
        const centerOffset = rect.top + rect.height / 2 - viewportHeight / 2;
        const travelDistance = Math.max(660, Math.min(viewportHeight * 1.18, rect.height * 1.28));
        const travelProgress = Math.max(0, Math.min(1, Math.abs(centerOffset) / travelDistance));
        const easedProgress = travelProgress * travelProgress * (3 - 2 * travelProgress);
        const visibleProgress = 1 - easedProgress;

        element.style.setProperty("--story-open", `${(visibleProgress * 100).toFixed(1)}%`);
        element.style.setProperty("--st-mask-radius", `${(visibleProgress * 165).toFixed(2)}%`);
      });
    }

    function requestMaskUpdate() {
      if (frame) return;
      frame = window.requestAnimationFrame(updateMaskProgress);
    }

    window.addEventListener("scroll", requestMaskUpdate, { passive: true });
    window.addEventListener("resize", requestMaskUpdate, { passive: true });
    requestMaskUpdate();
  }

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

  function initLiquidCursor() {
    const finePointer = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const reducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reducedMotion || !document.body || document.querySelector(".st-liquid-cursor")) return;

    const canvas = document.createElement("canvas");
    canvas.className = "st-liquid-cursor";
    canvas.setAttribute("aria-hidden", "true");
    Object.assign(canvas.style, {
      position: "fixed",
      inset: "0",
      width: "100vw",
      height: "100vh",
      zIndex: "1089",
      pointerEvents: "none",
      opacity: "0",
      mixBlendMode: "normal",
      transition: "opacity 300ms ease-out"
    });

    const context = canvas.getContext("2d", { alpha: true, desynchronized: true });
    if (!context) return;
    document.body.appendChild(canvas);

    const halo = document.createElement("div");
    halo.className = "st-liquid-cursor__halo";
    halo.setAttribute("aria-hidden", "true");
    Object.assign(halo.style, {
      position: "fixed",
      left: "0",
      top: "0",
      width: "190px",
      height: "190px",
      zIndex: "1090",
      pointerEvents: "none",
      opacity: "0",
      background: "radial-gradient(circle, rgba(255,249,239,.34) 0%, rgba(255,222,89,.23) 18%, rgba(240,104,39,.11) 40%, rgba(181,5,0,0) 72%)",
      mixBlendMode: "screen",
      transform: "translate3d(-240px,-240px,0)",
      willChange: "transform, opacity",
      transition: "opacity 300ms ease-out"
    });
    document.body.appendChild(halo);

    const trail = [];
    const lifetime = 320;
    let pixelRatio = 1;
    let frame = 0;
    let lastPointerTime = 0;
    let previousBounds = null;
    let fadeTimer = 0;

    function resizeCanvas() {
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.25);
      canvas.width = Math.round(window.innerWidth * pixelRatio);
      canvas.height = Math.round(window.innerHeight * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
      previousBounds = null;
    }

    function requestDraw() {
      if (frame) return;
      frame = window.requestAnimationFrame(drawTrail);
    }

    function addPointerPoint(event) {
      if (event.pointerType === "touch") return;
      const now = performance.now();
      if (fadeTimer) window.clearTimeout(fadeTimer);
      if (lastPointerTime && now - lastPointerTime > 180) trail.length = 0;
      const previous = trail[trail.length - 1];
      if (previous) {
        const distance = Math.hypot(event.clientX - previous.x, event.clientY - previous.y);
        const elapsed = Math.max(8, now - (lastPointerTime || previous.time));
        const vx = (event.clientX - previous.x) / elapsed;
        const vy = (event.clientY - previous.y) / elapsed;
        const speed = Math.min(1, Math.hypot(vx, vy) / 1.6);
        const steps = Math.min(8, Math.max(1, Math.ceil(distance / 16)));
        for (let step = 1; step <= steps; step += 1) {
          const progress = step / steps;
          trail.push({
            x: previous.x + (event.clientX - previous.x) * progress,
            y: previous.y + (event.clientY - previous.y) * progress,
            time: now - (steps - step) * (elapsed / steps),
            speed
          });
        }
      } else {
        trail.push({ x: event.clientX, y: event.clientY, time: now, speed: 0 });
      }
      lastPointerTime = now;
      if (trail.length > 28) trail.splice(0, trail.length - 28);
      canvas.style.opacity = "1";
      halo.style.transform = `translate3d(${event.clientX - 95}px,${event.clientY - 95}px,0)`;
      halo.style.opacity = "1";
      requestDraw();
      fadeTimer = window.setTimeout(() => {
        canvas.style.opacity = "0";
        halo.style.opacity = "0";
        fadeTimer = window.setTimeout(() => {
          trail.length = 0;
          lastPointerTime = 0;
          clearPreviousTrail(null);
          fadeTimer = 0;
        }, 320);
      }, 90);
    }

    function getTrailBounds() {
      if (!trail.length) return null;
      let minX = trail[0].x;
      let minY = trail[0].y;
      let maxX = minX;
      let maxY = minY;
      trail.forEach((point) => {
        minX = Math.min(minX, point.x);
        minY = Math.min(minY, point.y);
        maxX = Math.max(maxX, point.x);
        maxY = Math.max(maxY, point.y);
      });
      const padding = 100;
      const left = Math.max(0, minX - padding);
      const top = Math.max(0, minY - padding);
      const right = Math.min(window.innerWidth, maxX + padding);
      const bottom = Math.min(window.innerHeight, maxY + padding);
      return { left, top, right, bottom };
    }

    function clearPreviousTrail(currentBounds) {
      if (previousBounds || currentBounds) {
        const left = Math.max(0, Math.min(previousBounds?.left ?? currentBounds.left, currentBounds?.left ?? previousBounds.left));
        const top = Math.max(0, Math.min(previousBounds?.top ?? currentBounds.top, currentBounds?.top ?? previousBounds.top));
        const right = Math.min(window.innerWidth, Math.max(previousBounds?.right ?? currentBounds.right, currentBounds?.right ?? previousBounds.right));
        const bottom = Math.min(window.innerHeight, Math.max(previousBounds?.bottom ?? currentBounds.bottom, currentBounds?.bottom ?? previousBounds.bottom));
        context.clearRect(left, top, right - left, bottom - top);
      }
      previousBounds = currentBounds;
    }

    function traceSmoothPath(points) {
      context.beginPath();
      context.moveTo(points[0].x, points[0].y);
      if (points.length === 2) {
        context.lineTo(points[1].x, points[1].y);
        return;
      }
      for (let index = 1; index < points.length - 1; index += 1) {
        const current = points[index];
        const next = points[index + 1];
        const midpointX = (current.x + next.x) * 0.5;
        const midpointY = (current.y + next.y) * 0.5;
        context.quadraticCurveTo(current.x, current.y, midpointX, midpointY);
      }
      const last = points[points.length - 1];
      context.lineTo(last.x, last.y);
    }

    function drawTrail() {
      frame = 0;
      const now = performance.now();
      while (trail.length && now - trail[0].time > lifetime) trail.shift();

      const currentBounds = getTrailBounds();
      clearPreviousTrail(currentBounds);
      context.lineCap = "round";
      context.lineJoin = "round";
      if (trail.length > 1) {
        const first = trail[0];
        const head = trail[trail.length - 1];
        const speed = head.speed || 0;
        const opacity = Math.max(0, 1 - (now - head.time) / lifetime);

        // Draw one continuous spline instead of many overlapping gradient strokes.
        const ribbon = context.createLinearGradient(first.x, first.y, head.x, head.y);
        ribbon.addColorStop(0, "rgba(181, 5, 0, 0)");
        ribbon.addColorStop(0.26, "rgba(181, 5, 0, .05)");
        ribbon.addColorStop(0.68, "rgba(240, 104, 39, .17)");
        ribbon.addColorStop(1, "rgba(255, 222, 89, .27)");
        context.globalAlpha = opacity;
        context.strokeStyle = ribbon;
        context.lineWidth = 30 + speed * 16;
        traceSmoothPath(trail);
        context.stroke();

        context.globalAlpha = 1;
      }

    }

    resizeCanvas();
    window.addEventListener("resize", resizeCanvas, { passive: true });
    window.addEventListener("pointermove", addPointerPoint, { passive: true });
    window.addEventListener("blur", () => {
      if (fadeTimer) window.clearTimeout(fadeTimer);
      fadeTimer = 0;
      trail.length = 0;
      lastPointerTime = 0;
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      previousBounds = null;
      canvas.style.opacity = "0";
      halo.style.opacity = "0";
    });
  }

  const prefersReducedMotion = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (parallaxTargets.length && !prefersReducedMotion) {
    window.addEventListener("scroll", requestParallaxUpdate, { passive: true });
    window.addEventListener("resize", requestParallaxUpdate, { passive: true });
    requestParallaxUpdate();
  }

  initRepeatableMaskTransitions();
  initLiquidCursor();
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initLiquidNavIndicator, { once: true });
  } else {
    initLiquidNavIndicator();
  }

  window.SapTetUI = Object.assign(window.SapTetUI || {}, {
    toast,
    closeToast,
    reveal,
    refreshReveal: reveal
  });

  reveal(document);
})();
