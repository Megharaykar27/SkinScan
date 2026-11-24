/** Soft Clinic theme: pearl white, peach and mint, calm glass cards */
export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  theme: {
    extend: {
      colors: {
        pearl: { 50: "#FFFDFB", 100: "#FBF7F4", 200: "#F3ECE7", 300: "#E7DDD6" },
        ink: { DEFAULT: "#2A2230", soft: "#6E6474", faint: "#A39BA8" },
        peach: { 100: "#FFEDE5", 200: "#FFD9C9", 300: "#FBC4AE", 400: "#F7A587", 500: "#EE8466", 600: "#D96A4C" },
        mint: { 100: "#E2F6EE", 200: "#C2EBDB", 300: "#A0DEC7", 400: "#73CDAE", 500: "#45B08C", 600: "#2F9373" },
        lilac: { 100: "#EEE9FB", 300: "#D3C7F4", 500: "#9D88E0" },
        butter: { 100: "#FFF6DB", 400: "#F3CC6B" },
        rose: { 100: "#FDE4E8", 400: "#EF7D93", 500: "#E05A76" },
      },
      fontFamily: {
        display: ['"Fraunces Variable"', "Georgia", "serif"],
        sans: ['"Plus Jakarta Sans Variable"', "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 10px 40px -12px rgba(122, 86, 74, 0.18)",
        lift: "0 20px 60px -15px rgba(122, 86, 74, 0.28)",
      },
      keyframes: {
        drift: { "0%,100%": { transform: "translate(0,0) scale(1)" }, "50%": { transform: "translate(30px,-25px) scale(1.08)" } },
        scan: { "0%": { top: "0%" }, "50%": { top: "100%" }, "100%": { top: "0%" } },
        shimmer: { "0%": { backgroundPosition: "-400px 0" }, "100%": { backgroundPosition: "400px 0" } },
      },
      animation: {
        drift: "drift 14s ease-in-out infinite",
        scan: "scan 2.6s ease-in-out infinite",
        shimmer: "shimmer 1.6s linear infinite",
      },
    },
  },
  plugins: [],
};
