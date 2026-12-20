/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{js,ts,jsx,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#eef7f6",
          100: "#d6ecea",
          200: "#b0d9d6",
          300: "#7fbfbb",
          400: "#549f9b",
          500: "#3a8481",
          600: "#2d6a68",
          700: "#275555",
          800: "#234546",
          900: "#203a3b",
        },
      },
      fontFamily: {
        sans: ["'DM Sans'", "system-ui", "sans-serif"],
        display: ["'Fraunces'", "Georgia", "serif"],
      },
    },
  },
  plugins: [],
};
