import { computed, ref, watch, type Ref } from "vue";

// The colours the keypad ships in. They describe the user's own device, not a
// config, so they stay in this browser and out of the exported file.
export const KEYCAPS = ["mixed", "black", "white"] as const;
export const KNOBS = ["gold", "black", "silver"] as const;
export type Keycaps = (typeof KEYCAPS)[number];
export type Knob = (typeof KNOBS)[number];

// Class names (assets/scss/index.scss), written out in full: Tailwind drops the
// rules of a class it does not find in the source.
export const KNOB_CLASS: Record<Knob, string> = {
  gold: "knob-gold",
  black: "knob-black",
  silver: "knob-silver",
};
export const SWATCH_CLASS: Record<Keycaps, string> = {
  mixed: "cap-swatch-mixed",
  black: "cap-swatch-black",
  white: "cap-swatch-white",
};

const stored = <T extends string>(key: string, options: readonly T[]) => {
  const saved = localStorage.getItem(key) as T | null;
  const choice = ref(
    saved && options.includes(saved) ? saved : options[0]
  ) as Ref<T>;
  watch(choice, (value) => localStorage.setItem(key, value));
  return choice;
};

const keycaps = stored<Keycaps>("keycapColor", KEYCAPS);
const knob = stored<Knob>("knobColor", KNOBS);

// "mixed": the block of square keys in the middle is white, those around it
// are black.
const capClass = (row: number, col: number) => {
  const white =
    keycaps.value === "mixed"
      ? row < 4 && col > 0 && col < 6
      : keycaps.value === "white";
  return white ? "cap-white" : "cap-black";
};

// Draw the parts that cannot be configured too, unless turned off.
const drawn = stored("keypadParts", ["whole", "keys"]);
const wholeKeypad = computed({
  get: () => drawn.value === "whole",
  set: (whole) => (drawn.value = whole ? "whole" : "keys"),
});

/** How the keypad is drawn: its colours, and with its fixed parts or not. */
export const useKeypadColors = () => ({ keycaps, knob, capClass, wholeKeypad });
