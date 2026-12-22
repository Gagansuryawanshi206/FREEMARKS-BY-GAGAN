// Reusable Toast Notification Component
window.UI = window.UI || {};

window.UI.Toast = (function () {
  let container = null;

  function ensureContainer() {
    if (container && document.body.contains(container)) return container;
    container = document.createElement("div");
    container.id = "ui-toast-root";
    container.className = "toast-root";
    document.body.appendChild(container);
    return container;
  }

  function show(message, tone = "info", duration = 3000) {
    const root = ensureContainer();
    const toneStyles = {
      success: { icon: "check-circle-2", border: "rgba(5, 150, 105, 0.3)", color: "var(--color-success-text)" },
      error:   { icon: "alert-circle",   border: "rgba(220, 38, 38, 0.3)", color: "var(--color-danger-text)" },
      info:    { icon: "info",           border: "var(--color-primary-border)", color: "var(--color-primary)" }
    }[tone] || { icon: "info", border: "var(--border-color)", color: "var(--color-primary)" };

    const toast = document.createElement("div");
    toast.setAttribute("role", "status");
    toast.className = "toast-item";
    toast.style.borderColor = toneStyles.border;

    toast.innerHTML = `
      <span style="color:${toneStyles.color};display:inline-flex;">${window.UI.icon(toneStyles.icon, { size: 17 })}</span>
      <span class="flex-1 min-w-0">${message}</span>
    `;

    root.appendChild(toast);
    setTimeout(() => {
      toast.style.opacity = "0";
      toast.style.transform = "translateY(-6px)";
      toast.style.transition = "opacity 180ms ease, transform 180ms ease";
      setTimeout(() => toast.remove(), 200);
    }, duration);
  }

  return {
    show,
    success: (msg) => show(msg, "success"),
    error: (msg) => show(msg, "error"),
    info: (msg) => show(msg, "info")
  };
})();
