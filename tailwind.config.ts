import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#12233F",
        cone: { DEFAULT: "#E0582A", dark: "#C94A1F" },
        paper: "#F7F6F2",
        line: "#E3E0D8",
        muted: "#667085",
        link: "#1D5FD1",
        status: {
          pending: { DEFAULT: "#6B7280", text: "#4B5563" },
          review: { DEFAULT: "#1D5FD1", text: "#1D5FD1" },
          approved: { DEFAULT: "#0E7C86", text: "#0E7C86" },
          progress: { DEFAULT: "#D98A06", text: "#9A5B00" },
          waiting: { DEFAULT: "#7C5CBF", text: "#5B3FA3" },
          resolved: { DEFAULT: "#1E7A46", text: "#1E7A46" },
          rejected: { DEFAULT: "#C0362C", text: "#C0362C" },
        },
      },
      fontFamily: {
        sans: ["var(--font-plex)", "var(--font-plex-arabic)", "system-ui", "sans-serif"],
        arabic: ["var(--font-plex-arabic)", "var(--font-plex)", "system-ui", "sans-serif"],
      },
      // Type scale from the design system: Display 52/700, H1 30/700, H2 22/600, H3 17/600, Body 15/400, Small 13/500
      fontSize: {
        display: ["3.25rem", { lineHeight: "1.1", fontWeight: "700" }],
        h1: ["1.875rem", { lineHeight: "1.2", fontWeight: "700" }],
        h2: ["1.375rem", { lineHeight: "1.3", fontWeight: "600" }],
        h3: ["1.0625rem", { lineHeight: "1.4", fontWeight: "600" }],
        body: ["0.9375rem", { lineHeight: "1.6", fontWeight: "400" }],
        small: ["0.8125rem", { lineHeight: "1.5", fontWeight: "500" }],
      },
      // Default radius scale already matches the design: lg = 8px, xl = 12px
    },
  },
  plugins: [],
};
export default config;
