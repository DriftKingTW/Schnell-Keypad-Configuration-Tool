<script setup lang="ts">
// What a TT (tap-toggle) key does, for people who have never met one. It shows
// while the button is hovered or focused, which is also what a tap does.
import HelpCircleOutlineIcon from "icons/HelpCircleOutline.vue";

const blur = (e: KeyboardEvent) => (e.currentTarget as HTMLElement).blur();
</script>

<template>
  <!-- On phones the panel takes the width of the box around the TT controls. -->
  <span class="tt-help sm:relative">
    <button
      type="button"
      class="flex h-7 w-7 cursor-help items-center justify-center rounded-full text-ink-muted hover:bg-fill hover:text-ink"
      :aria-label="$t('ttHelp.title')"
      aria-describedby="tt-help"
      @keydown.esc="blur"
    >
      <help-circle-outline-icon :size="18" />
    </button>
    <!-- The padding bridges the gap, so the pointer can move onto the panel. -->
    <span
      id="tt-help"
      role="tooltip"
      class="tt-help-panel absolute inset-x-0 top-9 z-40 block pt-2 sm:left-0 sm:right-auto sm:top-full sm:w-96"
    >
      <span class="menu block space-y-3 p-4">
        <strong class="block text-base font-semibold">
          {{ $t("ttHelp.title") }}
        </strong>
        <span
          v-for="use in ['hold', 'double', 'back']"
          :key="use"
          class="block"
        >
          <strong class="block font-medium">
            {{ $t(`ttHelp.${use}.name`) }}
          </strong>
          <span class="text-ink-soft">{{ $t(`ttHelp.${use}.use`) }}</span>
        </span>
        <span class="block">
          <strong class="block font-medium">{{ $t("ttHelp.how") }}</strong>
          <span class="block text-ink-soft">
            1. {{ $t("ttHelp.step1") }}
          </span>
          <span class="block text-ink-soft">
            2. {{ $t("ttHelp.step2", { target: $t("ttLayout") }) }}
          </span>
          <span class="block text-ink-soft">
            3. {{ $t("ttHelp.step3", { assign: $t("assignTTKey") }) }}
          </span>
        </span>
        <span class="block text-ink-soft">
          {{ $t("ttHelp.global", { global: $t("isGlobalTTKey") }) }}
        </span>
      </span>
    </span>
  </span>
</template>

<style scoped lang="scss">
.tt-help-panel {
  visibility: hidden;
  opacity: 0;
  transition: opacity 150ms, visibility 0s 150ms;

  .tt-help:hover &,
  .tt-help:focus-within & {
    visibility: visible;
    opacity: 1;
    transition-delay: 0s;
  }
}
</style>
