<script setup lang="ts">
defineProps<{ tooltipText: string }>();
</script>

<template>
  <div class="group relative">
    <slot></slot>
    <div
      class="pointer-events-none absolute left-1/2 top-0 z-10 -translate-x-1/2 -translate-y-[calc(100%+0.625rem)] whitespace-nowrap rounded-thumb bg-ink px-2.5 py-1 text-xs font-medium text-canvas opacity-0 shadow-glass transition-opacity duration-fast group-hover:opacity-100"
    >
      {{ tooltipText }}
    </div>
  </div>
</template>
