// The colour roles, corners, shadows, type and motion come from ui-styles; what
// this app changes of them is at the top of src/assets/scss/index.scss.
// Components use these names, never raw palette colours, so both themes stay
// in step.
module.exports = {
  presets: [require("@driftkingtw/ui-styles/tailwind3")],
  darkMode: "class",
  content: [
    "./index.html",
    "./src/**/*.{vue,js,ts,jsx,tsx}",
    "node_modules/flowbite/**/*.{js,jsx,ts,tsx}",
  ],
  plugins: [require("flowbite/plugin")],
};
