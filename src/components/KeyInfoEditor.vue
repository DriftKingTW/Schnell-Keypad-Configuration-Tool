<script setup lang="ts">
// The small editor that opens where a key was right-clicked: rename the key or
// give it a macro. Used by the keypad and by the knob editor.
import { computed, ref } from "vue";
import AlphaMBoxIcon from "icons/AlphaMBox.vue";
import CheckIcon from "icons/Check.vue";
import ChevronDownIcon from "icons/ChevronDown.vue";
import CloseIcon from "icons/Close.vue";
import AppMenu from "@/components/AppMenu.vue";
import { asciiToEventCode, checkSpecialKey } from "@/utils/specialKeyHandler";

const props = defineProps<{
  open: boolean;
  /** `x` counts from the right edge when `floatLeft` is set. */
  position: { floatLeft: boolean; x: number; y: number };
  macros: any[];
}>();
const text = defineModel<string>({ required: true });
const emit = defineEmits<{
  (e: "save"): void;
  (e: "cancel"): void;
  (e: "assignMacro", index: number): void;
}>();

const input = ref<HTMLInputElement | null>(null);
defineExpose({ focus: () => input.value?.focus() });

// Near the bottom of the window the macro list opens upwards.
const menuPlacement = computed(() =>
  props.position.y > window.innerHeight / 2
    ? "bottom-full mb-2 origin-bottom-right"
    : "top-full mt-2 origin-top-right"
);

// Index of the macro assigned to this key (-1 if none), highlighted in the list.
const currentMacroIndex = computed(() => {
  const value = text.value || "";
  return value.startsWith("MACRO_") ? Number(value.slice(6)) : -1;
});

// One-line preview of a macro's content: the key combo for keystroke macros, or
// the string for text macros.
const macroPreview = (m: any) => {
  if (!m) return "";
  if (m.type === 0) {
    return (m.keyStrokes || [])
      .map(
        // Printable characters (e.g. ";") that neither lookup covers fall back
        // to the character itself.
        (k: number) =>
          checkSpecialKey(k) || asciiToEventCode(k) || String.fromCharCode(k)
      )
      .join(" + ");
  }
  return m.stringContent || "";
};
</script>

<template>
  <Teleport to="body">
    <Transition name="pop">
      <!-- Above the dialogs (z-50): the knob editor is one. Keys typed here stay
           here, so Esc does not also close that dialog. -->
      <div
        v-show="open"
        class="glass-strong fixed z-[60] flex items-center gap-1.5 rounded-panel p-1.5"
        :style="{
          [position.floatLeft ? 'right' : 'left']: `${position.x}px`,
          top: `${position.y}px`,
        }"
        data-testid="key-info-editor"
        @keydown.stop
        @keydown.esc.prevent="emit('cancel')"
      >
        <input
          ref="input"
          v-model="text"
          type="text"
          name="keyInfo"
          class="field w-32"
          @keyup.enter="emit('save')"
        />
        <button
          type="button"
          class="btn-primary !px-2.5"
          :aria-label="$t('save')"
          @click="emit('save')"
        >
          <check-icon :size="18" />
        </button>
        <AppMenu
          class="relative"
          :panel-class="`right-0 w-64 max-h-72 overflow-auto p-1.5 ${menuPlacement}`"
        >
          <template #trigger="{ open: menuOpen, toggle }">
            <button
              type="button"
              class="btn !gap-0.5 !px-2.5"
              :title="$t('macro')"
              :aria-expanded="menuOpen"
              @click="toggle"
            >
              <alpha-m-box-icon :size="18" />
              <chevron-down-icon :size="16" />
            </button>
          </template>
          <template #default="{ close }">
            <button
              v-for="(m, i) in macros"
              :key="i"
              type="button"
              class="block w-full rounded-control px-3 py-2 text-left"
              :class="
                i === currentMacroIndex
                  ? 'bg-glass-chosen'
                  : 'hover:bg-fill'
              "
              @click="
                emit('assignMacro', i);
                close();
              "
            >
              <div
                class="truncate"
                :class="
                  i === currentMacroIndex ? 'font-semibold' : 'font-medium'
                "
              >
                {{ m.name || `${$t("macro")} ${i}` }}
              </div>
              <div
                class="truncate text-xs"
                :class="
                  i === currentMacroIndex ? 'text-ink-soft' : 'text-ink-muted'
                "
              >
                {{ macroPreview(m) || "—" }}
              </div>
            </button>
            <p v-if="macros.length === 0" class="px-3 py-2 text-ink-muted">
              {{ $t("addMacro") }}
            </p>
          </template>
        </AppMenu>
        <button
          type="button"
          class="btn-icon"
          :aria-label="$t('cancel')"
          @click="emit('cancel')"
        >
          <close-icon :size="18" />
        </button>
      </div>
    </Transition>
  </Teleport>
</template>
