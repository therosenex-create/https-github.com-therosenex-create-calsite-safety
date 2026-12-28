import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: {
          DEFAULT: "#0B1F3A",
          800: "#16345C",
          700: "#1E4578",
          950: "#071526",
        },
        charcoal: {
          DEFAULT: "#1C2430",
          700: "#2A3444",
        },
        sand: "#F4F1EA",
        canvas: "#F3F0E8",
        ink: "#142033",
        muted: "#5C6B7A",
        line: "#D9D2C5",
        pine: "#0F6E56",
        teal: {
          DEFAULT: "#0F6E56",
          50: "#E7F5EF",
        },
        champagne: {
          DEFAULT: "#C4A46A",
          deep: "#8A7040",
          50: "#F7F1E4",
        },
        clay: "#9F1239",
        amber: "#8A5A00",
        orange: {
          DEFAULT: "#C2410C",
          deep: "#9A3412",
        },
      },
      fontFamily: {
        sans: ["Avenir Next", "Segoe UI", "Helvetica Neue", "sans-serif"],
        serif: ["Iowan Old Style", "Palatino Linotype", "Palatino", "Georgia", "serif"],
      },
      boxShadow: {
        card: "0 1px 2px rgba(11, 31, 58, 0.05), 0 12px 32px rgba(11, 31, 58, 0.06)",
        lift: "0 18px 40px rgba(7, 21, 38, 0.16)",
      },
      letterSpacing: {
        brand: "0.16em",
      },
    },
  },
  plugins: [],
};

export default config;
