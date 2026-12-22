<script setup lang="ts">
// The parts of the keypad that cannot be configured, drawn around the keys:
// the case, the screen, the system keys, the light and what is on the edges.
// Each one tells what it does when it is hovered, tapped or focused.
import { placeStyle, type Place } from "@/utils/keypadPlace";

defineProps<{ layoutTitle?: string }>();

interface Part extends Place {
  name: string;
  /** Classes of its look, below. */
  look: string;
}

const PARTS: Part[] = [
  { name: "usb", look: "part-edge", x: 0.7, y: -1.25, w: 0.5, h: 0.1 },
  { name: "boot", look: "part-edge", x: 0.05, y: -1.25, w: 0.25, h: 0.1 },
  { name: "reset", look: "part-edge", x: 1.6, y: -1.25, w: 0.25, h: 0.1 },
  { name: "battery", look: "part-edge", x: -0.48, y: -0.5, w: 0.1, h: 0.3 },
  { name: "system1", look: "part-button", x: 4.845, y: -1, w: 0.35, h: 0.35 },
  { name: "system2", look: "part-button", x: 4.845, y: -0.59, w: 0.35, h: 0.35 },
  { name: "screen", look: "part-screen", x: 5.36, y: -0.975, w: 2.27, h: 0.71 },
  { name: "light", look: "part-light", x: 7.31, y: 4.29, w: 0.12, h: 0.12 },
  { name: "system3", look: "part-button", x: 5.685, y: 5.31, w: 0.35, h: 0.35 },
  { name: "toggle", look: "part-edge part-toggle", x: 6.355, y: 5.81, w: 0.84, h: 0.14 },
];
</script>

<template>
  <div
    class="part case"
    :style="placeStyle({ x: -0.39, y: -1.16, w: 8.26, h: 6.98 })"
  ></div>
  <div
    class="part case-panel"
    :style="placeStyle({ x: -0.39, y: -1.16, w: 8.26, h: 1.08 })"
  ></div>
  <div
    class="part brand brand-font"
    :style="placeStyle({ x: 0, y: -0.92, w: 2.4, h: 0.6 })"
    aria-hidden="true"
  >
    Schnell 32
  </div>

  <div
    v-for="{ name, look, ...place } in PARTS"
    :key="name"
    class="part part-info"
    :class="look"
    :style="placeStyle(place)"
    tabindex="0"
    role="img"
    :aria-label="`${$t(`parts.${name}.name`)}: ${$t(`parts.${name}.use`)}`"
    :data-part="name"
  >
    <span v-if="name === 'screen' && layoutTitle" class="truncate">
      @{{ layoutTitle }}
    </span>
    <div
      class="part-tip"
      :class="place.x < 3 ? 'left-0' : 'right-0'"
      aria-hidden="true"
    >
      <strong class="block font-semibold">
        {{ $t(`parts.${name}.name`) }}
      </strong>
      {{ $t(`parts.${name}.use`) }}
    </div>
  </div>
</template>

<style scoped lang="scss">
// The case is black in both themes, like the real one.
.part {
  position: absolute;
  top: calc((var(--y) + var(--top)) * var(--pitch));
  left: calc((var(--x) + var(--left)) * var(--pitch));
  width: calc(var(--w) * var(--pitch));
  height: calc(var(--h) * var(--pitch));
}

.case {
  border: 1px solid #48484a;
  border-radius: calc(var(--pitch) * 0.2);
  background-color: #1c1c1e;
}

.case-panel {
  border: 1px solid #48484a;
  border-radius: calc(var(--pitch) * 0.2);
  background-color: #262628;
}

.brand {
  display: flex;
  align-items: center;
  color: #f5f5f7;
  font-size: calc(var(--pitch) * 0.42);
  line-height: 1;
  white-space: nowrap;
}

.part-info {
  // Down again only once its tip has faded out (150ms), not under the keys.
  z-index: 0;
  transition: z-index 0s 150ms;
  cursor: help;

  // A finger or a pointer needs more than a dot to aim at.
  &::after {
    content: "";
    position: absolute;
    inset: calc(var(--pitch) * -0.08);
  }
  &:hover,
  &:focus {
    z-index: 2;
    transition-delay: 0s;

    .part-tip {
      opacity: 1;
    }
  }
}

// Whole pixels, or a circle this small comes out oval. The right edge stays.
.part-button,
.part-light {
  --size: round(calc(var(--w) * var(--pitch)), 1px);
  width: var(--size);
  height: var(--size);
  margin-left: calc(var(--w) * var(--pitch) - var(--size));
}

.part-button {
  border: 1px solid #636366;
  border-radius: 9999px;
  background-color: #111113;
}

.part-screen {
  display: flex;
  align-items: center;
  border: 1px solid #48484a;
  border-radius: calc(var(--pitch) * 0.06);
  background-color: #050506;
  padding-inline: calc(var(--pitch) * 0.15);
  color: #e5f1ff;
  font-size: calc(var(--pitch) * 0.24);
}

.part-light {
  border-radius: 9999px;
  background-color: #34d399;
}

.part-edge {
  border-radius: calc(var(--pitch) * 0.03);
  background-color: #8e8e93;
}

// The rim of a disc that sticks out a little under the knob: the arc through
// the box's upper corners and the middle of its lower edge.
.part-toggle {
  --radius: calc(var(--pitch) * 0.7);
  border-radius: 0;
  background: radial-gradient(
    circle at 50% calc(100% - var(--radius)),
    #8e8e93 calc(var(--radius) - 0.5px),
    transparent var(--radius)
  );
}

.part-tip {
  @apply pointer-events-none absolute w-max max-w-[11rem] whitespace-pre-line rounded-lg bg-ink px-2.5 py-1.5 text-left text-xs font-medium text-canvas opacity-0 shadow-lg transition-opacity duration-150 sm:max-w-xs;
  bottom: calc(100% + 0.5rem);
}
</style>
