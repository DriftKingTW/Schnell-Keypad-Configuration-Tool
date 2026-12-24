<script setup lang="ts">
import {
  readonly,
  ref,
  reactive,
  computed,
  nextTick,
  watch,
  isReactive,
} from "vue";
import { useI18n } from "vue-i18n";
import "esp-web-tools/dist/web/install-button";

import "vue3-json-viewer/dist/vue3-json-viewer.css";
import TrayArrowDownIcon from "icons/TrayArrowDown.vue";
import ExportIcon from "icons/Export.vue";
import FunctionIcon from "icons/Function.vue";
import CloudUploadIcon from "icons/CloudUpload.vue";
import AccountOutlineIcon from "icons/AccountOutline.vue";
import EraserIcon from "icons/Eraser.vue";
import RestoreIcon from "icons/Restore.vue";
import SwapHorizontalIcon from "icons/SwapHorizontal.vue";
import ContentCopyIcon from "icons/ContentCopy.vue";
import HeartIcon from "icons/Heart.vue";
import GithubIcon from "icons/Github.vue";
import EmailIcon from "icons/Email.vue";
import BookOpenVariantIcon from "icons/BookOpenVariant.vue";

import MacrosEditor from "@/components/MacrosEditor.vue";
import KeypadColors from "@/components/KeypadColors.vue";
import KeypadParts from "@/components/KeypadParts.vue";
import RotaryEncoderEditor from "@/components/RotaryEncoderEditor.vue";
import { useKeypadColors } from "@/composables/useKeypadColors";
import { KEYBOARD_LAYOUT, placeStyle } from "@/utils/keypadPlace";
import Tooltip from "@/components/Tooltip.vue";
import MainTutorial from "@/components/MainTutorial.vue";
import AppMenu from "@/components/AppMenu.vue";
import KeyInfoEditor from "@/components/KeyInfoEditor.vue";
import SettingsMenu from "@/components/SettingsMenu.vue";

import {
  getSpecialKeyCode,
  checkSpecialKey,
  asciiToEventCode,
} from "./utils/specialKeyHandler";
import { useStore } from "vuex";
import { key } from "./store";
import ToggleCheckbox from "@/components/ToggleCheckbox.vue";
import TTHelp from "@/components/TTHelp.vue";
import DeviceConnection from "./components/DeviceConnection.vue";
import DeviceInfo from "@/components/DeviceInfo.vue";
import CloudConfigModal from "@/components/CloudConfigModal.vue";
import KeyUsageModal from "@/components/KeyUsageModal.vue";
import { useKeyUsage } from "@/composables/useKeyUsage";
import ChartBarIcon from "icons/ChartBar.vue";
import CheckCircleIcon from "icons/CheckCircle.vue";
import AlertCircleIcon from "icons/AlertCircle.vue";
import AlertIcon from "icons/Alert.vue";
import InformationIcon from "icons/Information.vue";
import { useAuth } from "@/composables/useAuth";

const store = useStore(key);

// Public asset base path (handles the GitHub Pages sub-path).
const baseUrl = import.meta.env.BASE_URL;

// Set page title
const i18n = useI18n();
document.title = i18n.t("navTitle");

// The typefaces and line breaks follow the language that is shown: English
// where there is no translation.
watch(
  i18n.locale,
  (locale) => {
    document.documentElement.lang =
      ["zh-TW", "zh-CN"].find((lang) => locale.startsWith(lang)) ?? "en";
  },
  { immediate: true }
);

// Type declarations
type Coordinate = {
  row: number;
  col: number;
};

type Key = {
  keyStroke: number;
  keyInfo: string;
  active: boolean;
};

type ConfigJSONObject = {
  title: string;
  keymap: number[][];
  keyInfo: string[][];
};

type ConfigJSONArray = ConfigJSONObject[];

// User defined keyboard parameters
const ROWS = 5;
const COLS = 7;
const RE_LIST = [{ row: 4, col: 6 }];

// Default objects
const defaultKey: Key = readonly({
  keyStroke: 0,
  keyInfo: " ",
  active: false,
});

const defaultCoordinate: Coordinate = readonly({
  row: -1,
  col: -1,
});

// Reactive data
let layout: Key[][] = reactive([]);
let currentKeyLocation: Coordinate = reactive({ ...defaultCoordinate });
const hasActiveKey = computed(() =>
  layout.some((row) => row.some((k) => k.active))
);
let currentLayoutIndex = ref(0);
let outputJsonString = ref("");
let configJsonArray: ConfigJSONArray = reactive([]);
let resetKeyMode = ref(false);
let isDragging = ref(false);
let floatingEditor = reactive({
  floatLeft: false,
  x: 0,
  y: 0,
  row: 0,
  col: 0,
});
let editInfoText = ref("");
let isEditingKeyInfo = ref(false);
let isSelectingMacro = ref(false);
let configToSerialData = ref("");
let showTutorial = ref(false);
let macroIndex = ref(-1);
let ttLayoutIndex = ref(1);
let isGlobalTTKey = ref(false);
const ttLayoutTitle = (index: number) =>
  configJsonArray[index] ? configJsonArray[index].title : "No Layout";
// Holds the path segment under public/firmware (e.g. "stable", "beta" or a
// version tag like "v1.0.1"), which maps directly to a manifest folder.
let firmwareVersion = ref("stable");
const showOldVersions = ref(false);
type FirmwareIndex = {
  stable: { latest: string; versions: string[] };
  beta: { latest: string };
};
const firmwareIndex = ref<FirmwareIndex | null>(null);

