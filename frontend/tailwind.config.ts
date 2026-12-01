import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        forest: "#244b37",
        leaf: "#5b8c5a",
        sand: "#f5f2e9",
        bark: "#6f5845",
        agar: {
          ink: "#07100c",
          forest: "#0d1b14",
          glass: "#102118",
          line: "rgba(224, 242, 232, 0.12)",
          muted: "#9bac9f",
          paper: "#f3f5ef",
          emerald: "#10b981",
          amber: "#f5b942"
        }
      }
    }
  },
  plugins: []
};

export default config;
