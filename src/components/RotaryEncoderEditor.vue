<script setup lang="ts">
import { ref, reactive, toRefs, readonly, nextTick } from "vue";

import RotateRightIcon from "icons/RotateRight.vue";
import RotateLeftIcon from "icons/RotateLeft.vue";
import GestureTapIcon from "icons/GestureTap.vue";
import { getSpecialKeyCode } from "./../utils/specialKeyHandler";

import KeyInfoEditor from "@/components/KeyInfoEditor.vue";
import Modal from "@/components/Modal.vue";

type KeySize =
  | "1u"
  | "w-1.25u"
  | "w-1.5u"
  | "w-2u"
  | "h-1.25u"
  | "h-1.5u"
  | "h-2u";

type Key = {
  keyStroke: number;
  keyInfo: string;
  keySize: KeySize;
  dummy: boolean;
  active: boolean;
};

type ConfigJSONObject = {
  // keymap: number[];
  // keyInfo: string[];
  rotaryMap: number[];
  rotaryInfo: string[];
};

type ConfigJSONArray = ConfigJSONObject[];

// Default objects
const defaultKey: Key = readonly({
  keyStroke: 0,
  keyInfo: " ",
  keySize: "w-1.5u",
  dummy: false,
  active: false,
});

let layout: Key[] = reactive([]);
let reLayout: Key[][] = reactive([]);

let configJsonArray: ConfigJSONArray = reactive([]);
let currentKeyLocation = ref(-1);
let currentREIndex = ref(-1);

let isExpandRotaryEncoder = ref(false);

let isEditingKeyInfo = ref(false);
let floatingEditor = reactive({
  floatLeft: false,
  x: 0,
  y: 0,
  row: 0,
  col: 0,
});
let editInfoText = ref("");
let isSelectingMacro = ref(false);
let macroIndex = ref(-1);

const props = defineProps<{
  configTitles: any;
  rotaryEncoder: any;
  currentLayoutIndex: any;
  macros: any[];
}>();
const emit = defineEmits(["updateRotaryEncoder"]);
const currentLayoutIndex = ref(0);
const outputJsonString = ref("");

const { configTitles: configTitles } = toRefs(props);

const isShowrotaryEncoderModal = ref(false);
const showrotaryEncoderModal = () => {
  isShowrotaryEncoderModal.value = true;
};
const closerotaryEncoderModal = () => {
  isShowrotaryEncoderModal.value = false;
  resetKeyEditing();
};

// Refs declaration
const keyInfoEditor = ref<InstanceType<typeof KeyInfoEditor> | null>(null);

/**
 * Initialize current layout's data
 *
 * @param {boolean} reset - Resets current layout, false for default
 */
const initializeLayout = (reset: boolean = false) => {
  // Load saved data in localStorage
  const loadData = localStorage.getItem("rotaryEncoder");

  currentLayoutIndex.value = props.currentLayoutIndex;

  layout.length = 0;
  reLayout.length = 0;
  configJsonArray.length = 0;

  // Initialize layout
  // for (let i = 0; i < 3; i++) {
  //   layout.push({ ...defaultKey });
  // }

  reLayout.push([{ ...defaultKey }, { ...defaultKey }, { ...defaultKey }]);

  if (props.rotaryEncoder.length > 0) {
    // If prop data is available
    configJsonArray.push(...props.rotaryEncoder);
  } else if (loadData) {
    // If localStorage data is available
    const loadDataArray = JSON.parse(loadData);
    configJsonArray.push(...loadDataArray);
  }

  // Load data if exists
  if (configJsonArray[currentLayoutIndex.value] && !reset) {
    for (let i = 0; i < 3; i++) {
      const loadData = { ...defaultKey };
      loadData.keyStroke =
        configJsonArray[currentLayoutIndex.value].rotaryMap[i];
      loadData.keyInfo =
        configJsonArray[currentLayoutIndex.value].rotaryInfo[i];
      reLayout[0][i] = loadData;
    }
  }

  updateOutputData();
};

/**
 * Toggle key button's active state
 *
 */
