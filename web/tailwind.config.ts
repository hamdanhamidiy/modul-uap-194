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
        haze: "var(--haze)",
        mist: "var(--mist)",
        paper: "var(--paper)",
        ink: { DEFAULT: "var(--ink)", raised: "var(--ink-raised)", deep: "var(--ink-deep)" },
        slate: "var(--slate)",
        fog: "var(--fog)",
        line: "var(--line)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "-apple-system", "sans-serif"],
        pixel: ["var(--font-pixel)", "ui-monospace", "monospace"],
      },
      transitionTimingFunction: {
        glide: "cubic-bezier(0.2, 0.76, 0.2, 1)",
      },
    },
  },
  plugins: [],
};

export default config;
