# SẮP TẾT ADMIN — SHARED UI IMPLEMENTATION HANDOFF

## Design decision
- Sidebar: Wine Glass.
- Surface direction: Rich Liquid Glass.
- Admin must inherit the website's shared UI foundation. `css/style.css` remains the source of truth for brand tokens, typography, shared components, modal shell, Toast, loading/empty states and reduced-motion behavior.
- `css/hover-motion.css` is loaded as the shared interaction layer.
- `admin/css/admin.css` owns only Admin information architecture, responsive composition and Admin-specific glass skin. It must not redefine brand tokens or create a second typography system.

## Load order on every Admin page
1. Google Fonts: Be Vietnam Pro weights 400, 500, 600, 700, 800.
2. `../css/style.css`
3. `../css/hover-motion.css`
4. `css/admin.css`

Runtime scripts:
- Existing API config and API client remain unchanged.
- `../js/shared-ui.js` provides the shared Toast and reveal API.
- `admin/js/admin-shell.js` renders the common Wine Glass sidebar and glass topbar.
- `admin/js/admin-ui.js` adds shared `st-*` component contracts to static and dynamically rendered controls without removing legacy selectors used by business logic.
- Existing page-specific scripts remain in place.

## Visual contracts
- Brand tokens are inherited from `:root` in `css/style.css` (`--st-color-*`, `--st-font-family`, `--st-space-*`, `--st-radius-*`, `--st-shadow-*`, `--st-motion-*`, `--st-ease-*`, `--st-z-*`).
- Glass material inherits Homepage values: `--st-glass-blur`, `--st-glass-saturate`, `--st-glass-border`, `--st-glass-highlight`, `--st-glass-shadow`, `--st-glass-shadow-hover`, and `--st-shine-duration`.
- Sidebar is a wine-colored glass panel with cream text, restrained gold edge light, layered inset highlight and backdrop blur.
- Topbar and main content surfaces use cream glass.
- KPI cards, filter/toolbars, tables, detail frames and modals use glass surfaces.
- Inputs use translucent cream glass with gold focus treatment. They remain readable and are not given exaggerated shine.
- Shared `.st-btn` variants and sizes are attached while retaining legacy `.btn*` hooks.
- Shared `.st-input`, `.st-field`, `.st-label`, `.st-modal*`, `.st-glass-panel*`, `.st-glass-card*` classes are reused.
- Reduced motion is respected. Hover is limited to fine-pointer devices; mobile navigation becomes an off-canvas sidebar.

## Files added/updated
Added:
- `admin/css/admin.css`
- `admin/js/admin-shell.js`
- `admin/js/admin-ui.js`
- `admin/ADMIN-UI-HANDOFF.md`

Updated:
- `admin/index.html`
- `admin/products.html`
- `admin/categories.html`
- `admin/orders.html`
- `admin/promotions.html`
- `admin/users.html`

## Business-logic preservation
- Existing IDs, `data-*` attributes, form field names/IDs and API endpoint calls are preserved.
- Existing page JavaScript files are not rewritten.
- Existing legacy CSS classes remain on elements so current JS selectors and status updates continue to work.
- `admin-ui.js` adds shared classes progressively; it does not replace IDs, event listeners, or payloads.
- Sidebar links are navigation-only and do not alter the backend permission model.

## QA performed
- All six Admin HTML pages parse.
- All original IDs remain present with no duplicate IDs.
- All page JavaScript files and inline scripts pass Node syntax checks.
- Browser QA against a running backend/MySQL instance is still required before merge.