const toggleActive = (index: number, reIndex: number = -1) => {
  // Update target key active state
  if (reIndex >= 0) {
    const originalActive: boolean = reLayout[reIndex][index].active;
    currentKeyLocation.value = index;
    currentREIndex.value = reIndex;
    resetKeysState();
    reLayout[reIndex][index].active = !originalActive;
    if (originalActive) {
      currentREIndex.value = -1;
    }
  } else {
    const originalActive: boolean = layout[index].active;
    currentKeyLocation.value = index;
    resetKeysState();
    layout[index].active = !originalActive;
    currentREIndex.value = -1;
  }
};

/**
 * Update key data for user input
 *
 */
const updateKey = (e: any) => {
  // Do nothing if there's no key activited
  if (!validateKeyLocation()) return;

  const specialKeyCode = getSpecialKeyCode(e.code);

  if (currentREIndex.value > -1) {
    reLayout[currentREIndex.value][currentKeyLocation.value].keyStroke =
      specialKeyCode === 0 ? e.key.charCodeAt(0) : specialKeyCode;
    reLayout[currentREIndex.value][currentKeyLocation.value].keyInfo = e.code;
  }

  updateOutputData();

  // Reset key location and keys' state
  currentKeyLocation.value = -1;
  currentREIndex.value = -1;
  resetKeysState();
};

/**
 * Update JSON configuration data
 *
 */
const updateOutputData = () => {
  configJsonArray[currentLayoutIndex.value] = {
    // keymap: layout.map((k) => k.keyStroke),
    // keyInfo: layout.map((k) => k.keyInfo),
    rotaryMap: reLayout[0].map((k) => k.keyStroke),
    rotaryInfo: reLayout[0].map((k) => k.keyInfo),
  };

  // if configJsonArray has null value in between, add configJsonArray[0]'s value
  for (let i = 0; i < configJsonArray.length; i++) {
    if (configJsonArray[i] === null) {
      configJsonArray[i] = JSON.parse(JSON.stringify(configJsonArray[0]));
    }
  }

  //save to localStorage
  outputJsonString.value = JSON.stringify(configJsonArray);
  localStorage.setItem("rotaryEncoder", outputJsonString.value);
  emit("updateRotaryEncoder", configJsonArray);
};

/**
 * Validate if there's any key active via key location data
 *
 */
const validateKeyLocation = () => {
  if (currentKeyLocation.value === -1) {
    return false;
  }
  return true;
};

/**
 * Reset key's active state to default
 *
 */
const resetKeysState = () => {
  // Reset all key active to false
  layout.map((k) => (k.active = false));
  reLayout.map((re) => {
    re.map((k) => (k.active = false));
  });
};

/**
 * Save user input's key info
 *
 */
const saveKeyInfo = () => {
  if (editInfoText.value.length > 0) {
    reLayout[floatingEditor.row][floatingEditor.col].keyInfo =
      editInfoText.value;
  }
  isEditingKeyInfo.value = false;
  updateOutputData();
};

/**
 * Close floating editor and reset editing status
 *
 */
const resetKeyEditing = () => {
  isEditingKeyInfo.value = false;
  isSelectingMacro.value = false;
  macroIndex.value = -1;
};

/**
 * Show key info input field on where user right clicked
 *
 */
const updateKeyInfo = async (e: any, row: number, col: number) => {
  e.preventDefault();
  isEditingKeyInfo.value = true;
  floatingEditor.row = row;
  floatingEditor.col = col;
  editInfoText.value = reLayout[row][col].keyInfo;

  // The editor is position:fixed, so use viewport (client) coordinates and
  // keep it fully on-screen for keys near the edges.
  const margin = 8;
  const editorWidth = 340;
  const editorHeight = 56;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (vw - e.clientX < editorWidth) {
    floatingEditor.floatLeft = true;
    floatingEditor.x = Math.max(margin, vw - e.clientX);
  } else {
    floatingEditor.floatLeft = false;
    floatingEditor.x = e.clientX;
  }
  floatingEditor.y = Math.min(e.clientY, vh - editorHeight - margin);

  await nextTick();
  keyInfoEditor.value?.focus();
};

