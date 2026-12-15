/* Sắp Tết — liquid lens: horizontal glide, true nav-center alignment, persistent active page */
(() => {
  const init = () => {
    document.querySelectorAll('.site-header .main-nav').forEach(nav => {
      if (nav.dataset.liquidGlassReady === 'true') return;
      nav.dataset.liquidGlassReady = 'true';

      const lens = document.createElement('span');
      lens.className = 'liquid-glass-lens';
      lens.setAttribute('aria-hidden', 'true');
      const caustic = document.createElement('span');
      caustic.className = 'lens-caustic';
      lens.append(caustic);
      nav.prepend(lens);

      const getItems = () => Array.from(nav.querySelectorAll(':scope > a.nav-link, :scope > .account-nav'))
        .filter(el => el.getClientRects().length && getComputedStyle(el).display !== 'none');

      const current = nav.querySelector(':scope > .nav-link.active, :scope > [aria-current="page"]');
      let hovered = null, raf = 0;

      const place = (item, immediate = false) => {
        if (!item) return;
        const navRect = nav.getBoundingClientRect();
        const itemRect = item.getBoundingClientRect();
        const x = itemRect.left - navRect.left + nav.scrollLeft;
        const width = itemRect.width;
        const mobileDrawer = window.matchMedia("(max-width: 760px)").matches;

        const apply = () => {
          lens.style.width = `${width}px`;
          if (mobileDrawer) {
            const y = itemRect.top - navRect.top + nav.scrollTop;
            lens.style.height = `${itemRect.height}px`;
            lens.style.transform = `translate3d(${x}px, ${y}px, 0)`;
          } else {
            lens.style.height = '';
            lens.style.transform = `translate3d(${x}px, -50%, 0)`;
          }
          lens.style.opacity = '1';
        };
        if (immediate) {
          const transition = lens.style.transition;
          lens.style.transition = 'none';
          apply();
          lens.getBoundingClientRect();
          lens.style.transition = transition;
        } else {
          apply();
        }
      };

      const moveTo = item => {
        if (!item) return;
        if (raf) cancelAnimationFrame(raf);
        raf = requestAnimationFrame(() => {
          place(item);
          raf = 0;
        });
        getItems().forEach(el => el.classList.toggle('lens-hover', el === item));
        hovered = item;
      };

      const restoreCurrent = () => {
        hovered = null;
        getItems().forEach(el => el.classList.remove('lens-hover'));
        if (current) place(current);
        else lens.style.opacity = '0';
      };

      getItems().forEach(item => {
        item.addEventListener('pointerenter', e => {
          if (e.pointerType === 'touch') return;
          moveTo(item);
        }, { passive: true });
        item.addEventListener('focus', () => moveTo(item));
      });

      nav.addEventListener('pointerleave', restoreCurrent, { passive: true });
      nav.addEventListener('focusout', e => {
        if (!nav.contains(e.relatedTarget)) restoreCurrent();
      });

      /* Keep the lens under the current page's label from first paint. */
      if (current && getComputedStyle(nav).display !== 'none') place(current, true);
      else lens.style.opacity = '0';

      window.addEventListener('sapTetMobileNavOpened', () => {
        if (current) requestAnimationFrame(() => place(current, true));
      });

      if ('ResizeObserver' in window) {
        const observer = new ResizeObserver(() => {
          const target = hovered || current;
          if (target) place(target, true);
        });
        observer.observe(nav);
        getItems().forEach(item => observer.observe(item));
      } else {
        window.addEventListener('resize', () => {
          const target = hovered || current;
          if (target) place(target, true);
        }, { passive: true });
      }
    });
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
