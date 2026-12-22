<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import CogOutlineIcon from "icons/CogOutline.vue";
import AppMenu from "@/components/AppMenu.vue";
import { APPEARANCES, useAppearance } from "@/composables/useAppearance";
import {
  KEYCAPS,
  KNOB_CLASS,
  KNOBS,
  SWATCH_CLASS,
  useKeypadColors,
} from "@/composables/useKeypadColors";

const { t, locale } = useI18n();
const { appearance } = useAppearance();
const { keycaps, knob } = useKeypadColors();

const languages = [
  { value: "en-US", label: "English" },
  { value: "zh-TW", label: "繁體中文" },
  { value: "zh-CN", label: "简体中文" },
];

// The browser's own locale may be a variant ("en", "zh-TW-u-..."), so match by
// prefix and fall back to English like the messages do.
const currentLanguage = computed(
  () =>
    languages.find((l) => locale.value.startsWith(l.value))?.value ?? "en-US"
);

const setLanguage = (value: string) => {
  locale.value = value;
  document.title = t("navTitle");
  // Remember the choice across visits.
  localStorage.setItem("locale", value);
};
</script>

<template>
  <AppMenu panel-class="nav-menu space-y-3 p-4">
    <template #trigger="{ open, toggle }">
      <button
        type="button"
        class="nav-item"
        :title="$t('settings')"
        :aria-expanded="open"
        @click="toggle"
      >
        <cog-outline-icon :size="20" />
        <span class="sr-only lg:not-sr-only">{{ $t("settings") }}</span>
      </button>
    </template>

    <fieldset>
      <legend class="mb-1.5 text-xs text-ink-muted">
        {{ $t("appearance") }}
      </legend>
      <div v-slide class="segmented grid grid-cols-3">
        <button
          v-for="mode in APPEARANCES"
          :key="mode"
          type="button"
          class="segment !h-7 !px-2 !text-xs"
          :aria-pressed="appearance === mode"
          @click="appearance = mode"
        >
          {{ $t(`appearanceModes.${mode}`) }}
        </button>
      </div>
    </fieldset>

    <!-- Swatches; the legend names the chosen one. -->
    <fieldset>
      <legend class="mb-1.5 text-xs text-ink-muted">
        {{ $t("keycaps") }} · {{ $t(`keycapColors.${keycaps}`) }}
      </legend>
      <div v-slide class="segmented grid grid-cols-3">
        <button
          v-for="color in KEYCAPS"
          :key="color"
          type="button"
          class="segment !h-9 !px-2"
          :aria-pressed="keycaps === color"
          :aria-label="$t(`keycapColors.${color}`)"
          :title="$t(`keycapColors.${color}`)"
          @click="keycaps = color"
        >
          <span class="cap-swatch" :class="SWATCH_CLASS[color]"></span>
        </button>
      </div>
    </fieldset>

    <fieldset>
      <legend class="mb-1.5 text-xs text-ink-muted">
        {{ $t("knob") }} · {{ $t(`knobColors.${knob}`) }}
      </legend>
      <div v-slide class="segmented grid grid-cols-3">
        <button
          v-for="color in KNOBS"
          :key="color"
          type="button"
          class="segment !h-9 !px-2"
          :aria-pressed="knob === color"
          :aria-label="$t(`knobColors.${color}`)"
          :title="$t(`knobColors.${color}`)"
          @click="knob = color"
        >
          <span class="knob-face h-6 w-6" :class="KNOB_CLASS[color]"></span>
        </button>
      </div>
    </fieldset>

    <fieldset>
      <legend class="mb-1.5 text-xs text-ink-muted">
        {{ $t("language") }}
      </legend>
      <div v-slide class="segmented grid grid-cols-3">
        <button
          v-for="lang in languages"
          :key="lang.value"
          type="button"
          class="segment !h-7 !px-2 !text-xs"
          :aria-pressed="currentLanguage === lang.value"
          :lang="lang.value"
          @click="setLanguage(lang.value)"
        >
          {{ lang.label }}
        </button>
      </div>
    </fieldset>
  </AppMenu>
</template>
