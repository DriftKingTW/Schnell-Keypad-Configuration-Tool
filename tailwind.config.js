// Colour roles, corners and motion live in src/assets/scss/index.scss as CSS
// variables (light on :root, dark on .dark). Components use these names, never
// raw palette colours, so both themes stay in step.
const role = (name) => `var(--sk-${name})`;

module.exports = {
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
    "node_modules/flowbite/**/*.{js,jsx,ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: role("canvas"),
        surface: {
          DEFAULT: role("surface"),
          subtle: role("surface-subtle"),
          muted: role("surface-muted"),
        },
        fill: role("fill"),
        "glass-active": role("glass-active"),
        line: {
          DEFAULT: role("line"),
          subtle: role("line-subtle"),
          strong: role("line-strong"),
        },
        ink: {
          DEFAULT: role("ink"),
          soft: role("ink-soft"),
          muted: role("ink-muted"),
          faint: role("ink-faint"),
        },
        accent: role("accent"),
        "on-accent": role("on-accent"),
        danger: role("danger"),
        "danger-soft": role("danger-soft"),
        warning: role("warning"),
        success: role("success"),
        info: role("info"),
      },
      borderRadius: {
        card: "var(--sk-radius-card)",
        panel: "var(--sk-radius-panel)",
        control: "var(--sk-radius-control)",
      },
      fontFamily: {
        sans: [
          "Inter",
          "-apple-system",
          "BlinkMacSystemFont",
          "PingFang TC",
          "Microsoft JhengHei",
          "Noto Sans TC",
          "sans-serif",
        ],
      },
    },
  },
  plugins: [require("flowbite/plugin")],
};
