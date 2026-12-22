// Reusable Status & Subject Badge Component (soft tint + matching text + dot)
window.UI = window.UI || {};

window.UI.Badge = function ({
  label = "",
  tone = "neutral",
  dot = false,
  style = "",
  className = ""
} = {}) {
  const toneMap = {
    primary: "ui-badge-primary",
    success: "ui-badge-success",
    warning: "ui-badge-warning",
    danger: "ui-badge-danger",
    info: "ui-badge-info",
    neutral: "ui-badge-neutral"
  };

  return `
    <span class="ui-badge ${toneMap[tone] || "ui-badge-neutral"} ${className}" ${style ? `style="${style}"` : ""}>
      ${dot ? '<span class="ui-badge-dot" aria-hidden="true"></span>' : ""}
      <span>${label}</span>
    </span>
  `;
};
