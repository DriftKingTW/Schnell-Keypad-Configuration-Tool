<script setup lang="ts">
// What the key usage statistics record, and what not.
const POINTS = ["records", "never", "where", "note", "control"] as const;
</script>

<template>
  <dl class="space-y-3 text-sm" data-testid="usage-privacy">
    <div v-for="point in POINTS" :key="point">
      <dt class="font-semibold">{{ $t(`usage.privacy.${point}`) }}</dt>
      <dd class="mt-0.5 leading-relaxed text-ink-soft">
        {{ $t(`usage.privacy.${point}Text`) }}
      </dd>
    </div>
  </dl>
</template>
