// Reusable Card Component
window.UI = window.UI || {};

window.UI.Card = function ({
  content = "",
  className = "",
  interactive = false,
  urgency = "",
  attrs = ""
} = {}) {
  const urgencyClass = urgency ? `assignment-card-bar urgency-${urgency}` : "";
  const interactiveClass = interactive ? "ui-card-interactive" : "";
  return `<div class="ui-card ${interactiveClass} ${urgencyClass} ${className}" ${attrs}>${content}</div>`;
};
