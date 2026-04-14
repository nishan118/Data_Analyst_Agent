/** @type {import('tailwindcss').Config} */
export default {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      fontFamily: {
        sans: ["Manrope", "system-ui", "sans-serif"]
      },
      colors: {
        ink: "#10243d",
        canvas: "#f4f7fb",
        accent: "#2d7ff9",
        mint: "#8ee3cf",
        coral: "#ff8f70"
      },
      boxShadow: {
        soft: "0 16px 40px rgba(15, 36, 61, 0.08)"
      }
    }
  },
  plugins: []
};
