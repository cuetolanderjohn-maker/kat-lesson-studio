/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#FFFDF4",
        surface: "#FFFFFF",
        butter: {
          50: "#FFFDF4",
          100: "#FEF6D8",
          200: "#FDECB2",
          300: "#FAD978",
          400: "#F4C44E",
          500: "#E8AE2B",
          600: "#D99B16",
        },
        blush: {
          50: "#FFF6F7",
          100: "#FDE4E6",
          200: "#F9CCD0",
          600: "#A8525A",
        },
        espresso: {
          900: "#2E2318",
          800: "#423425",
          700: "#594836",
          600: "#6B5844",
          400: "#9C8872",
        },
        sage: {
          50: "#FEF6D8",
          100: "#FDECB2",
          200: "#F0E2B6",
          300: "#FAD978",
          500: "#D99B16",
          600: "#2E2318",
          700: "#2E2318",
        },
        pastel: {
          peach: {
            bg: "#FDE4E6",
            text: "#8C3B44",
            border: "#F9CCD0",
          },
          mint: {
            bg: "#EEF7EE",
            text: "#2F5E3B",
            border: "#CFE5D1",
          },
          lavender: {
            bg: "#F6F0FA",
            text: "#5A4573",
            border: "#E3D6EE",
          },
          butter: {
            bg: "#FEF6D8",
            text: "#6B4E12",
            border: "#F0E2B6",
          },
        },
        borderMuted: "#F0E2B6",
      },
      fontFamily: {
        sans: ["Geist", "Outfit", "-apple-system", "BlinkMacSystemFont", "Segoe UI", "sans-serif"],
        display: ["Outfit", "Geist", "-apple-system", "BlinkMacSystemFont", "sans-serif"],
        serif: ["Georgia", "Cambria", "serif"],
      },
      boxShadow: {
        butter: "0 14px 36px -14px rgba(139, 98, 18, 0.16)",
        honey: "0 10px 26px -8px rgba(217, 155, 22, 0.32)",
      },
    },
  },
  plugins: [],
};
