// Reusable Circular ProgressRing Component (zero external CSS dependency)
window.UI = window.UI || {};

window.UI.ProgressRing = function ({
  percent = 0,
  size = 84,
  strokeWidth = 7,
  color = "var(--color-primary)",
  label = "",
  subLabel = ""
} = {}) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const r = (size - strokeWidth) / 2;
  const c = 2 * Math.PI * r;
  const offset = c - (clamped / 100) * c;

  return `
    <div style="position:relative;display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:${size}px;height:${size}px;">
      <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" style="transform:rotate(-90deg);">
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(148, 163, 184, 0.24)" stroke-width="${strokeWidth}"></circle>
        <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="${color}" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-dasharray="${c.toFixed(2)}" stroke-dashoffset="${offset.toFixed(2)}" style="transition:stroke-dashoffset 450ms var(--ease-out);"></circle>
      </svg>
      <div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.1;">
        <span style="font-size:${size >= 80 ? 17 : 13}px;font-weight:700;color:var(--text-primary);">${label || `${Math.round(clamped)}%`}</span>
        ${subLabel ? `<span style="font-size:10px;color:var(--text-muted);margin-top:2px;">${subLabel}</span>` : ""}
      </div>
    </div>
  `;
};
