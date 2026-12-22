<script setup lang="ts">
import { computed } from "vue";

const props = defineProps<{ modelValue: boolean; label: string }>();
const emit = defineEmits<{
  (e: "update:modelValue", value: boolean): void;
}>();

const value = computed({
  get: () => props.modelValue,
  set: (v) => emit("update:modelValue", v),
});
</script>

<template>
  <label
    class="inline-flex cursor-pointer items-center gap-2.5 whitespace-nowrap text-sm text-ink-soft"
  >
    <input v-model="value" type="checkbox" role="switch" class="peer sr-only" />
    <span
      class="relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent"
      :class="value ? 'bg-accent' : 'bg-line-strong'"
    >
      <span
        class="absolute left-0.5 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform duration-200"
        :class="value ? 'translate-x-4' : ''"
      ></span>
    </span>
    {{ label }}
  </label>
</template>
