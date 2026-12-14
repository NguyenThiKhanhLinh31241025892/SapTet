/* SẮP TẾT ADMIN — progressive shared-component class adapter.
   Legacy class hooks remain intact for page scripts; this adapter adds shared st-* contracts. */
(function () {
  "use strict";
  const root = document.body;
  if (!root || !root.classList.contains("st-admin")) return;

  function decorate(scope) {
    const nodes = [];
    if (scope.nodeType === 1) nodes.push(scope);
    if (scope.querySelectorAll) nodes.push(...scope.querySelectorAll("button,input,select,textarea,label,.form-group,.modal-backdrop,.modal,.toolbar,.card,.kpi-card,.info-box,.custom-box-card,.totals-box,.status-panel"));
    nodes.forEach(node => {
      if (node.matches("button")) {
        node.classList.add("st-btn");
        if (!node.classList.contains("st-btn--sm") && !node.classList.contains("st-btn--md") && !node.classList.contains("st-btn--lg")) {
          node.classList.add(node.classList.contains("btn-sm") ? "st-btn--sm" : "st-btn--md");
        }
        if (node.classList.contains("btn-danger")) node.classList.add("st-btn--danger");
        else if (node.classList.contains("btn-secondary") || node.classList.contains("tab-btn")) node.classList.add("st-btn--secondary");
        else if (node.classList.contains("btn-primary") || node.classList.contains("btn")) node.classList.add("st-btn--primary");
      } else if (node.matches("input:not([type=hidden]),select,textarea")) {
        node.classList.add("st-input");
      } else if (node.matches("label")) {
        node.classList.add("st-label");
      } else if (node.matches(".form-group")) {
        node.classList.add("st-field");
      } else if (node.matches(".modal-backdrop")) {
        node.classList.add("st-modal");
      } else if (node.matches(".modal")) {
        node.classList.add("st-modal__dialog", "st-glass-panel", "st-glass-panel--cream");
      } else if (node.matches(".toolbar,.card,.info-box,.custom-box-card,.totals-box,.status-panel")) {
        node.classList.add("st-glass-panel", "st-glass-panel--cream");
      } else if (node.matches(".kpi-card")) {
        node.classList.add("st-glass-card", "st-glass-card--cream");
      }
    });
  }

  decorate(root);
  function syncModalState() {
    const open = root.querySelector(".modal-backdrop.open");
    root.classList.toggle("st-modal-open", Boolean(open));
    root.querySelectorAll(".modal-backdrop").forEach(modal => {
      modal.classList.toggle("is-open", modal.classList.contains("open"));
    });
  }

  const observer = new MutationObserver(records => {
    records.forEach(record => {
      if (record.type === "childList") {
        record.addedNodes.forEach(node => { if (node.nodeType === 1) decorate(node); });
      }
    });
    syncModalState();
  });
  observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ["class"] });
  syncModalState();
})();