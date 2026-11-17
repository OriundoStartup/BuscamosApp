import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontSize: {
        // Accesibilidad: texto base mínimo 18px según requisitos WCAG
        base: ["1.125rem", { lineHeight: "1.75rem" }], // 18px
        sm: ["1rem", { lineHeight: "1.5rem" }], // 16px
        xs: ["0.875rem", { lineHeight: "1.25rem" }], // 14px
      },
      colors: {
        chile: {
          red: "#D52B1E",
          blue: "#0039A6",
          dark: "#0F172A",
        },
        emergency: {
          alert: "#DC2626",
          warning: "#F59E0B",
          success: "#16A34A",
        },
      },
      minHeight: {
        touch: "48px", // Áreas táctiles mínimas de 48px
      },
      minWidth: {
        touch: "48px",
      },
    },
  },
  plugins: [],
};
export default config;

