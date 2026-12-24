<script setup lang="ts">
// A button with a panel that opens from it. The caller draws both and places
// the panel (`panelClass`). A press outside or Esc closes it: a click-away
// backdrop would not do, as `fixed` is confined to the bar inside a glass
// (backdrop-filter) parent.
import { onBeforeUnmount, onMounted, ref } from "vue";

defineProps<{ panelClass?: string }>();

const open = ref(false);
const root = ref<HTMLElement | null>(null);

const toggle = () => (open.value = !open.value);
const close = () => (open.value = false);

const onPointerDown = (e: PointerEvent) => {
  if (open.value && !root.value?.contains(e.target as Node)) close();
};
const onEscape = (e: KeyboardEvent) => {
  if (!open.value) return;
  // Only this menu closes, not the dialog or editor around it.
  e.preventDefault();
  e.stopPropagation();
  close();
};

onMounted(() => document.addEventListener("pointerdown", onPointerDown));
onBeforeUnmount(() =>
  document.removeEventListener("pointerdown", onPointerDown)
);
</script>

<template>
  <div ref="root" @keydown.esc="onEscape">
    <slot name="trigger" :open="open" :toggle="toggle"></slot>
    <Transition name="pop">
      <div v-if="open" class="menu glass-solid absolute" :class="panelClass">
        <slot :close="close"></slot>
      </div>
    </Transition>
  </div>
</template>
