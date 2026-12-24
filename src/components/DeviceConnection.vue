<script setup lang="ts">
import {
  ref,
  reactive,
  computed,
  watch,
  watchEffect,
  nextTick,
  onMounted,
} from "vue";
import { useI18n } from "vue-i18n";
import { useStore } from "vuex";
import { key } from "@/store";
import axios from "axios";
import UsbIcon from "icons/Usb.vue";
import MathLogIcon from "icons/MathLog.vue";
import ConnectionIcon from "icons/Connection.vue";
import TrayArrowDownIcon from "icons/TrayArrowDown.vue";
import CloudUploadIcon from "icons/CloudUpload.vue";
import WifiSettingsIcon from "icons/WifiSettings.vue";
import CloseIcon from "icons/Close.vue";
import PowerPlugOffIcon from "icons/PowerPlugOff.vue";
import LanConnectIcon from "icons/LanConnect.vue";
import IpNetworkIcon from "icons/IpNetwork.vue";
import WifiStrength1Icon from "icons/WifiStrength1.vue";
import WifiStrength2Icon from "icons/WifiStrength2.vue";
import WifiStrength3Icon from "icons/WifiStrength3.vue";
import WifiStrength4Icon from "icons/WifiStrength4.vue";
import WifiStrengthAlertOutlineIcon from "icons/WifiStrengthAlertOutline.vue";
import Modal from "@/components/Modal.vue";
import {
  deviceStatus,
  statsLink,
  type DeviceInfo,
} from "@/composables/useDeviceStatus";

const { t } = useI18n();
const store = useStore(key);
const props = defineProps(["configString"]);
const emit = defineEmits(["config-read"]);

const toast = (message: string, type: "success" | "danger") =>
  store.commit("showToast", { message, type });

// Which transport the device panel is currently showing.
const transport = ref<"usb" | "network">("usb");

// ---------------------------------------------------------------------------
// USB / Web Serial
// ---------------------------------------------------------------------------
const serialOutput = ref("");
const port = ref<any | null>(null);
const baudRate = ref(115200);
const isSerialConnected = ref(false);
// Kept so disconnect can tear down the read pipeline before closing the port
// (closing while the reader still holds the lock fails and wedges the port).
let serialReader: any = null;
let readableStreamClosed: Promise<any> | null = null;

const showSerialMonitor = ref(false);
const serialLog = ref<HTMLElement | null>(null);
watch(serialOutput, () => {
  nextTick(() => {
    const el = serialLog.value;
    if (el) el.scrollTop = el.scrollHeight;
  });
});
const clearSerialOutput = () => {
  serialOutput.value = "";
};

const openSerialRequest = async () => {
  try {
    port.value = await navigator.serial.requestPort();
    await port.value.open({ baudRate: baudRate.value });
    isSerialConnected.value = true;
    // The cable was pulled out.
    const opened = port.value;
    opened.addEventListener("disconnect", () => {
      if (port.value === opened) disconnectSerial();
    });
    readSerialData();
    inTurn(() => readDeviceInfo(opened));
  } catch (error) {
    console.error("Error opening serial connection:", error);
    isSerialConnected.value = false;
  }
};

const disconnectSerial = async () => {
  showSerialMonitor.value = false;
  try {
    // Cancel the reader and let the pipe settle so the port's readable is
    // unlocked before we close it, otherwise close() throws and the port
    // stays half-open (breaking the next connection).
    await serialReader?.cancel();
    await readableStreamClosed;
    await port.value?.close();
  } catch (error) {
    console.error("Error closing serial port:", error);
  }
  serialReader = null;
  readableStreamClosed = null;
  port.value = null;
  isSerialConnected.value = false;
  deviceStatus.info = null;
};

// The firmware installer opens the port itself, and cannot while it is in use.
defineExpose({ disconnectSerial });