const { capClass, wholeKeypad } = useKeypadColors();

const isKnob = ({ row, col }: Coordinate) =>
  RE_LIST.some((knob) => knob.row === row && knob.col === col);

// The keys to draw, each with its place and what is assigned to it.
const boardKeys = computed(() =>
  KEYBOARD_LAYOUT.map((place) => ({
    ...place,
    key: layout[place.row][place.col],
    style: placeStyle(place),
  }))
);

const macros: any = reactive([]);
const macroComponentKey = ref(0);

const rotaryEncoder: any = reactive([]);
const rotaryEncoderComponentKey = ref(0);

const combinedConfig = reactive({
  keyConfig: [],
  macros: [],
  rotaryExtension: [],
  onBoardRotaryEncoder: [],
});

// Refs declaration
const keyInfoEditor = ref<InstanceType<typeof KeyInfoEditor> | null>(null);

// Load saved data in localStorage
const savedData = localStorage.getItem("keyconfig");
if (savedData) {
  configJsonArray.push(...JSON.parse(savedData));
}

showTutorial.value = localStorage.getItem("showOnStart") !== "false";

// Computed

const manifestJSON = computed(() => {
  return (
    import.meta.env.BASE_URL +
    `firmware/${firmwareVersion.value}/manifest.json?v=${Date.now()}`
  );
});

// Dropdown options: always the latest stable/beta; older stable versions are
// appended only when the user opts in via the "show old versions" checkbox.
const firmwareVersions = computed<{ value: string; label: string }[]>(() => {
  const idx = firmwareIndex.value;
  if (!idx) {
    return [
      { value: "stable", label: "Stable" },
      { value: "beta", label: "Beta" },
    ];
  }
  const options = [
    { value: "stable", label: `Stable (${idx.stable.latest})` },
    { value: "beta", label: `Beta (${idx.beta.latest})` },
  ];
  if (showOldVersions.value) {
    for (const v of idx.stable.versions) {
      if (v !== idx.stable.latest) options.push({ value: v, label: v });
    }
  }
  return options;
});

// Reset to the latest stable when old versions are hidden while one is selected.
watch(showOldVersions, (show) => {
  if (!show && firmwareVersion.value !== "stable" && firmwareVersion.value !== "beta") {
    firmwareVersion.value = "stable";
  }
});

// Optional ?channel= deep link (e.g. from the Discord release announcement):
// "beta"/"stable" select that channel; a specific version tag is honoured only
// if it exists in the index (validated below to avoid arbitrary fetch paths).
const requestedChannel = new URLSearchParams(window.location.search).get(
  "channel"
);
if (requestedChannel === "beta" || requestedChannel === "stable") {
  firmwareVersion.value = requestedChannel;
}

const loadFirmwareIndex = async () => {
  try {
    const res = await fetch(
      `${import.meta.env.BASE_URL}firmware/index.json?v=${Date.now()}`
    );
    if (res.ok) firmwareIndex.value = await res.json();
  } catch (e) {
    // Fall back to the static stable/beta options.
  }
  if (
    requestedChannel &&
    requestedChannel !== "beta" &&
    requestedChannel !== "stable" &&
    firmwareIndex.value?.stable.versions.includes(requestedChannel)
  ) {
    showOldVersions.value = true;
    firmwareVersion.value = requestedChannel;
  }
};
loadFirmwareIndex();

const showToast = computed(() => {
  return store.state.showToast;
});

const toastMessage = computed(() => {
  return store.state.toastMessage;
});

const toastType = computed(() => {
  return store.state.toastType;
});

const keyMapTitles = computed(() => {
  return configJsonArray.map((config) => config.title);
});

// Watcher
watch(macroIndex, async () => {
  if (isSelectingMacro.value) {
    assignMacro();
  }
});

// Functions

/**
 * Initialize the app (restore the saved language). Device/network status is
 * handled by the DeviceConnection panel.
 */
const initializeApp = () => {
  const savedLocale = localStorage.getItem("locale");
  i18n.locale.value =
    savedLocale || navigator.language || navigator.languages[0];
};

/**
 * Initialize current layout's data
 *
 * @param {boolean} reset - Resets current layout, false for default
 */
const initializeLayout = (reset: boolean = false) => {
  layout.length = 0;

  // Initialize an empty keyboard matrix
  for (let r = 0; r < ROWS; r++) {
    layout.push([]);
    for (let c = 0; c < COLS; c++) {
      layout[r].push({ ...defaultKey });
    }
  }

  // Load data if exists
  if (configJsonArray[currentLayoutIndex.value] && !reset) {
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const loadData = { ...defaultKey };
        loadData.keyStroke =
          configJsonArray[currentLayoutIndex.value].keymap[r][c];
        loadData.keyInfo =
          configJsonArray[currentLayoutIndex.value].keyInfo[r][c];
        layout[r][c] = loadData;
      }
    }
  }

  // Initialize output data
  updateOutputData();

  rotaryEncoderComponentKey.value++;
};

/**
 * Switch to another layout
 *
 */
const selectLayout = (index: number) => {
  currentLayoutIndex.value = index;
  initializeLayout();
};

/**
 * Toggle key button's active state
 *
 */
