import { ref, watch } from "vue";

export const APPEARANCES = ["system", "light", "dark"] as const;
export type Appearance = (typeof APPEARANCES)[number];

// index.html reads the same key to set the theme before the first paint.
const STORAGE_KEY = "appearance";

const saved = localStorage.getItem(STORAGE_KEY) as Appearance | null;
const appearance = ref<Appearance>(
  saved && APPEARANCES.includes(saved) ? saved : "system"
);

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");

const apply = () => {
  const dark =
    appearance.value === "dark" ||
    (appearance.value === "system" && systemDark.matches);
  document.documentElement.classList.toggle("dark", dark);
};

apply();
systemDark.addEventListener("change", apply);
watch(appearance, (value) => {
  localStorage.setItem(STORAGE_KEY, value);
  apply();
});

/** The theme setting: follow the system, or always light or dark. */
export const useAppearance = () => ({ appearance });
