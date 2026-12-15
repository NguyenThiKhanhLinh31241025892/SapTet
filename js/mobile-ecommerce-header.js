/* Sắp Tết — mobile ecommerce header.
   Desktop keeps the original horizontal liquid-glass navigation.
   Mobile has compact commerce actions and an expandable navigation panel. */
(() => {
  const MOBILE_QUERY = window.matchMedia("(max-width: 760px)");

  const setupHeader = header => {
    const container = header.querySelector(".header-container");
    const nav = container?.querySelector(".main-nav");
    if (!container || !nav || container.dataset.mobileHeaderReady === "true") return;
    container.dataset.mobileHeaderReady = "true";

    const cart = nav.querySelector("a.cart-link");
    const account = nav.querySelector("[data-account-nav]");
    if (!cart && !account) return;

    const cartMarker = cart ? document.createComment("cart-home-position") : null;
    const accountMarker = account ? document.createComment("account-home-position") : null;
    if (cart) cart.before(cartMarker);
    if (account) account.before(accountMarker);

    if (!nav.id) nav.id = `saptet-mobile-nav-${Math.random().toString(36).slice(2, 8)}`;
    nav.setAttribute("aria-hidden", "true");

    const actions = document.createElement("div");
    actions.className = "mobile-header-actions";
    actions.setAttribute("aria-label", "Thao tác mua sắm");

    const menuToggle = document.createElement("button");
    menuToggle.type = "button";
    menuToggle.className = "mobile-menu-toggle";
    menuToggle.setAttribute("aria-label", "Mở danh mục");
    menuToggle.setAttribute("aria-controls", nav.id);
    menuToggle.setAttribute("aria-expanded", "false");
    menuToggle.innerHTML = '<span></span><span></span><span></span>';

    const closeMenu = () => {
      nav.classList.remove("is-mobile-open");
      nav.setAttribute("aria-hidden", "true");
      menuToggle.setAttribute("aria-expanded", "false");
      menuToggle.setAttribute("aria-label", "Mở danh mục");
    };

    const openMenu = () => {
      nav.classList.add("is-mobile-open");
      nav.setAttribute("aria-hidden", "false");
      menuToggle.setAttribute("aria-expanded", "true");
      menuToggle.setAttribute("aria-label", "Đóng danh mục");
      requestAnimationFrame(() => {
        window.dispatchEvent(new CustomEvent("sapTetMobileNavOpened"));
      });
    };

    menuToggle.addEventListener("click", () => {
      nav.classList.contains("is-mobile-open") ? closeMenu() : openMenu();
    });

    nav.addEventListener("click", event => {
      if (event.target.closest("a.nav-link")) closeMenu();
    });

    document.addEventListener("keydown", event => {
      if (event.key === "Escape") closeMenu();
    });

    document.addEventListener("click", event => {
      if (!header.contains(event.target)) closeMenu();
    });

    const moveForViewport = () => {
      if (MOBILE_QUERY.matches) {
        if (cart && cart.parentElement !== actions) actions.appendChild(cart);
        if (account && account.parentElement !== actions) actions.appendChild(account);
        if (menuToggle.parentElement !== actions) actions.appendChild(menuToggle);
        if (!actions.isConnected) container.appendChild(actions);
        closeMenu();
      } else {
        closeMenu();
        if (cart && cart.parentElement !== nav && cartMarker?.parentNode === nav) nav.insertBefore(cart, cartMarker);
        if (account && account.parentElement !== nav && accountMarker?.parentNode === nav) nav.insertBefore(account, accountMarker);
        actions.remove();
        nav.removeAttribute("aria-hidden");
        nav.classList.remove("is-mobile-open");
      }
    };

    moveForViewport();
    if (MOBILE_QUERY.addEventListener) MOBILE_QUERY.addEventListener("change", moveForViewport);
    else MOBILE_QUERY.addListener(moveForViewport);
  };

  const init = () => document.querySelectorAll(".site-header").forEach(setupHeader);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init, { once: true });
  } else {
    init();
  }
})();
