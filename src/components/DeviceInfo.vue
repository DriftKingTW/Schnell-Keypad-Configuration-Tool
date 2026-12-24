<script setup lang="ts">
// What the keypad on the USB cable tells about itself.
import { computed } from "vue";
import { deviceStatus } from "@/composables/useDeviceStatus";
import { isNewerRelease } from "@/utils/firmwareVersion";

// The last firmware that cannot tell its version.
const LAST_SILENT = "1.1.0";

const props = defineProps<{ latestFirmware?: string }>();

const info = computed(() => deviceStatus.info);
const update = computed(() =>
  props.latestFirmware &&
  info.value &&
  isNewerRelease(props.latestFirmware, info.value.firmware ?? LAST_SILENT)
    ? props.latestFirmware
    : null
);
</script>

<template>
  <dl
    v-if="info"
    class="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm"
    data-testid="device-info"
  >
    <div class="flex flex-wrap items-center gap-x-1.5 gap-y-1">
      <dt class="text-ink-muted">{{ $t("deviceInfo.firmware") }}</dt>
      <dd class="font-medium">
        {{
          info.firmware ?? $t("deviceInfo.orOlder", { version: LAST_SILENT })
        }}
      </dd>
      <dd
        v-if="update"
        class="rounded-full bg-fill px-2 py-0.5 text-xs font-medium"
      >
        {{ $t("deviceInfo.update", { version: update }) }}
      </dd>
      <dd v-if="update && !info.firmware" class="text-ink-muted">
        {{ $t("deviceInfo.updateForMore") }}
      </dd>
    </div>
    <div v-if="info.layout !== null" class="flex min-w-0 items-center gap-1.5">
      <dt class="shrink-0 text-ink-muted">{{ $t("deviceInfo.layout") }}</dt>
      <dd class="flex min-w-0 items-center gap-1.5 font-medium">
        <span
          class="flex h-6 w-6 shrink-0 items-center justify-center rounded-kbd bg-fill text-xs font-semibold tabular-nums"
        >
          {{ info.layout }}
        </span>
        <span class="truncate">{{ info.title }}</span>
      </dd>
    </div>
  </dl>
</template>
