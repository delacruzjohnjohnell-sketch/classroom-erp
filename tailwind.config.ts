import type { Config } from "tailwindcss";

// SAP-style light theme (see DESIGN.md). The token names come from the original dark console, so every
// existing class (bg-panel, text-teal, border-hairline …) keeps working and resolves to the light values here.
const MONO = ['ui-monospace', '"JetBrains Mono"', '"SF Mono"', 'Menlo', 'Consolas', '"Liberation Mono"', 'monospace'];

const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        ink: "#223548",
        paper: "#F5F6F7",
        panel: "#FFFFFF",
        teal: "#0057D2",
        tealsoft: "rgba(0,87,210,0.10)",
        gold: "#0057D2",
        red: "#D23B45",
        slate: "#0057D2",
        hairline: "#D9DEE3",
        onaccent: "#FFFFFF",
        sidebar: "#022879",
        sidebarHover: "#0A3A9A",
        sidebarActive: "rgba(255,255,255,0.12)",
        sidebarText: "#C9D6EE",
        sidebarTextMuted: "#475E75",
      },
      fontFamily: {
        // Headings used font-serif; they now render in the monospace stack.
        serif: MONO,
        mono: MONO,
      },
      boxShadow: {
        glow: "0 0 0 1px rgba(34,211,197,0.35), 0 0 24px rgba(34,211,197,0.10)",
      },
    },
  },
  plugins: [],
};
export default config;
