import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./hooks/**/*.{ts,tsx}",
    "./lib/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#FAFAFA",
        subtle: "#F3F4F6",
        surface: "#FFFFFF",
        ink: "#111111",
        secondary: "#737373",
        border: "#E8E8E8",
        accent: {
          DEFAULT: "#2563EB",
          hover: "#1D4ED8",
          dark: "#60A5FA",
        },
        obsidian: {
          DEFAULT: "#101114",
          surface: "#17191E",
          border: "#262932",
          muted: "#A1A1AA",
        },
      },
      fontFamily: {
        sans: ["var(--font-geist-sans)", "system-ui", "-apple-system", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "SFMono-Regular", "monospace"],
      },
      maxWidth: {
        editorial: "1400px",
      },
      transitionTimingFunction: {
        editorial: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
