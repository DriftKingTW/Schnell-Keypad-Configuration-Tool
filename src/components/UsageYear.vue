<script setup lang="ts">
// A look back at one year.
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import ShortcutName from "@/components/ShortcutName.vue";
import {
  isModifier,
  rank,
  shortcutKey,
  total,
  type UsageRow,
} from "@/utils/keyUsage";

const props = defineProps<{ rows: UsageRow[]; year: string }>();
const { t, locale } = useI18n();

const inYear = computed(() =>
  props.rows.filter((row) => row.month.startsWith(props.year))
);
const presses = computed(() => inYear.value.filter((r) => r.kind !== "turn"));
const turns = computed(() => total(inYear.value) - total(presses.value));

const first = (rows: UsageRow[], by: (row: UsageRow) => string) =>
  rank(rows, by)[0];
const shortcut = computed(() =>
  first(
    presses.value.filter((r) => r.kind === "key" && r.mods && !isModifier(r)),
    shortcutKey
  )
);
// The key itself, whatever was held with it.
const topKey = computed(() => {
  const top = first(
    presses.value.filter((r) => r.kind === "key" && !isModifier(r)),
    (r) => String(r.code)
  );
  return top && { ...top, top: { ...top.top, mods: 0 } };
});
const macro = computed(() =>
  first(
    presses.value.filter((r) => r.kind === "macro"),
    shortcutKey
  )
);
const layout = computed(() => first(presses.value, (r) => r.layout));

const monthName = (month: number, style: "long" | "narrow" | "short") =>
  new Date(2024, month, 1).toLocaleDateString(locale.value, { month: style });
const months = computed(() => {
  const counts = Array.from({ length: 12 }, (_, i) =>
    total(presses.value.filter((r) => Number(r.month.slice(5)) === i + 1))
  );
  const most = Math.max(...counts);
  return counts.map((count, i) => ({
    count,
    short: String(i + 1),
    name: monthName(i, "long"),
    height: most ? (count / most) * 100 : 0,
    top: count > 0 && count === most && counts.indexOf(most) === i,
  }));
});
const busiest = computed(() => months.value.find((month) => month.top));
const n = (count: number) => t("usage.times", { n: count.toLocaleString() });
</script>

<template>
  <div class="space-y-6" data-testid="usage-year">
    <div class="text-center">
      <p class="text-sm text-ink-muted">
        {{ $t("usage.year.total", { year }) }}
      </p>
      <p class="mt-1 text-5xl font-semibold tracking-tight">
        {{ total(presses).toLocaleString() }}
      </p>
      <p v-if="turns" class="mt-2 text-sm text-ink-muted">
        {{ $t("usage.turns") }} {{ turns.toLocaleString() }}
      </p>
    </div>

    <dl class="grid gap-3 sm:grid-cols-2">
      <div
        v-for="card in [
          { title: 'topShortcut', used: shortcut },
          { title: 'topKey', used: topKey },
          { title: 'topMacro', used: macro },
        ]"
        :key="card.title"
        class="year-card"
      >
        <dt class="text-sm text-ink-muted">
          {{ $t(`usage.year.${card.title}`) }}
        </dt>
        <dd v-if="card.used" class="year-value">
          <ShortcutName :row="card.used.top" />
          <span class="year-count">{{ n(card.used.count) }}</span>
        </dd>
        <dd v-else class="mt-1.5 text-ink-muted">
          {{ $t("usage.year.none") }}
        </dd>
      </div>
      <div class="year-card">
        <dt class="text-sm text-ink-muted">{{ $t("usage.year.topLayout") }}</dt>
        <dd v-if="layout" class="year-value">
          <span class="truncate">
            {{ layout.top.layoutTitle || $t("usage.untitled") }}
          </span>
          <span class="year-count">{{ n(layout.count) }}</span>
        </dd>
      </div>
    </dl>

    <figure>
      <figcaption class="text-sm font-semibold">
        {{ $t("usage.year.months") }}
      </figcaption>
      <p v-if="busiest" class="mt-0.5 text-sm text-ink-muted">
        {{ $t("usage.year.busiest") }}: {{ busiest.name }}
      </p>
      <ol class="mt-4 flex h-36 border-b border-line-strong">
        <li
          v-for="month in months"
          :key="month.short"
          class="group relative flex h-full flex-1 items-end justify-center outline-offset-0"
          tabindex="0"
          :aria-label="`${month.name}: ${n(month.count)}`"
        >
          <span
            class="relative w-1/2 max-w-[24px] rounded-t bg-accent group-hover:brightness-110"
            :style="{ height: `${month.height * 0.85}%` }"
          >
            <span
              class="pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap text-xs tabular-nums"
              :class="
                month.top
                  ? 'text-ink'
                  : 'z-10 rounded-md bg-ink px-1.5 py-0.5 text-canvas opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100'
              "
            >
              {{ month.count.toLocaleString() }}
            </span>
          </span>
        </li>
      </ol>
      <div
        class="mt-1.5 flex text-center text-xs tabular-nums text-ink-muted"
        aria-hidden="true"
      >
        <span v-for="month in months" :key="month.short" class="flex-1">
          {{ month.short }}
        </span>
      </div>
      <p class="mt-3 text-xs leading-relaxed text-ink-muted">
        {{ $t("usage.monthNote") }}
      </p>
    </figure>
  </div>
</template>

<style scoped lang="scss">
.year-card {
  min-width: 0;
  border-radius: var(--sk-radius-panel);
  background-color: var(--sk-surface-subtle);
  padding: 0.875rem 1.125rem;
}
.year-value {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-top: 0.375rem;
  font-weight: 500;
}
.year-count {
  flex-shrink: 0;
  color: var(--sk-ink-muted);
  font-size: 0.875rem;
  font-weight: 400;
  font-variant-numeric: tabular-nums;
}
</style>
