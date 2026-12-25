// Central FreeMarks Theme & Tailwind Configuration
try {
  const saved = localStorage.getItem("freemarks_theme_v1") || "dark";
  const sysDark = window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches;
  const resolved = saved === "system" ? (sysDark ? "dark" : "light") : saved;
  document.documentElement.setAttribute("data-theme", resolved);
} catch (_) {}

window.LNCT_THEME = {
  brand: {
    name: "FreeMarks",
    subtitle: "Share • Learn • Excel",
    author: "by Gagan.S",
    tagline: "Share • Learn • Excel",
    classCode: "FM-CLASS"
  },
  colors: {
    primary: "#3B5BFF",
    primaryEnd: "#6366F1",
    sidebar: "#0A1332",
    success: "#059669",
    warning: "#D97706",
    danger: "#EF4444",
    info: "#2563EB"
  },
  subjects: {
    CY301: { chipBg: "#DBEAFE", chipText: "#1D4ED8", label: "Tech Comm" },
    CY302: { chipBg: "#EDE9FE", chipText: "#6D28D9", label: "Cyber Security" },
    CY303: { chipBg: "#DCFCE7", chipText: "#15803D", label: "Data Structures" },
    CY304: { chipBg: "#FEF3C7", chipText: "#B45309", label: "Digital Systems" },
    CY305: { chipBg: "#CCFBF1", chipText: "#0F766E", label: "OOP & Method" }
  }
};

if (typeof window.tailwind !== "undefined") {
  window.tailwind.config = {
    darkMode: ["class", '[data-theme="dark"]'],
    theme: {
      extend: {
        fontFamily: {
          sans: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
          display: ['"Plus Jakarta Sans"', "Inter", "system-ui", "sans-serif"],
          mono: ['"JetBrains Mono"', "ui-monospace", "monospace"]
        },
        colors: {
          navy: "#0A1332",
          primary: "#3B5BFF",
          success: "#059669",
          warning: "#D97706",
          danger: "#EF4444",
          info: "#2563EB"
        },
        borderRadius: {
          card: "16px",
          control: "12px"
        }
      }
    }
  };
}
