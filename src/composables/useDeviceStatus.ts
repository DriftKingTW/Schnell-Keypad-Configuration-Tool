import { reactive } from "vue";

export interface DeviceInfo {
  /** Null when the firmware is too old to tell (1.1.0 and before). */
  firmware: string | null;
  /** The layout in use on the keypad, not the one shown on the page. */
  layout: number | null;
  title: string;
}

/** How the keypad is connected to this page. Set by DeviceConnection. */
export const deviceStatus = reactive({
  usb: false,
  network: false,
  ip: "",
  /** Only over USB, once the keypad has answered. */
  info: null as DeviceInfo | null,
});
