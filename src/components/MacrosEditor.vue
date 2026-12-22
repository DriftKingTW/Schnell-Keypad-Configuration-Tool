<script setup lang="ts">
import { ref, reactive } from "vue";
import draggable from "vuedraggable";

import "vue3-json-viewer/dist/vue3-json-viewer.css";

import PlusIcon from "icons/Plus.vue";
import MenuRightIcon from "icons/MenuRight.vue";
import MenuLeftIcon from "icons/MenuLeft.vue";
import BroomIcon from "icons/Broom.vue";
import DragHorizontalVariantIcon from "icons/DragHorizontalVariant.vue";

import { getSpecialKeyCode, checkSpecialKey } from "../utils/specialKeyHandler";

interface Props {
  macros: Macro[];
  modelValue: Number;
  isSelectingMacro: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits(["updateMacro", "update:modelValue"]);

type Macro = {
  type: number;
  name: string;
  keyStrokes: number[];
  stringContent: string;
};

const activeMacroIndex = ref(-1);
const outputJsonString = ref("");
let keyStrokes: number[] = reactive([]);
const typeList: string[] = ["Key Strokes", "String", "String w/ Enter"];
const macros: Macro[] = reactive([]);
const isDragging = ref(false);

/**
 * Initialize current layout's data
 *
 */
const initializeLayout = () => {
  // Load saved data in localStorage
  const loadData = localStorage.getItem("macros");

  if (props.macros.length > 0) {
    // If prop data is available
    macros.push(...props.macros);
  } else if (loadData) {
    // If localStorage data is available
    const loadDataArray = JSON.parse(loadData);
    macros.push(...loadDataArray);
  }

  updateOuputData();

  // If no data is available, create a new macro
  if (macros.length === 0) {
    addMacro();
  }
};

/**
 * Add a new macro
 *
 */
const addMacro = () => {
  macros.push({
    type: 0,
    name: `Macro ${macros.length}`,
    keyStrokes: [],
    stringContent: "",
  });
  // Sync immediately so the new macro is available elsewhere (e.g. the key
  // editor's macro dropdown) without needing a further edit.
  updateOuputData();
};

/**
 * Remove empty macro config from the macros array
 *
 */
const removeEmptyMacros = () => {
  macros.forEach((macro: Macro, index: number) => {
    if (macro.name === "") {
      macros.splice(index, 1);
    } else if (macro.type === 0 && macro.keyStrokes.length === 0) {
      macros.splice(index, 1);
    } else if (
      (macro.type === 1 || macro.type === 2) &&
      macro.stringContent === ""
    ) {
      macros.splice(index, 1);
    }
  });
};

/**
 * Update JSON output data
 *
 */
const updateOuputData = () => {
  outputJsonString.value = JSON.stringify(macros);

  //save to localStorage
  localStorage.setItem("macros", outputJsonString.value);
  emit("updateMacro", macros);
};

/**
 * Toggle current active macro (for key strokes input)
 *
 */
const toggleActive = (macroIndex: number) => {
  if (props.isSelectingMacro) {
    return;
  }
  if (activeMacroIndex.value === macroIndex) {
    resetActiveMacro();
  } else {
    activeMacroIndex.value = macroIndex;
  }
};

/**
 * Resets active macro
 *
 */
const resetActiveMacro = () => {
  activeMacroIndex.value = -1;
  resetKeyStrokes();
};

/**
 * Update key strokes for macro
 *
 */
const updateKeyStorkes = (e: any) => {
  // Max 6 key press allowed
  if (keyStrokes.length === 6) {
    return;
  }
  const specialKeyCode = getSpecialKeyCode(e.code);
  keyStrokes = [
    ...keyStrokes,
    specialKeyCode === 0 ? e.key.charCodeAt(0) : specialKeyCode,
  ];
  macros[activeMacroIndex.value].keyStrokes = [...keyStrokes];
  updateOuputData();
};

/**
 * Reset key strokes
 *
 */
const resetKeyStrokes = () => {
  keyStrokes = [];
};

const updateMacroType = (i: number, e: any) => {
  const element = e.currentTarget as HTMLInputElement;
  const value = element.value;
  macros[i].type = Number(value);
  updateOuputData();
};

initializeLayout();
</script>

<template>
  <section class="panel flex flex-col gap-4" data-tour="macros">
    <div class="flex flex-wrap items-center gap-2">
      <h2 class="mr-auto text-lg font-semibold">{{ $t("macro") }}</h2>
      <button type="button" class="btn" @click="removeEmptyMacros">
        <broom-icon :size="18" />
        {{ $t("removeEmptyMacro") }}
      </button>
      <button type="button" class="btn-primary" @click="addMacro">
        <plus-icon :size="18" />
        {{ $t("addMacro") }}
      </button>
    </div>

