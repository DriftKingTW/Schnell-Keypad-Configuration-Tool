import { reactive } from "vue";

export interface DeviceInfo {
  /** Null when the firmware is too old to tell (1.1.0 and before). */
  firmware: string | null;
  /** The layout in use on the keypad, not the one shown on the page. */
  layout: number | null;
  title: string;
  /** Whether it counts key usage. Null when the firmware cannot. */
  stats: boolean | null;
}

/** How the keypad is connected to this page. Set by DeviceConnection. */
export const deviceStatus = reactive({
  usb: false,
  network: false,
  ip: "",
  /** Only over USB, once the keypad has answered. */
  info: null as DeviceInfo | null,
});

/** The commands about key usage, each answered with the state after it. */
export type StatsCommand =
  | "READ_STATS"
  | "STATS_ON"
  | "STATS_OFF"
  | "RESET_STATS";

/** Sends one to the keypad on USB, null without an answer. Set by DeviceConnection. */
export const statsLink = {
  ask: async (_command: StatsCommand): Promise<unknown> => null,
};
