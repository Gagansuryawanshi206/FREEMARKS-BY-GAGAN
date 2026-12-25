// Reusable Modal & Split Reader Dialog Component
window.UI = window.UI || {};

window.UI.Modal = {
  open({
    id,
    title = "",
    subtitle = "",
    badgeHtml = "",
    headerActions = "",
    bodyHtml = "",
    footerHtml = "",
    size = "md",
    flushBody = false,
    onClose = null
  }) {
    const existing = document.getElementById(id);
    if (existing) existing.remove();

    const backdrop = document.createElement("div");
    backdrop.id = id;
    backdrop.className = "ui-modal-backdrop";
    backdrop.setAttribute("role", "dialog");
    backdrop.setAttribute("aria-modal", "true");

    const sizeClass = size === "xl" ? "ui-modal-xl" : size === "lg" ? "ui-modal-lg" : "";
    const bodyClass = flushBody || size === "lg" || size === "xl" ? "ui-modal-body-flush" : "ui-modal-body";

    backdrop.innerHTML = `
      <div class="ui-modal-panel ${sizeClass}">
        <div class="ui-modal-header">
          <div class="min-w-0 flex-1">
            ${badgeHtml ? `<div class="mb-1 flex items-center gap-2 flex-wrap">${badgeHtml}</div>` : ""}
            <h3 class="text-lg font-bold truncate">${title}</h3>
            ${subtitle ? `<p class="text-xs text-muted mt-0.5">${subtitle}</p>` : ""}
          </div>
          <div class="flex items-center gap-2 shrink-0 flex-wrap justify-end">
            ${headerActions}
            <button type="button" data-modal-close class="ui-btn ui-btn-ghost ui-btn-sm ui-btn-icon" aria-label="Close modal">
              ${window.UI.icon("x", { size: 17 })}
            </button>
          </div>
        </div>
        <div class="${bodyClass}">${bodyHtml}</div>
        ${footerHtml ? `<div class="ui-modal-footer">${footerHtml}</div>` : ""}
      </div>
    `;

    function close() {
      backdrop.remove();
      document.removeEventListener("keydown", onEsc);
      if (typeof onClose === "function") onClose();
    }

    function onEsc(e) {
      if (e.key === "Escape") close();
    }

    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop || e.target.closest("[data-modal-close]")) close();
    });
    document.addEventListener("keydown", onEsc);
    document.body.appendChild(backdrop);

    return { element: backdrop, close };
  }
};
