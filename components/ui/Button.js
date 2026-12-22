// Reusable Button Component: primary, secondary, ghost, destructive, success
window.UI = window.UI || {};

window.UI.Button = function ({
  label = "",
  variant = "primary",
  size = "md",
  icon = "",
  loading = false,
  disabled = false,
  type = "button",
  className = "",
  attrs = ""
} = {}) {
  const variantMap = {
    primary: "ui-btn-primary",
    secondary: "ui-btn-secondary",
    ghost: "ui-btn-ghost",
    destructive: "ui-btn-destructive",
    success: "ui-btn-success-soft"
  };

  const sizeClass = size === "sm" ? "ui-btn-sm" : size === "icon" ? "ui-btn-sm ui-btn-icon" : "";
  const iconSize = size === "sm" || size === "icon" ? 15 : 17;
  const iconHtml = loading
    ? `<span class="ui-spinner" aria-hidden="true"></span>`
    : icon
      ? window.UI.icon(icon, { size: iconSize })
      : "";

  return `<button type="${type}" class="ui-btn ${variantMap[variant] || "ui-btn-primary"} ${sizeClass} ${className}" ${disabled || loading ? "disabled" : ""} ${attrs}>${iconHtml}${label ? `<span>${label}</span>` : ""}</button>`;
};
