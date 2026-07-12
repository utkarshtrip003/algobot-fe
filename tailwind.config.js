/** @type {import('tailwindcss').Config} */
// Colors are references to the CSS custom properties in src/index.css — that file is the
// single source of truth for the palette. Hardcoding hex here means every token exists twice
// and the two drift apart on the next redesign.
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        background:      "var(--bg-base)",
        surface:         "var(--bg-surface)",
        "surface-2":     "var(--bg-surface-2)",
        elevated:        "var(--bg-elevated)",
        inset:           "var(--bg-inset)",
        border:          "var(--border)",
        "border-strong": "var(--border-strong)",
        "border-faint":  "var(--border-faint)",
        accent:          "var(--accent)",
        "accent-hover":  "var(--accent-hover)",
        "accent-active": "var(--accent-active)",
        "accent-soft":   "var(--accent-soft)",
        bull:            "var(--bull)",
        "bull-soft":     "var(--bull-soft)",
        "bull-border":   "var(--bull-border)",
        bear:            "var(--bear)",
        "bear-soft":     "var(--bear-soft)",
        "bear-border":   "var(--bear-border)",
        warning:         "var(--warning)",
        "warning-soft":  "var(--warning-soft)",
        online:          "var(--online)",
        offline:         "var(--offline)",
        idle:            "var(--idle)",
        "text-primary":   "var(--text-primary)",
        "text-secondary": "var(--text-secondary)",
        "text-muted":     "var(--text-muted)",
        "text-disabled":  "var(--text-disabled)",
        "text-on-accent": "var(--text-on-accent)",
      },
      fontFamily: {
        sans: ["var(--font-inter)", "Inter", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "system-ui", "sans-serif"],
        mono: ["var(--font-jbmono)", "JetBrains Mono", "SF Mono", "ui-monospace", "Roboto Mono", "Menlo", "monospace"],
      },
      borderRadius: {
        xs:   "4px",
        sm:   "6px",
        md:   "8px",
        lg:   "10px",
        pill: "999px",
      },
      keyframes: {
        "pulse-dot": { "0%,100%": { opacity: "1" }, "50%": { opacity: "0.35" } },
      },
      animation: {
        "ping-slow": "pulse-dot 1.8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};