    <!-- The negative margin leaves room for the fields' focus ring. -->
    <div
      class="-mx-2 max-h-[30rem] min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-2 xl:max-h-none"
    >
      <draggable
        :list="macros"
        class="flex flex-col gap-2.5"
        handle=".handle"
        item-key="name"
        @start="isDragging = true"
        @end="
          isDragging = false;
          updateOuputData();
        "
      >
        <template #item="{ element: macro, index }">
          <div class="flex flex-col gap-2 rounded-panel bg-surface-subtle p-3">
            <div
              class="flex items-center gap-1.5 text-sm text-ink-muted"
              :class="isSelectingMacro ? 'cursor-pointer hover:text-accent' : ''"
              @click="$emit('update:modelValue', index)"
            >
              <drag-horizontal-variant-icon
                :size="20"
                class="handle cursor-grab active:cursor-grabbing"
              />
              <menu-right-icon v-if="isSelectingMacro" :size="20" class="arrow" />
              <span class="tabular-nums">{{ `Macro ${index}` }}</span>
              <menu-left-icon v-if="isSelectingMacro" :size="20" class="arrow" />
            </div>
            <div class="flex gap-2">
              <input
                v-model.lazy="macro.name"
                type="text"
                placeholder="Macro Name"
                class="field min-w-0 flex-1"
                @change="updateOuputData"
              />
              <select
                class="field w-[9.5rem] shrink-0"
                :value="macro.type"
                @change="updateMacroType(index, $event)"
              >
                <option
                  v-for="(type, j) in typeList"
                  :key="type + index + j"
                  :value="j"
                >
                  {{ type }}
                </option>
              </select>
            </div>
            <input
              v-if="macro.type === 1 || macro.type === 2"
              v-model="macro.stringContent"
              type="text"
              placeholder="Type string here..."
              class="field w-full"
              @input="updateOuputData"
            />
            <div
              v-else
              class="field flex min-h-[2.25rem] cursor-pointer flex-wrap items-center gap-1 !py-1"
              :class="activeMacroIndex === index ? 'macro-active' : ''"
              tabindex="0"
              @click="toggleActive(index)"
              @keydown.prevent="updateKeyStorkes($event)"
            >
              <span
                v-for="(key, k) in macro.keyStrokes"
                :key="k"
                class="keycap"
              >
                {{
                  checkSpecialKey(key) === ""
                    ? String.fromCharCode(key) === " "
                      ? "Space"
                      : String.fromCharCode(key)
                    : checkSpecialKey(key)
                }}
              </span>
            </div>
          </div>
        </template>
      </draggable>
    </div>
  </section>
</template>

<style scoped lang="scss">
// Recording key strokes. Doubled class to match .field.field.
.macro-active.macro-active {
  border-color: transparent;
  outline: 2px solid var(--sk-accent);
  background-color: color-mix(in srgb, var(--sk-accent) 14%, var(--sk-field));
}

.arrow {
  animation: flashing 1s infinite;
}

@keyframes flashing {
  50% {
    opacity: 0;
  }
}
</style>
