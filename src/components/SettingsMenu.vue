<script setup lang="ts">
import { computed } from "vue";
import { useI18n } from "vue-i18n";
import CogOutlineIcon from "icons/CogOutline.vue";
import AppMenu from "@/components/AppMenu.vue";
import { APPEARANCES, useAppearance } from "@/composables/useAppearance";

defineProps<{ panelClass?: string }>();

const { t, locale } = useI18n();
const { appearance } = useAppearance();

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
  <AppMenu :panel-class="`w-64 space-y-3 p-4 ${panelClass ?? ''}`">
    <template #trigger="{ open, toggle }">
      <button
        type="button"
        class="nav-item"
        :title="$t('settings')"
        :aria-expanded="open"
        @click="toggle"
      >
        <cog-outline-icon :size="20" />
        <span class="sr-only xl:not-sr-only">{{ $t("settings") }}</span>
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