const readSerialData = async () => {
  const textDecoder = new TextDecoderStream();
  if (port.value && (port.value as any).readable) {
    readableStreamClosed = port.value.readable
      .pipeTo(textDecoder.writable)
      .catch(() => {});
  }
  const reader = textDecoder.readable.getReader();
  serialReader = reader;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      serialOutput.value += value;
      followLayout(value.length);
    }
  } catch (error) {
    // The reader was cancelled during disconnect; nothing to handle.
  } finally {
    reader.releaseLock();
  }
};

// The keypad takes everything it receives within a second for one command, so
// they go one by one: each waits for the answer to the one before, or for
// COMMAND_GAP after one that has no answer.
const COMMAND_GAP = 1500;
let lastTurn: Promise<unknown> = Promise.resolve();
let quietUntil = 0;
const inTurn = <T,>(task: () => Promise<T>): Promise<T> => {
  const turn = lastTurn.then(async () => {
    const wait = quietUntil - Date.now();
    if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
    return task();
  });
  lastTurn = turn.catch(() => {});
  return turn;
};

const OLD_DEVICE: DeviceInfo = {
  firmware: null,
  layout: null,
  title: "",
  stats: null,
};

// Resolves to null when there was no usable answer.
const askDeviceInfo = async (opened: any): Promise<DeviceInfo | null> => {
  const start = serialOutput.value.length;
  if (!(await sendSerial("READ_INFO"))) return null;
  const deadline = Date.now() + 2500;
  while (port.value === opened && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    const reply = serialOutput.value.slice(start);
    // Firmware 1.1.0 takes it for a broken config, and ignores it.
    if (/READ_INFO\s+JSON overflowed or empty/.test(reply)) return OLD_DEVICE;
    const json = /<<<INFO_BEGIN>>>\s*(\{.*\})\s*<<<INFO_END>>>/.exec(reply);
    if (!json) continue;
    try {
      const { firmware, layout, title, stats } = JSON.parse(json[1]);
      return { firmware, layout, title, stats: stats ?? null };
    } catch {
      return null; // Mixed up with other output.
    }
  }
  return null;
};

// Asked once, on connecting: the keys do not respond while the keypad listens.
// Firmware before 1.1.0 does not answer at all.
const readDeviceInfo = async (opened: any) => {
  const info =
    (await askDeviceInfo(opened)) ??
    (port.value === opened ? await askDeviceInfo(opened) : null);
  if (port.value === opened) deviceStatus.info = { ...(info ?? OLD_DEVICE) };
};

// The keypad logs each change of layout. Looks at what was just received, and a
// bit before it for a line that came in two parts.
const followLayout = (received: number) => {
  if (!deviceStatus.info?.firmware) return;
  const line = [
    ...serialOutput.value
      .slice(-(received + 200))
      .matchAll(/Key layout (\d+) loaded: (.*?)\r?\n/g),
  ].pop();
  if (!line) return;
  deviceStatus.info.layout = Number(line[1]);
  deviceStatus.info.title = line[2];
};

const updateConfigViaSerial = () => inTurn(sendConfig);
const sendConfig = async () => {
  if (port.value && port.value.writable) {
    const writer = port.value.writable.getWriter();
    try {
      await writer.write(new TextEncoder().encode(props.configString));
      quietUntil = Date.now() + COMMAND_GAP;
      toast(t("deviceUploadSuccess"), "success");
    } catch (error: any) {
      toast(`${t("deviceUploadError")}: ${error.message}`, "danger");
    } finally {
      writer.releaseLock();
    }
  }
};

