<script setup lang="ts">
// The keypad, each key coloured by how much it was used.
import { computed } from "vue";
import { KEYBOARD_LAYOUT, placeStyle } from "@/utils/keypadPlace";
import {
  ownLabel,
  rank,
  shortcutCaps,
  shortcutKey,
  type UsageRow,
} from "@/utils/keyUsage";

const props = defineProps<{ rows: UsageRow[] }>();

const COLS = 7;
const LEVELS = 5;
// Written out in full for Tailwind, see useKeypadColors.
const HEAT = ["", "heat-1", "heat-2", "heat-3", "heat-4", "heat-5"];

const byPosition = computed(
  () =>
    new Map(
      rank(
        props.rows.filter((row) => row.position !== null),
        (row) => String(row.position)
      ).map((key) => [key.top.position, key])
    )
);
const most = computed(() =>
  Math.max(0, ...[...byPosition.value.values()].map((key) => key.count))
);

// A few keys are used far more than the rest: with even steps all others would
// look the same, so the steps grow towards the top. The legend has the numbers.
const upTo = (level: number) =>
  Math.floor(most.value * (level / LEVELS) ** 2 + 1e-9);
const levels = computed(() =>
  Array.from({ length: LEVELS }, (_, i) => ({
    level: i + 1,
    from: upTo(i) + 1,
    to: upTo(i + 1),
  })).filter(({ from, to }) => from <= to)
);
const levelOf = (count: number) =>
  count ? levels.value.find(({ to }) => count <= to)?.level ?? 0 : 0;

const nameOf = (row: UsageRow) =>
  ownLabel(row) ||
  (row.kind === "macro" ? `M${row.code}` : shortcutCaps(row).pop()!);

const keys = computed(() =>
  KEYBOARD_LAYOUT.map((place) => {
    const used = byPosition.value.get(place.row * COLS + place.col);
    return {
      ...place,
      style: placeStyle(place),
      count: used?.count ?? 0,
      name: used ? nameOf({ ...used.top, mods: 0 }) : "",
      heat: HEAT[levelOf(used?.count ?? 0)],
      shortcuts: used
        ? rank(
            props.rows.filter((row) => row.position === used.top.position),
            shortcutKey
          ).slice(0, 4)
        : [],
    };
  })
);

const shortcutText = (row: UsageRow) =>
  row.kind === "macro" ? nameOf(row) : shortcutCaps(row).join(" + ");
</script>

<template>
  <div>
    <div class="keypad-tray flex justify-center" data-testid="usage-keypad">
      <div class="keypad-board">
        <div
          v-for="key in keys"
          :key="`${key.row}-${key.col}`"
          class="key-place usage-key group"
          :class="[key.heat, { 'rounded-full': key.col === 6 && key.row === 4 }]"
          :style="key.style"
          tabindex="0"
          role="img"
          :aria-label="
            key.count
              ? `${key.name}: ${$t('usage.times', {
                  n: key.count.toLocaleString(),
                })}`
              : $t('usage.unused')
          "
        >
          <span class="truncate">{{ key.name }}</span>
          <div
            class="usage-tip"
            :class="
              key.x < 2 ? 'left-0' : key.x > 4.6 ? 'right-0' : 'usage-tip-mid'
            "
            aria-hidden="true"
          >
            <strong class="block font-semibold">
              {{
                key.count
                  ? $t("usage.times", { n: key.count.toLocaleString() })
                  : $t("usage.unused")
              }}
            </strong>
            <span
              v-for="shortcut in key.shortcuts"
              :key="shortcut.key"
              class="flex justify-between gap-4"
            >
              <span>{{ shortcutText(shortcut.top) }}</span>
              <span class="tabular-nums">
                {{ shortcut.count.toLocaleString() }}
              </span>
            </span>
          </div>
        </div>
      </div>
    </div>
    <ul
      v-if="most"
      class="mt-3 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs tabular-nums text-ink-muted"
    >
      <li
        v-for="{ level, from, to } in levels"
        :key="level"
        class="flex items-center gap-1.5"
      >
        <span class="h-3 w-3 rounded-sm" :class="HEAT[level]"></span>
        {{
          from === to
            ? to.toLocaleString()
            : `${from.toLocaleString()}–${to.toLocaleString()}`
        }}
      </li>
    </ul>
  </div>
</template>

<style scoped lang="scss">
.usage-key {
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: calc(var(--u) * 0.17);
  background-color: var(--sk-key);
  padding: 0 0.25rem;
  color: var(--sk-ink);
  font-size: clamp(0.5625rem, calc(var(--u) * 0.2), 0.8125rem);
  font-weight: 500;

  &.rounded-full {
    border-radius: 9999px;
  }
  &:focus {
    z-index: 1;
    transition-delay: 0s;
  }
}

.heat-1,
.heat-2,
.heat-3 {
  color: var(--sk-on-heat-low);
}
.heat-4,
.heat-5 {
  color: var(--sk-on-heat-high);
}
.heat-1 {
  background-color: var(--sk-heat-1);
}
.heat-2 {
  background-color: var(--sk-heat-2);
}
.heat-3 {
  background-color: var(--sk-heat-3);
}
.heat-4 {
  background-color: var(--sk-heat-4);
}
.heat-5 {
  background-color: var(--sk-heat-5);
}

.usage-tip {
  position: absolute;
  bottom: calc(100% + 0.375rem);
  min-width: 8rem;
  border-radius: 0.5rem;
  background-color: var(--sk-ink);
  padding: 0.375rem 0.625rem;
  color: var(--sk-canvas);
  font-size: 0.75rem;
  font-weight: 400;
  line-height: 1.5;
  white-space: nowrap;
  opacity: 0;
  pointer-events: none;
  transition: opacity 150ms;

  .group:hover > &,
  .group:focus-visible > & {
    opacity: 1;
  }
}
.usage-tip-mid {
  left: 50%;
  translate: -50%;
}
</style>
