import { reactive } from "vue";

/** How the keypad is connected to this page. Set by DeviceConnection. */
export const deviceStatus = reactive({ usb: false, network: false, ip: "" });
