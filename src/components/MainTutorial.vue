<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, watch } from "vue";
import { useI18n } from "vue-i18n";
import { driver, type Driver, type DriveStep } from "driver.js";
import "driver.js/dist/driver.css";

// A guided tour over the page itself: each step highlights the real control
// it describes, so there are no screenshots to fall out of date.

const props = defineProps<{ modelValue: boolean }>();
const emit = defineEmits<{ (e: "update:modelValue", value: boolean): void }>();

const { t, tm } = useI18n();

// Steps in order; `element` is a CSS selector (omit it for a centered step).
// A step whose element is not on the page (e.g. cloud sign-in when Supabase
// is not configured) is skipped.
const stepDefs: { key: string; element?: string }[] = [
  { key: "welcome" },
  { key: "transport", element: '[data-tour="transport"]' },
  { key: "connect", element: '[data-tour="connect"]' },
  { key: "keys", element: "#keymap" },
  { key: "layout", element: "#toolbar" },
  { key: "macros", element: '[data-tour="macros"]' },
  { key: "export", element: '[data-tour="export"]' },
  { key: "cloud", element: '[data-tour="cloud"]' },
  { key: "firmware", element: '[data-tour="firmware"]' },
  { key: "replay", element: '[data-tour="replay"]' },
];

// Step text may name UI buttons as {placeholders}; they are filled from the
// messages the buttons themselves use, so the tour follows any rename.
const labels = () => ({
  usb: t("transportUsb"),
  network: t("transportNetwork"),
  connect: t("connect"),
  read: t("readKeyConfigFromDevice"),
  upload: t("uploadKeyConfigToDevice"),
  wifi: t("configureWifi"),
  fn: t("assignFnKey"),
  colors: t("keypadColors"),
  tt: t("assignTTKey"),
  add: t("addMacro"),
  remove: t("removeEmptyMacro"),
  export: t("exportConfig"),
  signIn: t("cloud.signIn"),
  firmware: t("firmwareInstall"),
});

// driver.js renders the description as HTML.
const htmlEscapes: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};
const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (c) => htmlEscapes[c]);

const buildSteps = (): DriveStep[] => {
  const params = labels();
  return stepDefs
    .filter((s) => !s.element || document.querySelector(s.element))
    .map(({ key, element }) => {
      const count = (tm(`tutorial.steps.${key}.items`) as unknown[]).length;
      const items = Array.from({ length: count }, (_, i) =>
        escapeHtml(t(`tutorial.steps.${key}.items[${i}]`, params))
      );
      return {
        element,
        popover: {
          title: t(`tutorial.steps.${key}.title`),
          description: `<ul>${items.map((i) => `<li>${i}</li>`).join("")}</ul>`,
        },
      };
    });
};

let tour: Driver | null = null;

const start = async () => {
  await nextTick();
  tour?.destroy();
  tour = driver({
    steps: buildSteps(),
    showProgress: true,
    progressText: "{{current}} / {{total}}",
    nextBtnText: t("tutorial.nav.next"),
    prevBtnText: t("tutorial.nav.prev"),
    doneBtnText: t("tutorial.finish"),
    closeBtnLabel: t("tutorial.skip"),
    popoverClass: "schnell-tour",
    overlayOpacity: 0.8,
    stagePadding: 8,
    stageRadius: 16,
    // The tour takes something under the navigation bar for visible, and centres
    // what is too tall to fit. Once it has scrolled, bring the target's top out
    // from under the bar (scroll-padding-top).
    onHighlightStarted: (element) => {
      if (!element || element.closest("nav")) return;
      requestAnimationFrame(() => {
        const bar = document.querySelector("nav")?.getBoundingClientRect();
        if (bar && element.getBoundingClientRect().top < bar.bottom) {
          element.scrollIntoView({ block: "start" });
        }
      });
    },
    onPopoverRender: ({ title }) => title.classList.add("break-phrases"),
    onDestroyed: () => {
      tour = null;
      // Seen once is enough; the header button replays it.
      localStorage.setItem("showOnStart", "false");
      emit("update:modelValue", false);
    },
  });
  tour.drive();
};

watch(
  () => props.modelValue,
  (open) => {
    if (open && !tour) start();
    else if (!open && tour) tour.destroy();
  }
);

onMounted(() => {
  // First visit: wait a moment so the layout has settled before measuring.
  if (props.modelValue) setTimeout(start, 300);
});

onBeforeUnmount(() => tour?.destroy());
</script>

<template>
  <!-- Rendered by driver.js on top of the page. -->
  <span hidden></span>
</template>

<style lang="scss">
// Ring the highlighted control so it stands out on the dark theme too.
.driver-active .driver-active-element {
  outline: 2px solid var(--ui-accent);
  outline-offset: 6px;
  // Plus the offset: the stage's own corners (stageRadius), so the ring fits.
  border-radius: 10px;
}

.driver-popover.schnell-tour {
  max-width: 420px;
  border-radius: var(--ui-radius-panel);
  background-color: var(--ui-surface);
  padding: 1.25rem;
  box-shadow: var(--ui-glass-shadow);
  color: var(--ui-ink);
  font-family: inherit;

  .driver-popover-title,
  .driver-popover-description,
  .driver-popover-progress-text,
  .driver-popover-navigation-btns button {
    font-family: inherit;
  }

  .driver-popover-title {
    font-size: 1.0625rem;
    font-weight: 600;
    padding-right: 1.25rem; // clear the close button
  }

  .driver-popover-description {
    color: var(--ui-ink-soft);

    ul {
      list-style: disc;
      padding-left: 1.25rem;
      margin-top: 0.25rem;
    }

    li + li {
      margin-top: 0.375rem;
    }
  }

  .driver-popover-progress-text,
  .driver-popover-close-btn {
    color: var(--ui-ink-muted);
  }

  .driver-popover-navigation-btns button {
    border: 0;
    border-radius: 9999px;
    background-color: var(--ui-fill);
    padding: 0.375rem 0.875rem;
    color: var(--ui-ink);
    font-size: 0.8125rem;
    font-weight: 500;
    text-shadow: none;
  }

  .driver-popover-navigation-btns .driver-popover-next-btn {
    background-color: var(--ui-accent);
    color: var(--ui-on-accent);
    font-weight: 600;
  }

  // The arrow is drawn with borders in the popover's colour.
  @each $side in left, right, top, bottom {
    .driver-popover-arrow-side-#{$side}.driver-popover-arrow {
      border-#{$side}-color: var(--ui-surface);
    }
  }
}
</style>