const assignMacroToKey = (idx: number) => {
  if (idx < 0) return;
  editInfoText.value = `MACRO_${idx}`;
  saveKeyInfo();
};

// The knob's three actions as laid out in the editor; `index` is their place in
// rotaryMap / rotaryInfo.
const actions = [
  { index: 1, icon: RotateLeftIcon },
  { index: 0, icon: GestureTapIcon },
  { index: 2, icon: RotateRightIcon },
];

const isMacro = (key: Key) => key.keyInfo.startsWith("MACRO_");
const macroName = (key: Key) =>
  props.macros[Number(key.keyInfo.slice(6))]?.name ?? "NO MACRO";

initializeLayout();
</script>

<template>
  <button
    type="button"
    class="knob"
    :aria-label="$t('rotaryEncoderEditorTitle')"
    @click="showrotaryEncoderModal"
  ></button>

  <Modal
    :isOpen="isShowrotaryEncoderModal"
    :title="$t('rotaryEncoderEditorTitle')"
    @update:isOpen="closerotaryEncoderModal"
  >
    <template #body>
      <p class="text-center text-sm text-ink-muted">
        {{ $t("layout") }} {{ currentLayoutIndex }}
        <template v-if="configTitles[currentLayoutIndex]">
          · {{ configTitles[currentLayoutIndex] }}
        </template>
      </p>

      <div class="keypad-tray mt-4 flex justify-center">
        <div
          class="keypad"
          tabindex="0"
          data-testid="knob-keys"
          @keydown.prevent="updateKey($event)"
        >
          <div class="key-row">
            <span
              v-for="{ index, icon } in actions"
              :key="index"
              class="key-btn key-w-1-5u"
              :class="{ 'key-btn-active': reLayout[0][index].active }"
              @click="toggleActive(index, 0)"
              @contextmenu="updateKeyInfo($event, 0, index)"
            >
              <div class="key-label">
                <div class="truncate">
                  {{
                    reLayout[0][index].keyInfo === " "
                      ? "∅"
                      : reLayout[0][index].keyInfo
                  }}
                </div>
                <div
                  class="key-sub"
                  :class="isMacro(reLayout[0][index]) ? 'text-info' : ''"
                >
                  {{
                    isMacro(reLayout[0][index])
                      ? macroName(reLayout[0][index])
                      : reLayout[0][index].keyStroke || "∅"
                  }}
                </div>
                <component
                  :is="icon"
                  :size="16"
                  class="mt-auto self-end opacity-60"
                />
              </div>
            </span>
          </div>
        </div>
      </div>
    </template>
    <template #footer>
      <button
        type="button"
        class="btn-primary"
        @click="closerotaryEncoderModal"
      >
        {{ $t("finish") }}
      </button>
    </template>
  </Modal>

  <KeyInfoEditor
    ref="keyInfoEditor"
    v-model="editInfoText"
    :open="isEditingKeyInfo"
    :position="floatingEditor"
    :macros="props.macros"
    @save="saveKeyInfo"
    @cancel="resetKeyEditing"
    @assign-macro="assignMacroToKey"
  />
</template>

<style scoped lang="scss">
// The knob on the keypad: round, with a dot as its indicator. The shared keycap
// styles live in assets/scss/index.scss.
.knob {
  position: relative;
  flex-shrink: 0;
  width: calc(var(--u) * 1.25);
  height: calc(var(--u) * 1.25);
  border: 1px solid var(--sk-key-edge);
  border-radius: 9999px;
  background-color: var(--sk-key);
  box-shadow: var(--sk-key-shadow);

  &:hover {
    background-color: var(--sk-key-hover);
  }
  &:active {
    transform: scale(0.96);
  }
  &::before {
    content: "";
    position: absolute;
    top: 12%;
    left: 50%;
    width: 18%;
    height: 18%;
    transform: translateX(-50%);
    border-radius: 9999px;
    background-color: var(--sk-line-strong);
  }
}
</style>
