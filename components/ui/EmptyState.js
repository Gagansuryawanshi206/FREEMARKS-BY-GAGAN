// Reusable EmptyState Component
window.UI = window.UI || {};

window.UI.EmptyState = function ({
  icon = "folder-open",
  title = "Nothing here yet",
  description = "",
  ctaLabel = "",
  ctaAttrs = ""
} = {}) {
  return `
    <div class="empty-state">
      <div class="empty-state-icon">
        ${window.UI.icon(icon, { size: 22 })}
      </div>
      <h3 class="text-base font-semibold">${title}</h3>
      ${description ? `<p class="text-sm text-muted mt-1" style="max-width:400px;">${description}</p>` : ""}
      ${ctaLabel ? `<div class="mt-4">${window.UI.Button({ label: ctaLabel, variant: "primary", size: "sm", attrs: ctaAttrs })}</div>` : ""}
    </div>
  `;
};
