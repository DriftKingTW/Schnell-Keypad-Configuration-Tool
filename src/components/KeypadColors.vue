<script setup lang="ts">
// The button beside the keypad for its colours. The swatches open in the same
// row, not in a menu over the keypad: the keypad is the preview.
import { ref } from "vue";
import PaletteOutlineIcon from "icons/PaletteOutline.vue";
import {
  KEYCAPS,
  KNOB_CLASS,
  KNOBS,
  SWATCH_CLASS,
  useKeypadColors,
} from "@/composables/useKeypadColors";

const open = ref(false);
const { keycaps, knob } = useKeypadColors();
</script>

<template>
  <!-- Reversed: where the row is too narrow the swatches go under the button,
       which stays where it was pressed. -->
  <div class="flex flex-wrap-reverse items-center justify-end gap-x-4 gap-y-2">
    <Transition name="fade">
      <div
        v-if="open"
        id="keypad-colors"
        class="flex flex-wrap items-center justify-end gap-x-4 gap-y-2"
      >
        <div
          role="group"
          :aria-label="$t('keycaps')"
          class="flex items-center gap-2"
        >
          <span class="field-label hidden sm:inline" aria-hidden="true">
            {{ $t("keycaps") }}
          </span>
          <div v-slide class="segmented">
            <button
              v-for="color in KEYCAPS"
              :key="color"
              type="button"
              class="segment w-10 !px-0"
              :aria-pressed="keycaps === color"
              :aria-label="$t(`keycapColors.${color}`)"
              :title="$t(`keycapColors.${color}`)"
              @click="keycaps = color"
            >
              <span class="cap-swatch" :class="SWATCH_CLASS[color]"></span>
            </button>
          </div>
        </div>
        <div
          role="group"
          :aria-label="$t('knob')"
          class="flex items-center gap-2"
        >
          <span class="field-label hidden sm:inline" aria-hidden="true">
            {{ $t("knob") }}
          </span>
          <div v-slide class="segmented">
            <button
              v-for="color in KNOBS"
              :key="color"
              type="button"
              class="segment w-10 !px-0"
              :aria-pressed="knob === color"
              :aria-label="$t(`knobColors.${color}`)"
              :title="$t(`knobColors.${color}`)"
              @click="knob = color"
            >
              <span class="knob-face h-6 w-6" :class="KNOB_CLASS[color]"></span>
            </button>
          </div>
        </div>
      </div>
    </Transition>
    <button
      type="button"
      class="btn"
      :aria-expanded="open"
      aria-controls="keypad-colors"
      @click="open = !open"
    >
      <palette-outline-icon :size="18" />
      {{ $t("keypadColors") }}
    </button>
  </div>
</template>
