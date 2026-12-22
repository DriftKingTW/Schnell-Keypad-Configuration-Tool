<script setup lang="ts">
// The keypad's screen, dot for dot: what the firmware shows for the way the
// keypad is connected to this page.
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import { deviceStatus } from "@/composables/useDeviceStatus";
import {
  drawOled,
  OLED_HEIGHT,
  OLED_WIDTH,
  type OledContent,
} from "@/utils/oled";

const props = defineProps<{ layoutTitle: string }>();

// In WiFi mode the firmware shows its address and its name in turn.
const showName = ref(false);
const turn = setInterval(() => (showName.value = !showName.value), 5000);

const content = computed<OledContent>(() => {
  const bottom = `@${props.layoutTitle}`;
  const { usb, network, ip } = deviceStatus;
  if (network) {
    // Without an address the keypad is its own access point.
    const joined = ip !== "" && ip !== "0.0.0.0";
    return {
      icon: joined ? "wifi" : "accessPoint",
      top: joined && !showName.value ? ip : "Schnell.local",
      bottom,
    };
  }
  if (usb) return { icon: "power", top: "Plugged in [USB]", bottom };
  // Its battery and Bluetooth cannot be seen from here.
  return { icon: "bluetooth", top: "Not connected", bottom };
});

const canvas = ref<HTMLCanvasElement | null>(null);

const draw = () => {
  const el = canvas.value;
  const glass = el?.parentElement;
  const ctx = el?.getContext("2d");
  if (!el || !glass || !ctx) return;

  // Every dot takes the same whole number of pixels, or the text gets uneven,
  // and at least three, to have a gap beside it. Where that does not (nearly)
  // fill the screen, draw at a multiple of its resolution and let the browser
  // scale that down.
  const fit =
    window.devicePixelRatio *
    Math.min(glass.clientWidth / OLED_WIDTH, glass.clientHeight / OLED_HEIGHT);
  if (fit <= 0) return;
  let scale = 1;
  while (fit * scale < 3 || Math.floor(fit * scale) < fit * scale * 0.9) scale++;
  const ratio = window.devicePixelRatio * scale;
  const cell = Math.floor(fit * scale);
  const dot = cell - 1;
  el.width = OLED_WIDTH * cell;
  el.height = OLED_HEIGHT * cell;
  el.style.width = `${el.width / ratio}px`;
  el.style.height = `${el.height / ratio}px`;

  ctx.fillStyle = "#15181c"; // dots that are off
  for (let y = 0; y < OLED_HEIGHT; y++) {
    for (let x = 0; x < OLED_WIDTH; x++) {
      ctx.fillRect(x * cell, y * cell, dot, dot);
    }
  }
  const lit = drawOled(content.value);
  if (scale > 1) {
    // Scaled down the gaps darken the text: let them glow a little.
    ctx.fillStyle = "#7d8893";
    for (const { x, y } of lit) ctx.fillRect(x * cell, y * cell, cell, cell);
  }
  ctx.fillStyle = "#e3f2ff";
  for (const { x, y } of lit) ctx.fillRect(x * cell, y * cell, dot, dot);
};

const sizes = new ResizeObserver(draw);
onMounted(() => sizes.observe(canvas.value!.parentElement!));
watch(content, draw);
onBeforeUnmount(() => {
  clearInterval(turn);
  sizes.disconnect();
});
</script>

<template>
  <canvas
    ref="canvas"
    class="oled"
    aria-hidden="true"
    :data-text="`${content.icon}|${content.top}|${content.bottom}`"
  ></canvas>
</template>

<style scoped>
.oled {
  position: absolute;
  inset: 0;
  margin: auto;
}
</style>