const toggleActive = (row: number, col: number) => {
  if (resetKeyMode.value) {
    layout[row][col] = { ...defaultKey };
    resetKeyMode.value = false;
    updateOutputData();
    return;
  }
  const originalActive: boolean = layout[row][col].active;
  currentKeyLocation = { row: row, col: col };
  resetKeysState();
  // Update target key active state
  layout[row][col].active = !originalActive;
};

/**
 * Update key data for user input
 *
 */
const updateKey = (e: any) => {
  // Do nothing if there's no key activated
  if (!validateKeyLocation()) return;

  const specialKeyCode = getSpecialKeyCode(e.code);

  // Update key's ASCII code and key information
  layout[currentKeyLocation.row][currentKeyLocation.col].keyStroke =
    specialKeyCode === 0 ? e.key.charCodeAt(0) : specialKeyCode;
  layout[currentKeyLocation.row][currentKeyLocation.col].keyInfo = e.code;

  updateOutputData();

  // Reset key location and keys' state
  currentKeyLocation = { ...defaultCoordinate };
  resetKeysState();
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
  editInfoText.value = layout[row][col].keyInfo;

  // The editor is position:fixed, so use viewport (client) coordinates and
  // the window size, and keep it fully on-screen for keys near the edges.
  const margin = 8;
  const editorWidth = 340;
  const editorHeight = 56;
  const vw = window.innerWidth;
  const vh = window.innerHeight;

  if (vw - e.clientX < editorWidth) {
    // Not enough room to the right: anchor the editor's right edge near the
    // cursor and let it extend left.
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

/**
 * Save user input's key info
 *
 */
const saveKeyInfo = () => {
  if (editInfoText.value.length > 0) {
    layout[floatingEditor.row][floatingEditor.col].keyInfo = editInfoText.value;
  }
  isEditingKeyInfo.value = false;
  updateOutputData();
};

/**
 * Assign macro to a key
 *
 */
const assignMacro = () => {
  if (!isSelectingMacro.value) {
    isSelectingMacro.value = true;
  } else {
    if (macroIndex.value > -1 && isEditingKeyInfo.value) {
      editInfoText.value = `MACRO_${macroIndex.value}`;
      saveKeyInfo();
      macroIndex.value = -1;
    }
    isSelectingMacro.value = false;
    isEditingKeyInfo.value = false;
  }
};

/**
 * Assign a macro to the key being edited, picked straight from the floating
 * editor's dropdown (no separate "select from the list on the left" step).
 */
const assignMacroToKey = (idx: number) => {
  if (idx < 0) return;
  editInfoText.value = `MACRO_${idx}`;
  saveKeyInfo();
};

/**
 * Assign FN key label to active key
 *
 */
const assignFnKey = () => {
  if (!validateKeyLocation()) return;
  layout[currentKeyLocation.row][currentKeyLocation.col].keyInfo = "FN";
  updateOutputData();
  currentKeyLocation = { ...defaultCoordinate };
  resetKeysState();
};

/**
 * Make the active key a TT key, in the target layout too: the firmware only
 * switches back if the key is a TT key there as well. There it leads back to
 * this layout, so that a double-tap goes back and forth
 *
 */
const assignTTKey = () => {
  if (!validateKeyLocation()) return;

  // Empty layouts are left out when saving and those after them move up, so the
  // target cannot come after one. It can be the first empty one: it gets a key.
  const empty = Array.from(configJsonArray).findIndex(
    (config, i) =>
      i !== currentLayoutIndex.value && (!config || isLayoutEmpty(config))
  );
  const firstEmpty = empty === -1 ? configJsonArray.length : empty;
  if (ttLayoutIndex.value > firstEmpty) {
    store.commit("showToast", {
      message: i18n.t("ttHelp.inOrder", { n: firstEmpty }),
      type: "warning",
    });
    return;
  }
  const isNewLayout = !configJsonArray[ttLayoutIndex.value];
  if (isNewLayout) {
    configJsonArray[ttLayoutIndex.value] = {
      title: "",
      keymap: layout.map((row) => row.map(() => defaultKey.keyStroke)),
      keyInfo: layout.map((row) => row.map(() => defaultKey.keyInfo)),
    };
  }

  layout[currentKeyLocation.row][
    currentKeyLocation.col
  ].keyInfo = `TT_${ttLayoutIndex.value}`;

  if (isGlobalTTKey.value) {
    configJsonArray.map((layer) => {
      layer.keyInfo[currentKeyLocation.row][
        currentKeyLocation.col
      ] = `TT_${ttLayoutIndex.value}`;
    });
  } else {
    configJsonArray[ttLayoutIndex.value].keyInfo[currentKeyLocation.row][
      currentKeyLocation.col
    ] = `TT_${currentLayoutIndex.value}`;
  }

  // A new layout needs its knob entry too.
  if (isNewLayout) updaterotaryEncoder(rotaryEncoder);
  updateOutputData();
  currentKeyLocation = { ...defaultCoordinate };
  resetKeysState();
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
 * Reset key's active state to default
 *
 */
const resetKeysState = () => {
  // Reset all key active to false
  layout.map((row) => row.map((k) => (k.active = false)));
};

/**
 * Reset single key's data to default
 *
 */
const resetKey = () => {
  resetKeyMode.value = !resetKeyMode.value;
};

/**
 * Validate if there's any key active. The location alone does not tell: it
 * stays when the key is unselected or another layout is shown
 *
 */
const validateKeyLocation = () =>
  !!layout[currentKeyLocation.row]?.[currentKeyLocation.col]?.active;

/**
 * Update JSON configuration data
 *
 */
const updateOutputData = () => {
  const targetLayerConfig: ConfigJSONObject = {
    title: configJsonArray[currentLayoutIndex.value]
      ? configJsonArray[currentLayoutIndex.value].title
      : "",
    keymap: [],
    keyInfo: [],
  };

  const keymap = layout.map((col) => {
    return col.map((key) => key.keyStroke);
  });

  const keyInfo = layout.map((col) => {
    return col.map((key) => key.keyInfo);
  });

  targetLayerConfig.keymap = [...keymap];
  targetLayerConfig.keyInfo = [...keyInfo];

  configJsonArray[currentLayoutIndex.value] = JSON.parse(
    JSON.stringify(targetLayerConfig)
  );

  const filteredConfigJsonArray = configJsonArray.filter(
    (layout: ConfigJSONObject) => !isLayoutEmpty(layout)
  );

  outputJsonString.value = JSON.stringify(filteredConfigJsonArray);
  localStorage.setItem("keyconfig", outputJsonString.value);

  combinedConfig.keyConfig = JSON.parse(
    JSON.stringify(filteredConfigJsonArray)
  );

  configToSerialData.value = JSON.stringify(combinedConfig);
};

/**
 * Check if layout is empty
 *
 */
const isLayoutEmpty = (layout: ConfigJSONObject) => {
  if (layout.title !== "") {
    return false;
  }
  for (const keyRow of layout.keymap) {
    for (const key of keyRow) {
      if (key !== 0) return false;
    }
  }
  for (const keyRow of layout.keyInfo) {
    for (const key of keyRow) {
      if (key !== " ") return false;
    }
  }
  return true;
};

/**
 * Export and download JSON config file
 *
 */
const exportCombinedConfig = () => {
  const element = document.createElement("a");
  element.setAttribute(
    "href",
    "data:text/plain;charset=utf-8," +
      encodeURIComponent(JSON.stringify(combinedConfig))
  );
  element.setAttribute("download", "keyconfig.json");

  element.style.display = "none";
  document.body.appendChild(element);

  element.click();

  document.body.removeChild(element);
};

/**
 * Log the uploaded file to the console
 * @param {event} Event The file upload event
 */
const uploadFile = (event: any) => {
  isDragging.value = false;

  const file: File = event.dataTransfer.files[0];
  let reader = new FileReader();
  const filename = event.dataTransfer.files[0].name;

  if (filename === "keyconfig.json" || filename === "macros.json") {
    if (filename === "keyconfig.json") {
      reader.onload = loadKeyConfigFile;
    } else if (filename === "macros.json") {
      reader.onload = loadMacrosConfigFile;
    }
    try {
      reader.readAsText(file);
      // Show toast message
      store.commit("showToast", {
        message: `${i18n.t("toast.uploadSuccess")}: ${filename}`,
        type: "success",
      });
    } catch (error) {
      store.commit("showToast", {
        message: `${i18n.t("toast.uploadError")}: ${filename}`,
        type: "danger",
      });
    }
  } else {
    store.commit("showToast", {
      message: `${i18n.t("toast.uploadErrorFilename")}`,
      type: "danger",
    });
  }
};

/**
 * Log the uploaded file to the console
 * @param {event} Event The file loaded event
 */
const applyKeyConfig = (json: any) => {
  configJsonArray = [...json.keyConfig];

  macros.length = 0;
  macros.push(...json.macros);
  macroComponentKey.value++;

  setKnobs(json.onBoardRotaryEncoder ?? []);
  rotaryEncoderComponentKey.value++;

  initializeLayout();
};

const loadKeyConfigFile = (event: any) => {
  applyKeyConfig(JSON.parse(event.target.result));
};

/**
 * Apply a keyconfig.json string received from the device.
 */
const onSerialConfigRead = (configJsonString: string) => {
  try {
    applyKeyConfig(JSON.parse(configJsonString));
    store.commit("showToast", {
      message: "Configuration read from device",
      type: "success",
    });
  } catch (error: any) {
    store.commit("showToast", {
      message: `Read failed: ${error.message}`,
      type: "danger",
    });
  }
};

// Cloud (Supabase) saved configurations.
const { user: cloudUser, isSupabaseEnabled } = useAuth();
const showCloudModal = ref(false);

// Ensure combinedConfig is fresh before handing it to the cloud modal.
const openCloudModal = () => {
  updateOutputData();
  showCloudModal.value = true;
};

// Key usage statistics.
const { usageConsent } = useKeyUsage();
const showUsage = ref(false);
const firmwareMenu = ref<InstanceType<typeof AppMenu> | null>(null);
const deviceConnection = ref<InstanceType<typeof DeviceConnection> | null>(
  null
);
const updateFirmware = async () => {
  showUsage.value = false;
  // Closing gives the focus back first.
  await nextTick();
  firmwareMenu.value?.show();
};

// Suggest the current layout's title as the default save name.
const cloudSuggestedName = computed(
  () => configJsonArray[currentLayoutIndex.value]?.title || ""
);

// A config loaded from the cloud has the same shape as combinedConfig.
const onCloudConfigLoad = (config: any) => {
  applyKeyConfig(config);
  updateOutputData();
};

/**
 * Log the uploaded file to the console
 * @param {event} Event The file loaded event
 */
const loadMacrosConfigFile = (event: any) => {
  let str: string = event.target.result;
  let json: any[] = JSON.parse(str);
  macros.length = 0;
  macros.push(...json);
  macroComponentKey.value++;
};

/**
 * Show the drop overlay while a file is dragged over the page (not while
 * macros are being reordered, which is a drag too)
 *
 */
const onDragEnter = (e: DragEvent) => {
  if (e.dataTransfer?.types.includes("Files")) isDragging.value = true;
};

/**
 * Remove drag'n drop overlay
 *
 */
const dragleave = () => {
  isDragging.value = false;
};

const updateMacro = (macros: any) => {
  combinedConfig.macros = JSON.parse(JSON.stringify(macros));
  updateOutputData();
};

/**
 * Follow the macros to their new numbers, on the keys and the knob of every
 * layout. A key whose macro was removed is emptied.
 * @param {number[]} numbers - New number of each macro, -1 if removed
 */
const renumberMacros = (numbers: number[]) => {
  const follow = (codes: number[], infos: string[]) =>
    infos.forEach((info, i) => {
      const number = numbers[Number(/^MACRO_(\d+)$/.exec(info)?.[1])];
      if (number === undefined) return;
      infos[i] = number < 0 ? defaultKey.keyInfo : `MACRO_${number}`;
      if (number < 0) codes[i] = defaultKey.keyStroke;
    });

  configJsonArray.forEach(({ keymap, keyInfo }) =>
    keyInfo.forEach((infos, row) => follow(keymap[row], infos))
  );
  rotaryEncoder.forEach((knob: any) => follow(knob.rotaryMap, knob.rotaryInfo));
  // Show the current layout again, from the updated data
  initializeLayout();
};

/**
 * Keep the knob entries, one per layout. A layout without one gets its own press
 * key (it is in the key matrix too) and turns like the first layout: the
 * firmware reads the entry by layout index and does not check that it is there.
 */
const setKnobs = (entries: any[]) => {
  const { row, col } = RE_LIST[0];
  const first = entries.find(Boolean);
  const count = Math.max(entries.length, configJsonArray.length);
  const complete = Array.from({ length: count }, (_, i) => {
    if (entries[i]) return entries[i];
    const config = configJsonArray[i];
    const turns = config && first;
    return {
      rotaryMap: [
        config?.keymap[row][col] ?? 0,
        ...(turns?.rotaryMap.slice(1) ?? [0, 0]),
      ],
      rotaryInfo: [
        config?.keyInfo[row][col] ?? " ",
        ...(turns?.rotaryInfo.slice(1) ?? [" ", " "]),
      ],
    };
  });
  rotaryEncoder.splice(0, rotaryEncoder.length, ...complete);
};

const updaterotaryEncoder = (entries: any[]) => {
  setKnobs(JSON.parse(JSON.stringify(entries)));
  const data = JSON.parse(JSON.stringify(rotaryEncoder));
  // Map rotary encoder button data to default key matrix
  combinedConfig.onBoardRotaryEncoder = data;
  updateOutputData();
  configJsonArray.forEach((keyConfig: ConfigJSONObject, index) => {
    RE_LIST.forEach((re) => {
      keyConfig.keymap[re.row][re.col] = data[index].rotaryMap[0];
      keyConfig.keyInfo[re.row][re.col] = data[index].rotaryInfo[0];
      layout[re.row][re.col].keyStroke =
        data[currentLayoutIndex.value].rotaryMap[0];
      layout[re.row][re.col].keyInfo =
        data[currentLayoutIndex.value].rotaryInfo[0];
    });
  });
  updateOutputData();
};

const copyCombinedConfig = () => {
  navigator.clipboard.writeText(JSON.stringify(combinedConfig));

  store.commit("showToast", {
    message: `${i18n.t("toast.copySuccess")}`,
    type: "success",
  });
};

const checkSpecialFunctionKey = (keyInfo: string) => {
  const result = {
    isSpecialKey: false,
    color: "",
    specialKeyText: "",
  };
  if (keyInfo === "FN") {
    result.isSpecialKey = true;
    result.color = "text-success";
    result.specialKeyText = "FN";
    return result;
  }
  if (keyInfo.startsWith("MACRO_")) {
    const macroIndex: number = Number(keyInfo.slice(6));
    if (combinedConfig.macros[macroIndex]) {
      const { name } = combinedConfig.macros[macroIndex];
      result.isSpecialKey = true;
      result.color = "text-info";
      result.specialKeyText = `${name}`;
    } else {
      result.isSpecialKey = true;
      result.color = "text-info";
      result.specialKeyText = `NO MACRO`;
    }
    return result;
  }
  if (keyInfo.startsWith("TT_")) {
    result.isSpecialKey = true;
    result.color = "text-warning";
    result.specialKeyText = `TT ⇆ L${keyInfo.slice(3)}`;
    return result;
  }
  return result;
};

initializeApp();
setKnobs(JSON.parse(localStorage.getItem("rotaryEncoder") ?? "[]"));
initializeLayout();
</script>

<template>
  <div
    class="flex min-h-screen flex-col items-center bg-canvas text-ink"
    @dragenter="onDragEnter"
  >
    <!-- Navigation: a glass bar that stays at the top (icons only below lg).
         Its margins and width line up with the cards in <main>. -->
    <nav
      class="glass sticky top-3 z-30 mt-3 flex h-14 w-[calc(100%-2rem)] max-w-[1232px] shrink-0 items-center gap-1 rounded-full pl-5 pr-2 sm:w-[calc(100%-3rem)]"
    >
      <div class="mr-auto flex items-center gap-2.5">
        <img
          :src="`${baseUrl}logo_dark.svg`"
          alt=""
          class="h-6 w-auto invert dark:invert-0"
        />
        <span
          class="brand-font sr-only translate-y-px whitespace-nowrap text-xl tracking-wide sm:not-sr-only"
        >
          Schnell 32
        </span>
      </div>

      <!-- Firmware: version + old versions + install -->
      <AppMenu
        ref="firmwareMenu"
        class="sm:relative"
        data-tour="firmware"
        panel-class="nav-menu p-4"
      >
        <template #trigger="{ open, toggle }">
          <button
            type="button"
            class="nav-item"
            :title="$t('firmwareInstall')"
            :aria-expanded="open"
            @click="toggle"
          >
            <tray-arrow-down-icon :size="20" />
            <span class="sr-only lg:not-sr-only">
              {{ $t("firmwareInstall") }}
            </span>
          </button>
        </template>

        <label class="flex flex-col gap-2">
          <span class="field-label">{{ $t("version") }}</span>
          <select v-model="firmwareVersion" class="field w-full">
            <option
              v-for="opt in firmwareVersions"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </option>
          </select>
        </label>
        <ToggleCheckbox
          v-model="showOldVersions"
          :label="$t('showOldVersions')"
          class="mt-3"
        />
        <p class="mt-3 text-xs leading-relaxed text-ink-muted">
          {{ $t("installResets") }}
        </p>
        <p
          v-if="usageConsent"
          class="mt-2 text-xs leading-relaxed text-ink-muted"
        >
          {{ $t("usage.beforeUpdate") }}
        </p>
        <esp-web-install-button
          :manifest="manifestJSON"
          class="mt-4 block w-full text-ink-muted"
          @click.capture="deviceConnection?.disconnectSerial()"
        >
          <button slot="activate" type="button" class="btn-primary w-full">
            <tray-arrow-down-icon :size="18" />
            {{ $t("firmwareInstall") }}
          </button>
          <span slot="unsupported">
            Ah snap, your browser doesn't have Web Serial support!
          </span>
          <span slot="not-allowed">
            Ah snap, you are not allowed to use this on HTTP!
          </span>
        </esp-web-install-button>
      </AppMenu>

      <!-- Export config (copy / download) -->
      <AppMenu
        class="sm:relative"
        data-tour="export"
        panel-class="nav-menu p-1.5"
      >
        <template #trigger="{ open, toggle }">
          <button
            type="button"
            class="nav-item"
            :title="$t('exportConfig')"
            :aria-expanded="open"
            @click="toggle"
          >
            <export-icon :size="20" />
            <span class="sr-only lg:not-sr-only">{{ $t("exportConfig") }}</span>
          </button>
        </template>
        <template #default="{ close }">
          <button
            type="button"
            class="menu-item"
            @click="
              copyCombinedConfig();
              close();
            "
          >
            <content-copy-icon :size="18" />
            {{ $t("copyCombinedJSONConfig") }}
          </button>
          <button
            type="button"
            class="menu-item"
            @click="
              exportCombinedConfig();
              close();
            "
          >
            <export-icon :size="18" />
            {{ $t("exportCombinedJSONConfig") }}
          </button>
        </template>
      </AppMenu>

      <!-- Cloud saved configurations (Supabase) -->
      <button
        v-if="isSupabaseEnabled"
        type="button"
        data-tour="cloud"
        class="nav-item"
        :title="$t('cloud.title')"
        @click="openCloudModal"
      >
        <account-outline-icon :size="20" />
        <span class="sr-only lg:not-sr-only">
          {{ cloudUser ? $t("cloud.myConfigs") : $t("cloud.signIn") }}
        </span>
      </button>

      <!-- Key usage statistics -->
      <button
        type="button"
        class="nav-item"
        :title="$t('usage.title')"
        data-testid="usage"
        @click="showUsage = true"
      >
        <chart-bar-icon :size="20" />
        <span class="sr-only lg:not-sr-only">{{ $t("usage.title") }}</span>
      </button>

      <button
        type="button"
        data-tour="replay"
        class="nav-item"
        :title="$t('tutorial.buttonShow')"
        @click="showTutorial = !showTutorial"
      >
        <book-open-variant-icon :size="20" />
        <span class="sr-only lg:not-sr-only">
          {{ $t("tutorial.buttonShow") }}
        </span>
      </button>

      <SettingsMenu class="sm:relative" />
    </nav>

    <main
      class="flex w-full max-w-[1280px] flex-1 flex-col gap-4 px-4 pb-6 pt-5 sm:px-6 sm:pt-6"
    >
      <!-- In line with what is inside the cards: at their edge it would stick out
           past the round corners above and below. -->
      <header class="flex flex-wrap items-center justify-between gap-3 px-5">
        <h1
          class="break-phrases text-[34px] font-bold leading-tight tracking-tight sm:text-3xl"
        >
          {{ $t("keymapTitle") }}
        </h1>
        <!-- Files can be dropped anywhere on the page; this says so. -->
        <p
          class="hidden items-center gap-2 rounded-full border border-dashed border-line-strong px-4 py-1.5 text-sm text-ink-muted sm:flex"
        >
          <cloud-upload-icon :size="18" />
          {{ $t("dragDrop") }}
        </p>
      </header>

      <DeviceConnection
        ref="deviceConnection"
        :configString="configToSerialData"
        @config-read="onSerialConfigRead"
      />

      <div
        class="grid gap-4 xl:grid-cols-[minmax(39rem,1fr)_minmax(0,26rem)] xl:items-stretch"
      >
        <!-- Key Editor -->
        <section class="panel min-w-0">
          <div id="toolbar" class="space-y-3">
            <div class="flex flex-wrap items-end gap-3">
              <label class="flex min-w-[10rem] flex-1 flex-col gap-2">
                <span class="field-label">{{ $t("layoutTitle") }}</span>
                <input
                  v-if="configJsonArray[currentLayoutIndex]"
                  v-model="configJsonArray[currentLayoutIndex].title"
                  type="text"
                  name="title"
                  :placeholder="$t('newLayout')"
                  class="field w-full"
                  @input="updateOutputData"
                />
              </label>
              <fieldset class="min-w-0 basis-full sm:basis-auto">
                <legend class="field-label mb-2">{{ $t("layout") }}</legend>
                <div v-slide class="segmented">
                  <button
                    v-for="(_, i) in 10"
                    :key="i"
                    type="button"
                    class="segment min-w-0 flex-1 !px-0 tabular-nums sm:w-9 sm:flex-none"
                    :aria-pressed="currentLayoutIndex === i"
                    :aria-label="`${$t('layout')} ${i}`"
                    :title="keyMapTitles[i] || undefined"
                    @click="selectLayout(i)"
                  >
                    {{ i }}
                  </button>
                </div>
              </fieldset>
            </div>

            <div class="flex flex-wrap items-center gap-2">
              <button
                type="button"
                name="assign_fn_key"
                class="btn"
                :disabled="!hasActiveKey"
                @click="assignFnKey"
              >
                <function-icon :size="18" />
                {{ $t("assignFnKey") }}
              </button>
              <button
                type="button"
                name="reset_key"
                class="btn"
                :aria-pressed="resetKeyMode"
                @click="resetKey"
              >
                <eraser-icon :size="18" />
                {{ $t("resetKey") }}
              </button>
              <button
                type="button"
                name="reset"
                class="btn btn-danger"
                @click="initializeLayout(true)"
              >
                <restore-icon :size="18" />
                {{ $t("resetLayout") }}
              </button>
            </div>

            <div
              class="relative flex flex-wrap items-center gap-x-3 gap-y-2 rounded-panel bg-surface-subtle p-3"
            >
              <div
                class="flex w-full min-w-0 flex-col gap-2 sm:w-auto sm:flex-row sm:items-center"
              >
                <span class="flex items-center gap-1">
                  <label for="tt-layout" class="field-label whitespace-nowrap">
                    {{ $t("ttLayout") }}
                  </label>
                  <TTHelp />
                </span>
                <!-- An option holds only text: what is chosen is drawn over the
                     select, whose own text is transparent. -->
                <span class="relative block w-full min-w-0 sm:w-52">
                  <select
                    id="tt-layout"
                    v-model="ttLayoutIndex"
                    name="set_tt_layout"
                    class="field w-full !text-transparent"
                  >
                    <option
                      v-for="(_, i) in 10"
                      :key="i"
                      :value="i"
                      class="bg-surface text-ink"
                    >
                      {{ $t("layout") }} {{ i }} : {{ ttLayoutTitle(i) }}
                    </option>
                  </select>
                  <span
                    class="pointer-events-none absolute inset-0 flex items-center gap-2 pl-2 pr-9 text-sm"
                    aria-hidden="true"
                    data-testid="tt-target"
                  >
                    <span
                      class="flex h-6 w-6 shrink-0 items-center justify-center rounded-kbd bg-fill text-xs font-semibold tabular-nums"
                    >
                      {{ ttLayoutIndex }}
                    </span>
                    <span class="truncate">
                      {{ ttLayoutTitle(ttLayoutIndex) }}
                    </span>
                  </span>
                </span>
              </div>
              <ToggleCheckbox
                v-model="isGlobalTTKey"
                :label="$t('isGlobalTTKey')"
                @change="updateOutputData"
              />
              <button
                type="button"
                name="assign_tt_key"
                class="btn sm:ml-auto"
                :disabled="!hasActiveKey"
                @click="assignTTKey"
              >
                <swap-horizontal-icon :size="18" />
                {{ $t("assignTTKey") }}
              </button>
            </div>
          </div>

          <div class="keypad-tray mt-4 flex justify-center">
            <!-- The keys stay spans: as buttons they would be clicked by the
                 Space and Enter that are being assigned to them. -->
            <div
              id="keymap"
              class="keypad keypad-board"
              :class="{ 'keypad-whole': wholeKeypad }"
              tabindex="0"
              @keydown="updateKey($event)"
            >
              <KeypadParts
                v-if="wholeKeypad"
                :layout-title="configJsonArray[currentLayoutIndex]?.title"
              />
              <template
                v-for="{ row, col, key, style } in boardKeys"
                :key="`${row}-${col}`"
              >
                <!-- Only the round knob takes the pointer: the status light is in
                     the corner of its box. -->
                <div
                  v-if="isKnob({ row, col })"
                  class="key-place pointer-events-none"
                  :style="style"
                >
                  <RotaryEncoderEditor
                    :key="rotaryEncoderComponentKey"
                    :configTitles="keyMapTitles"
                    :rotaryEncoder="rotaryEncoder"
                    :currentLayoutIndex="currentLayoutIndex"
                    :macros="combinedConfig.macros"
                    @update-rotary-encoder="updaterotaryEncoder"
                  />
                </div>
                <span
                  v-else
                  class="key-btn key-place"
                  :class="[capClass(row, col), { 'key-btn-active': key.active }]"
                  :style="style"
                  @click="toggleActive(row, col)"
                  @contextmenu="updateKeyInfo($event, row, col)"
                >
                  <Tooltip
                    :tooltip-text="
                      checkSpecialKey(key.keyStroke) ||
                      asciiToEventCode(key.keyStroke) ||
                      '∅'
                    "
                    class="h-full"
                  >
                    <div class="key-label">
                      <div class="truncate">
                        {{ key.keyInfo === " " ? "∅" : key.keyInfo }}
                      </div>
                      <div
                        class="key-sub"
                        :class="checkSpecialFunctionKey(key.keyInfo).color"
                      >
                        {{
                          checkSpecialFunctionKey(key.keyInfo).isSpecialKey
                            ? checkSpecialFunctionKey(key.keyInfo)
                                .specialKeyText
                            : key.keyStroke
                        }}
                      </div>
                    </div>
                  </Tooltip>
                </span>
              </template>
            </div>
          </div>
          <DeviceInfo
            class="mt-3"
            :latest-firmware="firmwareIndex?.stable.latest"
          />
          <div class="mt-3 flex items-start justify-between gap-4">
            <ToggleCheckbox
              v-model="wholeKeypad"
              :label="$t('wholeKeypad')"
              class="h-9"
            />
            <KeypadColors class="min-w-0" />
          </div>
        </section>

        <!-- Beside the keypad the macros take its height and scroll inside. -->
        <div class="min-w-0 xl:relative">
          <MacrosEditor
            :key="macroComponentKey"
            v-model="macroIndex"
            :macros="macros"
            :isSelectingMacro="isSelectingMacro"
            class="xl:absolute xl:inset-0"
            @update-macro="updateMacro"
            @renumber="renumberMacros"
          />
        </div>
      </div>

      <footer
        class="mt-auto flex flex-wrap items-center justify-center gap-x-4 gap-y-1 pt-4 text-sm text-ink-muted"
      >
        <p class="flex items-center gap-1.5">
          Made with
          <heart-icon :size="14" class="text-danger" />
          by
          <a
            href="https://driftking.tw"
            class="font-semibold text-ink-soft hover:text-ink"
          >
            DriftKingTW
          </a>
          <small class="font-bold">(´ ‿｀)</small>
        </p>
        <div class="flex">
          <a
            class="btn-icon"
            href="http://github.com/driftkingtw"
            target="_blank"
            aria-label="GitHub"
          >
            <github-icon :size="20" />
          </a>
          <a
            class="btn-icon"
            href="mailto:driftkingtw@gmail.com"
            aria-label="Email"
          >
            <email-icon :size="20" />
          </a>
        </div>
      </footer>

      <!-- The serial monitor (DeviceConnection) docks here. -->
      <div
        id="dock"
        class="sticky bottom-3 z-20 empty:hidden"
      ></div>
    </main>

    <!-- Drop a config file: covers the page while a file is dragged over it. -->
    <Transition name="fade">
      <div
        v-if="isDragging"
        class="fixed inset-0 z-40 bg-scrim p-4 sm:p-6"
        data-testid="drop-overlay"
        @drop.prevent="uploadFile"
        @dragover.prevent
        @dragleave="dragleave"
      >
        <div
          class="glass pointer-events-none flex h-full flex-col items-center justify-center gap-3 rounded-card border-2 border-dashed border-line-hover text-lg font-semibold"
        >
          <cloud-upload-icon :size="48" />
          {{ $t("dragDrop") }}
        </div>
      </div>
    </Transition>

    <!-- Tutorial: a guided tour over the page itself -->
    <main-tutorial v-model="showTutorial" />

    <!-- Cloud saved configurations (Supabase) -->
    <CloudConfigModal
      v-model:isOpen="showCloudModal"
      :currentConfig="combinedConfig"
      :suggestedName="cloudSuggestedName"
      @load="onCloudConfigLoad"
    />

    <KeyUsageModal
      v-model:isOpen="showUsage"
      @update-firmware="updateFirmware"
    />

    <KeyInfoEditor
      ref="keyInfoEditor"
      v-model="editInfoText"
      :open="isEditingKeyInfo"
      :position="floatingEditor"
      :macros="combinedConfig.macros"
      @save="saveKeyInfo"
      @cancel="resetKeyEditing"
      @assign-macro="assignMacroToKey"
    />

    <Transition name="sheet">
      <div
        v-show="showToast"
        class="pointer-events-none fixed inset-x-4 bottom-6 z-[70] flex justify-center"
        role="status"
      >
        <div
          class="glass-solid flex items-center gap-2.5 rounded-panel px-4 py-3 text-sm font-medium"
        >
          <check-circle-icon
            v-if="toastType === 'success'"
            :size="20"
            class="shrink-0 text-success"
          />
          <alert-circle-icon
            v-else-if="toastType === 'danger'"
            :size="20"
            class="shrink-0 text-danger"
          />
          <alert-icon
            v-else-if="toastType === 'warning'"
            :size="20"
            class="shrink-0 text-warning"
          />
          <information-icon v-else :size="20" class="shrink-0 text-info" />
          <span>{{ toastMessage }}</span>
        </div>
      </div>
    </Transition>
  </div>
</template>
