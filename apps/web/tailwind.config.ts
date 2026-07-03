import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      fontSize: {
        base: ["15px", { lineHeight: "1.55" }],
      },
      colors: {
        // The Signal Ledger — semantic design tokens only; components must
        // never reference raw Tailwind palette classes.
        canvas: "rgb(var(--color-canvas) / <alpha-value>)",
        surface: {
          DEFAULT: "rgb(var(--color-surface) / <alpha-value>)",
          warm: "rgb(var(--color-surface-warm) / <alpha-value>)",
        },
        line: "rgb(var(--color-line) / <alpha-value>)",
        graphline: "rgb(var(--color-graphline) / <alpha-value>)",
        ink: {
          DEFAULT: "rgb(var(--color-ink) / <alpha-value>)",
          muted: "rgb(var(--color-ink-muted) / <alpha-value>)",
        },
        blue: {
          DEFAULT: "rgb(var(--color-blue) / <alpha-value>)",
          soft: "rgb(var(--color-blue-soft) / <alpha-value>)",
        },
        cyan: {
          DEFAULT: "rgb(var(--color-cyan) / <alpha-value>)",
          soft: "rgb(var(--color-cyan-soft) / <alpha-value>)",
        },
        green: {
          DEFAULT: "rgb(var(--color-green) / <alpha-value>)",
          soft: "rgb(var(--color-green-soft) / <alpha-value>)",
        },
        amber: {
          DEFAULT: "rgb(var(--color-amber) / <alpha-value>)",
          soft: "rgb(var(--color-amber-soft) / <alpha-value>)",
        },
        red: {
          DEFAULT: "rgb(var(--color-red) / <alpha-value>)",
          soft: "rgb(var(--color-red-soft) / <alpha-value>)",
        },
        violet: {
          DEFAULT: "rgb(var(--color-violet) / <alpha-value>)",
          soft: "rgb(var(--color-violet-soft) / <alpha-value>)",
        },
        // Terminal / command-output surface — the one place this theme goes dark.
        command: {
          bg: "rgb(var(--command-background) / <alpha-value>)",
          text: "rgb(var(--command-text) / <alpha-value>)",
        },
      },
      boxShadow: {
        xs: "0 1px 2px 0 rgb(23 32 51 / 0.05)",
        card: "0 1px 2px 0 rgb(23 32 51 / 0.05), 0 1px 0 0 rgb(23 32 51 / 0.04)",
        elevated: "0 6px 20px -6px rgb(23 32 51 / 0.14), 0 1px 0 0 rgb(23 32 51 / 0.04)",
        stamp: "0 1px 0 0 rgb(23 32 51 / 0.06)",
      },
      transitionDuration: {
        DEFAULT: "150ms",
      },
      animation: {
        "fade-in": "fadeIn 200ms ease-out",
        "pulse-dot": "pulseDot 2s cubic-bezier(0.4, 0, 0.6, 1) infinite",
        "trace-draw": "traceDraw 1.4s ease-out forwards",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0", transform: "translateY(4px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        pulseDot: {
          "0%, 100%": { opacity: "1" },
          "50%": { opacity: "0.4" },
        },
        traceDraw: {
          "0%": { strokeDashoffset: "600" },
          "100%": { strokeDashoffset: "0" },
        },
      },
    },
  },
  plugins: [],
};

export default config;
