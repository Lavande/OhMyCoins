/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        cream: {
          50: "#FEFDFB",
          100: "#FAFAF7",
          200: "#F5F1EA",
          300: "#EDE8DE",
          400: "#E5E0D8",
          500: "#D4CEC4",
        },
        terracotta: {
          50: "#FEF3EE",
          100: "#FBE2D5",
          200: "#F6C2AA",
          300: "#F09B75",
          400: "#E07A5F",
          500: "#D4603E",
          600: "#B84830",
          700: "#8C3726",
        },
        sage: {
          50: "#F0F7F3",
          100: "#D9EBE1",
          200: "#B3D7C3",
          300: "#81B29A",
          400: "#5E9A7D",
          500: "#467B62",
          600: "#36604D",
        },
        gold: {
          50: "#FBF7ED",
          100: "#F5EBD0",
          200: "#E8D49E",
          300: "#D4B56A",
          400: "#C4A04D",
          500: "#A88535",
        },
        charcoal: {
          50: "#F4F5F5",
          100: "#E0E3E4",
          200: "#BCC2C4",
          300: "#9CA3A6",
          400: "#707A7E",
          500: "#5C6366",
          600: "#3D4448",
          700: "#2A3033",
          800: "#1A1D1E",
        },
      },
      fontFamily: {
        display: ['"Fraunces"', "Georgia", "serif"],
        body: ['"Outfit"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 1px 3px rgba(26, 29, 30, 0.04), 0 1px 2px rgba(26, 29, 30, 0.06)",
        card: "0 4px 12px rgba(26, 29, 30, 0.05), 0 1px 3px rgba(26, 29, 30, 0.04)",
        elevated:
          "0 10px 30px rgba(26, 29, 30, 0.08), 0 2px 8px rgba(26, 29, 30, 0.04)",
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-out",
        "slide-up": "slideUp 0.5s ease-out",
        "slide-in-left": "slideInLeft 0.3s ease-out",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { opacity: "0", transform: "translateY(12px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        slideInLeft: {
          "0%": { opacity: "0", transform: "translateX(-12px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
      },
    },
  },
  plugins: [],
};
