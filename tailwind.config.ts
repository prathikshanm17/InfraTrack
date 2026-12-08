import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          navy: "#123456",
          blue: "#1672b8",
          "blue-dark": "#0d4f83",
          tint: "#dceaf7",
          surface: "#f3f6fa",
          "auth-surface": "#eaf1f8",
          ink: "#263445",
        },
      },
      boxShadow: {
        card: "0 3px 12px rgba(18, 52, 86, 0.08)",
        "card-hover": "0 8px 24px rgba(18, 52, 86, 0.12)",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