// Ask the device to dump its keyconfig.json and emit the JSON between the
// <<<CONFIG_BEGIN>>> / <<<CONFIG_END>>> markers.
const readConfigViaSerial = () => inTurn(askConfig);
const askConfig = async () => {
  if (!port.value || !port.value.writable) return;
  const begin = "<<<CONFIG_BEGIN>>>";
  const end = "<<<CONFIG_END>>>";
  const searchStart = serialOutput.value.length;

  const writer = port.value.writable.getWriter();
  try {
    await writer.write(new TextEncoder().encode("READ_CONFIG"));
  } catch (error: any) {
    writer.releaseLock();
    toast(`${t("deviceReadError")}: ${error.message}`, "danger");
    return;
  }
  writer.releaseLock();

  const deadline = Date.now() + 5000;
  while (Date.now() < deadline) {
    const buf = serialOutput.value;
    const b = buf.indexOf(begin, searchStart);
    const e = b !== -1 ? buf.indexOf(end, b + begin.length) : -1;
    if (b !== -1 && e !== -1) {
      const between = buf.slice(b + begin.length, e);
      const open = between.indexOf("{");
      const close = between.lastIndexOf("}");
      if (open !== -1 && close > open) {
        emit("config-read", between.slice(open, close + 1));
        toast(t("deviceReadSuccess"), "success");
      } else {
        toast(t("deviceReadError"), "danger");
      }
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  toast(t("deviceReadError"), "danger");
};

const writeSerial = (data: string): Promise<boolean> =>
  inTurn(async () => {
    const sent = await sendSerial(data);
    quietUntil = Date.now() + COMMAND_GAP;
    return sent;
  });

const sendSerial = async (data: string): Promise<boolean> => {
  if (!port.value || !port.value.writable) return false;
  const writer = port.value.writable.getWriter();
  try {
    await writer.write(new TextEncoder().encode(data));
    return true;
  } catch (error) {
    console.error("Error sending serial data:", error);
    return false;
  } finally {
    writer.releaseLock();
  }
};

const requestJsonViaSerial = (
  command: string,
  begin: string,
  end: string,
  timeoutMs: number
): Promise<any | null> =>
  inTurn(() => askJson(command, begin, end, timeoutMs));
const askJson = async (
  command: string,
  begin: string,
  end: string,
  timeoutMs: number
): Promise<any | null> => {
  const searchStart = serialOutput.value.length;
  const opened = port.value;
  if (!(await sendSerial(command))) return null;
  const deadline = Date.now() + timeoutMs;
  while (port.value === opened && Date.now() < deadline) {
    const buf = serialOutput.value;
    const b = buf.indexOf(begin, searchStart);
    const e = b !== -1 ? buf.indexOf(end, b + begin.length) : -1;
    if (b !== -1 && e !== -1) {
      const between = buf.slice(b + begin.length, e);
      const open = between.indexOf("{");
      const close = between.lastIndexOf("}");
      if (open === -1 || close <= open) return null;
      try {
        return JSON.parse(between.slice(open, close + 1));
      } catch {
        return null;
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  return null;
};

// Other output can end up in the middle of an answer: then ask for the state
// again, which the command has already changed.
statsLink.ask = async (command) => {
  const ask = (text: string) =>
    requestJsonViaSerial(text, "<<<STATS_BEGIN>>>", "<<<STATS_END>>>", 4000);
  return (await ask(command)) ?? (await ask("READ_STATS"));
};

// ---------------------------------------------------------------------------
// WiFi configuration (USB only)
// ---------------------------------------------------------------------------
const showWifiModal = ref(false);
const wifiSsid = ref("");
const wifiPassword = ref("");
const wifiNetworks = ref<{ ssid: string; rssi: number }[]>([]);
const scanningWifi = ref(false);
const wifiBusy = ref(false);

const scanWifiViaSerial = async () => {
  if (scanningWifi.value) return;
  scanningWifi.value = true;
  try {
    const res = await requestJsonViaSerial(
      "SCAN_WIFI",
      "<<<WIFISCAN_BEGIN>>>",
      "<<<WIFISCAN_END>>>",
      10000
    );
    if (!res) return;
    const seen = new Set<string>();
    wifiNetworks.value = (res.networks ?? [])
      .sort((a: any, b: any) => b.rssi - a.rssi)
      .filter((n: any) => {
        if (!n.ssid || seen.has(n.ssid)) return false;
        seen.add(n.ssid);
        return true;
      });
  } finally {
    scanningWifi.value = false;
  }
};

const openWifiModal = async () => {
  wifiPassword.value = "";
  showWifiModal.value = true;
  wifiBusy.value = true;
  try {
    const res = await requestJsonViaSerial(
      "READ_WIFI",
      "<<<WIFI_BEGIN>>>",
      "<<<WIFI_END>>>",
      5000
    );
    if (res) wifiSsid.value = res.ssid ?? "";
    await scanWifiViaSerial();
  } finally {
    wifiBusy.value = false;
  }
};

const updateWifiViaSerial = async () => {
  if (!wifiSsid.value) return;
  const payload = JSON.stringify({
    ssid: wifiSsid.value,
    password: wifiPassword.value,
  });
  if (await writeSerial("WRITE_WIFI" + payload)) {
    showWifiModal.value = false;
  }
};

// ---------------------------------------------------------------------------
// Network / HTTP
// ---------------------------------------------------------------------------
const keyboardUrl = ref("http://schnell.local");
const isNetworkConnected = ref(false);
const networkInfo = reactive({
  apIP: "",
  gatewayIP: "",
  ip: "",
  mac: "",
  password: "",
  rssi: -100,
  ssid: "",
  subnetMask: "",
});

// Ping the device for its network status. `silent` skips the error toast so the
// mount-time auto-detect stays quiet when no device is reachable.
const checkNetwork = async (silent = false) => {
  try {
    isNetworkConnected.value = false;
    const response = await fetch(`${keyboardUrl.value}/api/network`);
    const data = await response.json();
    if (response.status === 200) isNetworkConnected.value = true;
    networkInfo.ip = data.wifi.ip;
    networkInfo.ssid = data.wifi.ssid;
    networkInfo.password = data.wifi.password;
    networkInfo.mac = data.wifi.mac;
    networkInfo.rssi = data.wifi.rssi;
    networkInfo.gatewayIP = data.wifi.gatewayIP;
    networkInfo.subnetMask = data.wifi.subnetMask;
    networkInfo.apIP = data.wifi.apIp;
    if (isNetworkConnected.value) transport.value = "network";
  } catch (error: any) {
    if (!silent) toast(`${t("deviceConnectError")}: ${error.message}`, "danger");
  }
};

const disconnectNetwork = () => {
  isNetworkConnected.value = false;
  networkInfo.ip = "";
  networkInfo.rssi = -100;
};

const readConfigViaHttp = async () => {
  try {
    const response = await axios.get(
      `${keyboardUrl.value}/api/config?type=keyconfig`
    );
    emit("config-read", JSON.stringify(response.data.config));
    toast(t("deviceReadSuccess"), "success");
  } catch (error: any) {
    toast(`${t("deviceReadError")}: ${error.message}`, "danger");
  }
};

const uploadConfigViaHttp = async () => {
  try {
    await axios.put(
      `${keyboardUrl.value}/api/config?type=keyconfig`,
      JSON.parse(props.configString)
    );
    toast(t("deviceUploadSuccess"), "success");
  } catch (error: any) {
    toast(`${t("deviceUploadError")}: ${error.message}`, "danger");
  }
};

// ---------------------------------------------------------------------------
// Unified connection + actions (dispatch by active transport)
// ---------------------------------------------------------------------------
const connected = computed(() =>
  transport.value === "usb" ? isSerialConnected.value : isNetworkConnected.value
);

// For the picture of the keypad.
watchEffect(() => {
  deviceStatus.usb = isSerialConnected.value;
  deviceStatus.network = isNetworkConnected.value;
  deviceStatus.ip = networkInfo.ip;
});

const connect = () => {
  if (transport.value === "usb") openSerialRequest();
  else checkNetwork();
};

const disconnect = () => {
  if (transport.value === "usb") disconnectSerial();
  else disconnectNetwork();
};

// Shared confirmation dialog for read / upload.
const confirmOpen = ref(false);
const confirmMessage = ref("");
let confirmAction: (() => void) | null = null;
const askConfirm = (message: string, action: () => void) => {
  confirmMessage.value = message;
  confirmAction = action;
  confirmOpen.value = true;
};
const onConfirm = () => {
  const action = confirmAction;
  confirmAction = null;
  if (action) action();
};

const readConfig = () => {
  askConfirm(t("confirmReadFromDevice"), () =>
    transport.value === "usb" ? readConfigViaSerial() : readConfigViaHttp()
  );
};
const uploadConfig = () => {
  askConfirm(t("confirmUploadToDevice"), () =>
    transport.value === "usb" ? updateConfigViaSerial() : uploadConfigViaHttp()
  );
};

// Auto-detect a device on the network at load, without nagging if none is found.
onMounted(() => checkNetwork(true));
</script>

<template>
  <section class="panel flex flex-wrap items-center gap-3 !py-3.5">
    <!-- Transport switch -->
    <div v-slide data-tour="transport" class="segmented">
      <button
        type="button"
        class="segment min-w-[6rem]"
        :aria-pressed="transport === 'usb'"
        @click="transport = 'usb'"
      >
        <usb-icon :size="18" />
        {{ $t("transportUsb") }}
      </button>
      <button
        type="button"
        class="segment min-w-[6rem]"
        :aria-pressed="transport === 'network'"
        @click="transport = 'network'"
      >
        <lan-connect-icon :size="18" />
        {{ $t("transportNetwork") }}
      </button>
    </div>

    <!-- Connection controls (before connect) -->
    <div
      v-if="!connected"
      data-tour="connect"
      class="flex min-w-0 flex-wrap items-center gap-3 sm:ml-auto"
    >
      <label v-if="transport === 'usb'" class="flex items-center gap-2">
        <span class="field-label">{{ $t("baudRate") }}</span>
        <select v-model="baudRate" class="field">
          <option value="9600">9600</option>
          <option value="19200">19200</option>
          <option value="38400">38400</option>
          <option value="57600">57600</option>
          <option value="115200">115200</option>
        </select>
      </label>
      <input
        v-else
        v-model="keyboardUrl"
        type="text"
        class="field w-56"
        placeholder="Ex: http://schnell.local"
      />
      <button type="button" class="btn-primary" @click="connect">
        <connection-icon :size="18" />
        {{ $t("connect") }}
      </button>
    </div>

    <!-- Status and actions (after connect) -->
    <template v-else>
      <span class="flex items-center gap-1.5 text-sm text-ink-soft">
        <span class="mr-0.5 h-2 w-2 rounded-full bg-success"></span>
        {{ $t("connected") }}
        <template v-if="transport === 'network'">
          <ip-network-icon :size="18" class="ml-1.5" />
          {{ networkInfo.ip || "—" }}
          <wifi-strength4-icon v-if="networkInfo.rssi > -55" :size="18" />
          <wifi-strength3-icon v-else-if="networkInfo.rssi > -70" :size="18" />
          <wifi-strength2-icon v-else-if="networkInfo.rssi > -80" :size="18" />
          <wifi-strength1-icon v-else-if="networkInfo.rssi > -90" :size="18" />
          <wifi-strength-alert-outline-icon v-else :size="18" />
        </template>
      </span>

      <div
        data-tour="connect"
        class="flex flex-wrap items-center gap-2 sm:ml-auto"
      >
        <button type="button" class="btn" @click="readConfig">
          <tray-arrow-down-icon :size="18" />
          {{ $t("readKeyConfigFromDevice") }}
        </button>
        <button type="button" class="btn-primary" @click="uploadConfig">
          <cloud-upload-icon :size="18" />
          {{ $t("uploadKeyConfigToDevice") }}
        </button>
        <template v-if="transport === 'usb'">
          <button type="button" class="btn" @click="openWifiModal">
            <wifi-settings-icon :size="18" />
            {{ $t("configureWifi") }}
          </button>
          <button
            type="button"
            class="btn"
            :title="$t('toggleSerialMonitor')"
            :aria-pressed="showSerialMonitor"
            @click="showSerialMonitor = !showSerialMonitor"
          >
            <math-log-icon :size="18" />
            {{ $t("serialMonitor") }}
          </button>
        </template>
        <button type="button" class="btn btn-danger" @click="disconnect">
          <power-plug-off-icon :size="18" />
          {{ $t("disconnect") }}
        </button>
      </div>
    </template>

    <!-- Serial monitor: docked to the bottom of the page (App.vue) -->
    <Teleport defer to="#dock">
      <Transition name="sheet">
        <div
          v-if="showSerialMonitor"
          class="glass overflow-hidden rounded-card"
          data-testid="serial-monitor"
        >
          <div class="flex items-center justify-between py-2 pl-5 pr-3">
            <span class="flex items-center gap-2 text-sm font-semibold">
              <math-log-icon :size="18" />
              {{ $t("serialMonitor") }}
            </span>
            <div class="flex items-center gap-1">
              <button
                type="button"
                class="rounded-full px-3 py-1.5 text-sm text-ink-soft hover:bg-glass-active hover:text-ink"
                @click="clearSerialOutput"
              >
                {{ $t("clearLog") }}
              </button>
              <button
                type="button"
                class="btn-icon"
                :aria-label="$t('close')"
                @click="showSerialMonitor = false"
              >
                <close-icon :size="18" />
              </button>
            </div>
          </div>
          <div
            ref="serialLog"
            class="h-56 overflow-auto whitespace-pre-wrap border-t border-line px-5 py-3 font-mono text-[13px] leading-relaxed text-ink-soft"
          >
            {{ serialOutput }}
          </div>
        </div>
      </Transition>
    </Teleport>

    <Modal
      v-model:isOpen="confirmOpen"
      :title="$t('confirmTitle')"
      @confirm="onConfirm"
    >
      <template #body>
        <p class="text-sm text-ink-soft">{{ confirmMessage }}</p>
      </template>
    </Modal>

    <Modal v-model:isOpen="showWifiModal" :title="$t('configureWifi')">
      <template #body>
        <div class="flex flex-col gap-4">
          <div class="flex flex-col gap-2">
            <div class="flex items-center justify-between">
              <label for="wifi-network" class="field-label">
                {{ $t("wifiScannedNetworks") }}
              </label>
              <button
                type="button"
                class="text-sm font-medium text-accent hover:underline disabled:no-underline disabled:opacity-50"
                :disabled="wifiBusy || scanningWifi"
                @click="scanWifiViaSerial"
              >
                {{ scanningWifi ? $t("wifiScanning") : $t("wifiRescan") }}
              </button>
            </div>
            <select
              id="wifi-network"
              class="field w-full"
              :value="wifiSsid"
              :disabled="scanningWifi || wifiNetworks.length === 0"
              @change="wifiSsid = ($event.target as HTMLSelectElement).value"
            >
              <option value="" disabled>{{ $t("wifiSelectNetwork") }}</option>
              <option
                v-for="net in wifiNetworks"
                :key="net.ssid"
                :value="net.ssid"
              >
                {{ net.ssid }}
              </option>
            </select>
          </div>
          <label class="flex flex-col gap-2">
            <span class="field-label">{{ $t("wifiSsid") }}</span>
            <input
              v-model="wifiSsid"
              type="text"
              class="field w-full"
              autocomplete="off"
            />
          </label>
          <label class="flex flex-col gap-2">
            <span class="field-label">{{ $t("wifiPassword") }}</span>
            <input
              v-model="wifiPassword"
              type="password"
              class="field w-full"
              autocomplete="off"
            />
          </label>
          <p class="text-xs text-ink-muted">{{ $t("wifiConfigHint") }}</p>
        </div>
      </template>
      <template #footer>
        <button type="button" class="btn" @click="showWifiModal = false">
          {{ $t("cancel") }}
        </button>
        <button
          type="button"
          class="btn-primary"
          :disabled="wifiBusy || scanningWifi || !wifiSsid"
          @click="updateWifiViaSerial"
        >
          {{ $t("confirm") }}
        </button>
      </template>
    </Modal>
  </section>
</template>
