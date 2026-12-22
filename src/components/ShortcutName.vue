<script setup lang="ts">
// A shortcut as keycaps, with the user's own name for it.
import { computed } from "vue";
import { ownLabel, shortcutCaps, type UsageRow } from "@/utils/keyUsage";

const props = defineProps<{ row: UsageRow }>();
const label = computed(() => ownLabel(props.row));
</script>

<template>
  <span class="flex min-w-0 items-center gap-1.5">
    <span v-if="row.kind === 'macro'" class="keycap shrink-0">
      {{ $t("usage.macro") }}
    </span>
    <span v-else class="flex shrink-0 gap-1">
      <kbd v-for="cap in shortcutCaps(row)" :key="cap" class="keycap font-sans">
        {{ cap }}
      </kbd>
    </span>
    <span v-if="row.kind === 'turn'" class="shrink-0 text-xs text-ink-muted">
      {{ $t("usage.knob") }}
    </span>
    <span v-if="label || row.kind === 'macro'" class="truncate" :title="label">
      {{ label || row.code }}
    </span>
  </span>
</template>
