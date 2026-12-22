// Reusable Input Component: top label, focus ring, inline error, helper text
window.UI = window.UI || {};

window.UI.Input = function ({
  id = "",
  name = "",
  label = "",
  type = "text",
  value = "",
  placeholder = "",
  helperText = "",
  errorText = "",
  required = false,
  className = "",
  attrs = ""
} = {}) {
  const safeVal = String(value).replace(/"/g, "&quot;");
  const inputCls = `ui-input ${errorText ? "ui-input-error" : ""} ${className}`;
  const tag =
    type === "textarea"
      ? `<textarea id="${id}" name="${name || id}" class="ui-textarea ${errorText ? "ui-input-error" : ""} ${className}" placeholder="${placeholder}" ${required ? "required" : ""} ${attrs}>${value}</textarea>`
      : `<input id="${id}" name="${name || id}" type="${type}" value="${safeVal}" class="${inputCls}" placeholder="${placeholder}" ${required ? "required" : ""} ${attrs} />`;

  return `
    <div class="ui-field">
      ${label ? `<label for="${id}" class="ui-label">${label}${required ? ' <span style="color:var(--color-danger)">*</span>' : ""}</label>` : ""}
      ${tag}
      ${errorText ? `<span class="ui-error-text" role="alert">${errorText}</span>` : helperText ? `<span class="ui-helper-text">${helperText}</span>` : ""}
    </div>
  `;
};
