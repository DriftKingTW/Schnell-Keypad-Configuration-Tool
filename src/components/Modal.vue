<script lang="ts">
// Open dialogs, topmost last: Esc and Tab only reach the one on top.
const stack: symbol[] = [];
</script>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import CloseIcon from "icons/Close.vue";

const props = withDefaults(
  defineProps<{
    isOpen: boolean;
    title: string;
    confirmText?: string;
    cancelText?: string;
    /** Leave out the buttons, for a dialog whose content has its own. */
    hideFooter?: boolean;
    /** Tailwind max-width class. */
    width?: string;
  }>(),
  { width: "sm:max-w-md" }
);
const emit = defineEmits<{
  (e: "update:isOpen", value: boolean): void;
  (e: "confirm"): void;
}>();

const { t } = useI18n();
const panel = ref<HTMLElement | null>(null);
const id = Symbol();
let opener: HTMLElement | null = null;

const close = () => emit("update:isOpen", false);
const onConfirm = () => {
  emit("confirm");
  close();
};

const trapTab = (e: KeyboardEvent) => {
  const items = Array.from(
    panel.value?.querySelectorAll<HTMLElement>(
      "button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex='0']"
    ) ?? []
  );
  if (!items.length) return;
  const at = items.indexOf(document.activeElement as HTMLElement);
  if (e.shiftKey ? at <= 0 : at === -1 || at === items.length - 1) {
    e.preventDefault();
    items[e.shiftKey ? items.length - 1 : 0].focus();
  }
};

const onKeydown = (e: KeyboardEvent) => {
  // defaultPrevented: the content used the key, e.g. assigning Esc to the knob.
  if (e.defaultPrevented || e.isComposing || stack[stack.length - 1] !== id)
    return;
  if (e.key === "Escape") close();
  else if (e.key === "Tab") trapTab(e);
};

const release = () => {
  document.removeEventListener("keydown", onKeydown);
  const at = stack.indexOf(id);
  if (at === -1) return;
  stack.splice(at, 1);
  opener?.focus();
  opener = null;
};

watch(
  () => props.isOpen,
  async (open) => {
    if (!open) return release();
    opener = document.activeElement as HTMLElement | null;
    stack.push(id);
    document.addEventListener("keydown", onKeydown);
    await nextTick();
    panel.value?.focus();
  }
);
onBeforeUnmount(release);
</script>

<template>
  <Teleport to="body">
    <Transition name="fade">
      <div
        v-if="isOpen"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
      >
        <div
          class="absolute inset-0 bg-scrim"
          aria-hidden="true"
          @click="close"
        ></div>
        <div
          ref="panel"
          class="relative flex max-h-full w-full flex-col rounded-card bg-surface shadow-glass outline-none"
          :class="width"
          role="dialog"
          aria-modal="true"
          tabindex="-1"
          :aria-label="title"
        >
          <div
            class="flex shrink-0 items-center justify-between border-b border-line py-3 pl-5 pr-3"
          >
            <h2 class="break-phrases text-[17px] font-semibold">{{ title }}</h2>
            <button
              type="button"
              class="btn-icon"
              :aria-label="t('close')"
              @click="close"
            >
              <close-icon :size="20" />
            </button>
          </div>
          <div class="min-h-0 flex-1 overflow-y-auto p-5">
            <slot name="body"></slot>
          </div>
          <div v-if="!hideFooter" class="flex justify-end gap-2 px-5 pb-5">
            <slot name="footer">
              <button type="button" class="btn" @click="close">
                {{ cancelText ?? t("cancel") }}
              </button>
              <button type="button" class="btn-primary" @click="onConfirm">
                {{ confirmText ?? t("confirm") }}
              </button>
            </slot>
          </div>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>
