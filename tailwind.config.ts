import type { Config } from "tailwindcss";
import colors from "tailwindcss/colors";

export default {
  content: ["./app/**/*.{ts,tsx}", "./components/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#05070d",
        panel: "#0a0f1c",
        cyan: { ...colors.cyan, DEFAULT: "#00e5ff" },
        emerald: { ...colors.emerald, DEFAULT: "#00ff9d" },
        amber: { ...colors.amber, DEFAULT: "#ffb300" },
        crimson: { ...colors.rose, DEFAULT: "#ff3b5c" },
        magenta: { ...colors.fuchsia, DEFAULT: "#ff2bd6" },
      },
      fontFamily: {
        sans: ["Inter", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["ui-monospace", "SFMono-Regular", "Menlo", "Consolas", "monospace"],
      },
      boxShadow: {
        glow: "0 0 32px rgba(0, 229, 255, 0.12)",
        emerald: "0 0 28px rgba(0, 255, 157, 0.12)",
      },
      animation: {
        radar: "radar 5s linear infinite",
        dash: "dash 1.4s linear infinite",
        pulseSoft: "pulseSoft 2.2s ease-in-out infinite",
        scan: "scan 8s linear infinite",
      },
      keyframes: {
        radar: { to: { transform: "rotate(360deg)" } },
        dash: { to: { strokeDashoffset: "-24" } },
        pulseSoft: {
          "0%, 100%": { opacity: "0.45", transform: "scale(0.85)" },
          "50%": { opacity: "1", transform: "scale(1.15)" },
        },
        scan: {
          "0%": { transform: "translateY(-100%)" },
          "100%": { transform: "translateY(100vh)" },
        },
      },
    },
  },
  plugins: [],
} satisfies Config;
