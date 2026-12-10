import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-jakarta)", "var(--font-poppins)", "system-ui", "sans-serif"],
        display: ["var(--font-poppins)", "var(--font-jakarta)", "system-ui", "sans-serif"],
      },
      colors: {
        cream: {
          50: "#FFFDF9",
          100: "#FFF8EC",
          200: "#FFEFD6",
        },
        saffron: {
          50: "#FFF7ED",
          100: "#FFEDD5",
          200: "#FED7AA",
          300: "#FDBA74",
          400: "#FB923C",
          500: "#F97316",
          600: "#EA580C",
          700: "#C2410C",
        },
        turmeric: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          200: "#FDE68A",
          400: "#FBBF24",
          500: "#F59E0B",
          600: "#D97706",
        },
        chilli: {
          50: "#FFF1F2",
          100: "#FFE4E6",
          500: "#F43F5E",
          600: "#E11D48",
          700: "#BE123C",
        },
        coriander: {
          50: "#ECFDF5",
          100: "#D1FAE5",
          500: "#10B981",
          600: "#059669",
          700: "#047857",
        },
      },
      borderRadius: {
        "3xl": "24px",
        "4xl": "28px",
      },
      boxShadow: {
        soft: "0 8px 30px -6px rgba(120, 53, 15, 0.08), 0 2px 8px -2px rgba(120, 53, 15, 0.04)",
        glow: "0 12px 32px -8px rgba(249, 115, 22, 0.35)",
      },
    },
  },
  plugins: [],
};

export default config;
