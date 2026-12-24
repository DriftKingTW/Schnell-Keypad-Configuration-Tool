<script setup lang="ts">
import { computed, reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useStore } from "vuex";
import { key } from "@/store";
import { deviceStatus } from "@/composables/useDeviceStatus";
import { UsageError, useKeyUsage } from "@/composables/useKeyUsage";
import {
  isEmpty,
  isModifier,
  rank,
  shortcutKey,
  total,
  usageRows,
} from "@/utils/keyUsage";
import RefreshIcon from "icons/Refresh.vue";
import Modal from "@/components/Modal.vue";
import ShortcutName from "@/components/ShortcutName.vue";
import ToggleCheckbox from "@/components/ToggleCheckbox.vue";
import UsageKeypad from "@/components/UsageKeypad.vue";
import UsagePrivacy from "@/components/UsagePrivacy.vue";
import UsageYear from "@/components/UsageYear.vue";

const props = defineProps<{ isOpen: boolean }>();
const emit = defineEmits<{
  (e: "update:isOpen", value: boolean): void;
  (e: "update-firmware"): void;
}>();

const { t, locale } = useI18n();
const store = useStore(key);
const usage = useKeyUsage();
const { usageData, usageConsent, syncOn, syncedHere, user } = usage;

const TABS = ["stats", "year", "data"] as const;
const tab = ref<(typeof TABS)[number]>("stats");

// Until something is there to show, the dialog is the explanation and the
// button to turn it on.
const started = computed(() => usageConsent.value || !isEmpty(usageData.value));

// --- Actions -----------------------------------------------------------------

const toast = (message: string, type: "success" | "danger") =>
  store.commit("showToast", { message, type });

const busy = ref(false);
const run = async (action: () => Promise<void>, done?: string) => {
  if (busy.value) return;
  busy.value = true;
  try {
    await action();
    if (done) toast(t(`usage.done.${done}`), "success");
  } catch (e) {
    const reason = e instanceof UsageError ? e.reason : "other";
    toast(t(`usage.errors.${reason}`), "danger");
  } finally {
    busy.value = false;
  }
};

const confirm = reactive({ open: false, messages: [] as string[], button: "" });
let confirmed: (() => void) | null = null;
const askConfirm = (
  messages: string[],
  button: string,
  action: () => void
) => {
  Object.assign(confirm, { open: true, messages, button });
  confirmed = action;
};

const connected = computed(() => deviceStatus.usb && !!deviceStatus.info);
const counting = computed(() => deviceStatus.info?.stats === true);
/** Why the keypad cannot be turned on now. */
const obstacle = computed(() => {
  if (!connected.value) return "needUsb";
  return deviceStatus.info?.stats === null ? "needUpdate" : null;
});

const turnOff = () =>
  askConfirm(
    [t(usageConsent.value ? "usage.confirmOff" : "usage.confirmOffOnly")],
    t("usage.turnOff"),
    () => run(usage.turnOff, "off")
  );
const deleteAll = () =>
  askConfirm(
    [
      t("usage.confirmDelete"),
      t(
        counting.value
          ? "usage.confirmDeleteKeypad"
          : "usage.confirmDeleteNoKeypad"
      ),
    ],
    t("usage.deleteAll"),
    () => run(usage.deleteAll, "deleted")
  );
const toggleSync = (on: boolean) =>
  on
    ? run(usage.startSync, "cloudOn")
    : askConfirm([t("usage.confirmCloudOff")], t("usage.turnOff"), () =>
        run(usage.stopSync, "cloudOff")
      );

const exportData = () => {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(usageData.value)], { type: "application/json" })
  );
  const link = document.createElement("a");
  link.href = url;
  link.download = "schnell-key-usage.json";
  link.click();
  URL.revokeObjectURL(url);
};
const fileInput = ref<HTMLInputElement | null>(null);
const importFile = async (event: Event) => {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file)
    await run(async () => usage.importData(await file.text()), "imported");
  input.value = "";
};

watch(
  () => props.isOpen,
  (open) => {
    if (!open) return;
    tab.value = "stats";
    if (usageConsent.value && counting.value) run(usage.readKeypad);
  }
);

// --- Statistics --------------------------------------------------------------

const rows = computed(() => usageRows(usageData.value));
const months = computed(() =>
  [...new Set(rows.value.map((row) => row.month))].sort().reverse()
);
const years = computed(() => [
  ...new Set(months.value.map((month) => month.slice(0, 4))),
]);
const layouts = computed(() =>
  rank(rows.value, (row) => row.layout).sort(
    (a, b) => a.top.layoutIndex - b.top.layoutIndex
  )
);

// "" is everything, "2026" a year, "2026-12" a month.
const period = ref("");
const layout = ref("");
const year = ref("");
watch(
  [months, layouts],
  () => {
    if (!months.value.some((month) => month.startsWith(period.value)))
      period.value = "";
    if (!layouts.value.some(({ key }) => key === layout.value))
      layout.value = "";
    if (!years.value.includes(year.value)) year.value = years.value[0] ?? "";
  },
  { immediate: true }
);

const shown = computed(() =>
  rows.value.filter(
    (row) =>
      row.month.startsWith(period.value) &&
      (!layout.value || row.layout === layout.value)
  )
);
const turns = computed(() =>
  total(shown.value.filter((row) => row.kind === "turn"))
);
const presses = computed(() => total(shown.value) - turns.value);
const everything = computed(() => rank(shown.value, shortcutKey));
const ranking = computed(() =>
  everything.value
    .filter(({ top }) => top.kind !== "turn" && !isModifier(top))
    .slice(0, 10)
);
const overflow = computed(() =>
  Object.values(usageData.value.runs).reduce((n, run) => n + run.overflow, 0)
);

const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00`).toLocaleDateString(locale.value, {
    year: "numeric",
    month: "long",
  });
</script>

<template>
  <Modal
    :isOpen="isOpen"
    :title="$t('usage.title')"
    :width="started ? 'sm:max-w-3xl' : 'sm:max-w-lg'"
    hideFooter
    @update:isOpen="emit('update:isOpen', $event)"
  >
    <template #body>
      <input
        ref="fileInput"
        type="file"
        accept="application/json,.json"
        class="hidden"
        data-testid="usage-file"
        @change="importFile"
      />

      <!-- Off: what it is, before anything is counted or read -->
      <div v-if="!started" class="space-y-5" data-testid="usage-intro">
        <p class="text-sm leading-relaxed">{{ $t("usage.intro") }}</p>
        <UsagePrivacy class="rounded-panel bg-surface-subtle p-4" />
        <div
          v-if="obstacle || counting"
          class="flex flex-wrap items-center justify-between gap-3 text-sm font-medium"
          role="status"
        >
          <span class="min-w-0 flex-1 basis-60">
            {{ $t(obstacle ? `usage.${obstacle}` : "usage.already") }}
          </span>
          <button
            v-if="obstacle === 'needUpdate'"
            type="button"
            class="btn"
            @click="emit('update-firmware')"
          >
            {{ $t("usage.updateFirmware") }}
          </button>
        </div>
        <div class="flex flex-wrap justify-end gap-2">
          <button
            type="button"
            class="btn mr-auto"
            :disabled="busy"
            @click="fileInput?.click()"
          >
            {{ $t("usage.import") }}
          </button>
          <template v-if="counting">
            <button
              type="button"
              class="btn btn-danger"
              :disabled="busy"
              @click="turnOff"
            >
              {{ $t("usage.turnOff") }}
            </button>
            <button
              type="button"
              class="btn-primary"
              :disabled="busy"
              @click="run(usage.showHere, 'read')"
            >
              {{ $t("usage.showHere") }}
            </button>
          </template>
          <button
            v-else
            type="button"
            class="btn-primary"
            :disabled="busy || !!obstacle"
            @click="run(usage.turnOn, 'on')"
          >
            {{ busy ? $t("usage.working") : $t("usage.turnOn") }}
          </button>
        </div>
      </div>

      <div v-else class="space-y-5">
        <div class="flex items-center justify-between gap-2">
          <div v-slide class="segmented min-w-0">
            <button
              v-for="name in TABS"
              :key="name"
              type="button"
              class="segment"
              :aria-pressed="tab === name"
              @click="tab = name"
            >
              {{ $t(`usage.tabs.${name}`) }}
            </button>
          </div>
          <button
            v-if="usageConsent && counting"
            type="button"
            class="btn-icon"
            :title="$t('usage.refresh')"
            :aria-label="$t('usage.refresh')"
            :disabled="busy"
            @click="run(usage.readKeypad, 'read')"
          >
            <refresh-icon :size="20" :class="{ 'animate-spin': busy }" />
          </button>
        </div>

        <!-- The keypad section of the last tab says the same -->
        <div
          v-if="obstacle === 'needUpdate' && tab !== 'data'"
          class="flex flex-wrap items-center justify-between gap-3 rounded-panel bg-surface-subtle px-4 py-3 text-sm"
          role="status"
        >
          <span class="min-w-0 flex-1 basis-60">
            {{ $t("usage.needUpdate") }}
          </span>
          <button type="button" class="btn" @click="emit('update-firmware')">
            {{ $t("usage.updateFirmware") }}
          </button>
        </div>

        <!-- Turned off by a firmware update -->
        <div
          v-if="usageConsent && connected && !counting && !obstacle"
          class="flex flex-wrap items-center justify-between gap-3 rounded-panel bg-surface-subtle px-4 py-3 text-sm"
          role="status"
        >
          <span class="min-w-0 flex-1 basis-60">{{ $t("usage.wentOff") }}</span>
          <button
            type="button"
            class="btn-primary"
            :disabled="busy"
            @click="run(usage.turnOn, 'on')"
          >
            {{ $t("usage.turnOn") }}
          </button>
        </div>

        <p
          v-if="tab !== 'data' && !rows.length"
          class="py-10 text-center text-sm text-ink-muted"
        >
          {{ $t("usage.empty") }}
        </p>

        <template v-else-if="tab === 'stats'">
          <div class="flex flex-wrap gap-x-5 gap-y-3">
            <label class="flex min-w-0 items-center gap-2">
              <span class="field-label shrink-0">{{ $t("usage.period") }}</span>
              <select v-model="period" class="field min-w-0">
                <option value="">{{ $t("usage.allTime") }}</option>
                <template v-for="y in years" :key="y">
                  <option :value="y">
                    {{ $t("usage.wholeYear", { year: y }) }}
                  </option>
                  <option
                    v-for="month in months.filter((m) => m.startsWith(y))"
                    :key="month"
                    :value="month"
                  >
                    {{ monthLabel(month) }}
                  </option>
                </template>
              </select>
            </label>
            <label class="flex min-w-0 items-center gap-2">
              <span class="field-label shrink-0">{{ $t("usage.layout") }}</span>
              <select v-model="layout" class="field min-w-0">
                <option value="">{{ $t("usage.allLayouts") }}</option>
                <option
                  v-for="item in layouts"
                  :key="item.key"
                  :value="item.key"
                >
                  {{ item.top.layoutIndex }} ·
                  {{ item.top.layoutTitle || $t("usage.untitled") }}
                </option>
              </select>
            </label>
          </div>

          <p
            v-if="!shown.length"
            class="py-10 text-center text-sm text-ink-muted"
          >
            {{ $t("usage.emptyFilter") }}
          </p>
          <template v-else>
            <dl class="flex gap-10">
              <div data-testid="usage-presses">
                <dt class="text-sm text-ink-muted">
                  {{ $t("usage.presses") }}
                </dt>
                <dd class="text-3xl font-semibold tracking-tight">
                  {{ presses.toLocaleString() }}
                </dd>
              </div>
              <div v-if="turns">
                <dt class="text-sm text-ink-muted">{{ $t("usage.turns") }}</dt>
                <dd class="text-3xl font-semibold tracking-tight">
                  {{ turns.toLocaleString() }}
                </dd>
              </div>
            </dl>

            <section>
              <h3 class="text-sm font-semibold">{{ $t("usage.heatmap") }}</h3>
              <p class="mb-3 mt-0.5 text-sm text-ink-muted">
                <span class="dark:hidden">{{ $t("usage.heatmapHint") }}</span>
                <span class="hidden dark:inline">
                  {{ $t("usage.heatmapHintDark") }}
                </span>
              </p>
              <UsageKeypad :rows="shown" />
            </section>

            <section v-if="ranking.length">
              <h3 class="text-sm font-semibold">{{ $t("usage.ranking") }}</h3>
              <p class="mt-0.5 text-sm text-ink-muted">
                {{ $t("usage.rankingHint") }}
              </p>
              <ol class="mt-3 space-y-1.5 text-sm" data-testid="usage-ranking">
                <li
                  v-for="item in ranking"
                  :key="item.key"
                  class="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-center gap-3"
                >
                  <ShortcutName :row="item.top" />
                  <span class="flex items-center gap-2">
                    <span
                      class="h-4 min-w-[2px] rounded-r bg-accent"
                      :style="{
                        width: `calc((100% - 4rem) * ${
                          item.count / ranking[0].count
                        })`,
                      }"
                    ></span>
                    <span class="tabular-nums">
                      {{ item.count.toLocaleString() }}
                    </span>
                  </span>
                </li>
              </ol>
            </section>

            <details class="text-sm">
              <summary class="cursor-pointer font-medium">
                {{ $t("usage.table") }}
              </summary>
              <table class="mt-3 w-full text-left" data-testid="usage-table">
                <thead class="text-ink-muted">
                  <tr class="border-b border-line">
                    <th class="py-1.5 font-normal">
                      {{ $t("usage.shortcut") }}
                    </th>
                    <th class="py-1.5 text-right font-normal">
                      {{ $t("usage.count") }}
                    </th>
                  </tr>
                </thead>
                <tbody>
                  <tr
                    v-for="item in everything"
                    :key="item.key"
                    class="border-b border-line-subtle"
                  >
                    <td class="max-w-0 py-1.5 pr-3">
                      <ShortcutName :row="item.top" />
                    </td>
                    <td class="w-24 py-1.5 text-right tabular-nums">
                      {{ item.count.toLocaleString() }}
                    </td>
                  </tr>
                </tbody>
              </table>
            </details>
          </template>
          <p class="text-xs leading-relaxed text-ink-muted">
            {{ $t("usage.monthNote") }}
            <template v-if="overflow">
              {{ $t("usage.overflow", { n: overflow.toLocaleString() }) }}
            </template>
          </p>
        </template>

        <template v-else-if="tab === 'year'">
          <label v-if="years.length > 1" class="flex items-center gap-2">
            <span class="field-label">{{ $t("usage.period") }}</span>
            <select v-model="year" class="field">
              <option v-for="y in years" :key="y" :value="y">{{ y }}</option>
            </select>
          </label>
          <UsageYear :rows="rows" :year="year" />
        </template>

        <div v-else class="space-y-6" data-testid="usage-data">
          <section class="space-y-3">
            <h3 class="text-sm font-semibold">{{ $t("usage.keypad") }}</h3>
            <div class="flex flex-wrap items-center justify-between gap-3">
              <p class="min-w-0 flex-1 basis-60 text-sm text-ink-soft">
                {{
                  $t(
                    obstacle
                      ? `usage.${obstacle}`
                      : counting
                      ? "usage.counting"
                      : "usage.notCounting"
                  )
                }}
              </p>
              <button
                v-if="obstacle === 'needUpdate'"
                type="button"
                class="btn"
                @click="emit('update-firmware')"
              >
                {{ $t("usage.updateFirmware") }}
              </button>
              <button
                v-if="counting"
                type="button"
                class="btn btn-danger"
                :disabled="busy"
                @click="turnOff"
              >
                {{ $t("usage.turnOff") }}
              </button>
              <button
                v-if="!usageConsent && counting"
                type="button"
                class="btn"
                :disabled="busy"
                @click="run(usage.showHere, 'read')"
              >
                {{ $t("usage.showHere") }}
              </button>
              <button
                v-if="!usageConsent && !obstacle && !counting"
                type="button"
                class="btn"
                :disabled="busy"
                @click="run(usage.turnOn, 'on')"
              >
                {{ $t("usage.turnOn") }}
              </button>
            </div>
          </section>

          <section class="space-y-3">
            <h3 class="text-sm font-semibold">{{ $t("usage.browser") }}</h3>
            <div class="flex flex-wrap gap-2">
              <button
                type="button"
                class="btn"
                :disabled="!rows.length"
                @click="exportData"
              >
                {{ $t("usage.export") }}
              </button>
              <button
                type="button"
                class="btn"
                :disabled="busy"
                @click="fileInput?.click()"
              >
                {{ $t("usage.import") }}
              </button>
              <button
                type="button"
                class="btn btn-danger"
                :disabled="busy"
                @click="deleteAll"
              >
                {{ $t("usage.deleteAll") }}
              </button>
            </div>
          </section>

          <section
            v-if="usage.isSupabaseEnabled"
            class="space-y-3"
            data-testid="usage-cloud"
          >
            <h3 class="text-sm font-semibold">{{ $t("usage.cloud") }}</h3>
            <p class="text-sm leading-relaxed text-ink-soft">
              {{ $t("usage.cloudText") }}
            </p>
            <ToggleCheckbox
              v-if="syncOn ? syncedHere : user"
              :modelValue="syncOn"
              :label="$t('usage.cloudToggle')"
              @update:modelValue="toggleSync"
            />
            <p v-else class="text-sm font-medium">
              {{ $t(syncOn ? "usage.cloudOtherUser" : "usage.cloudSignIn") }}
            </p>
            <p
              v-if="usage.syncStopped.value || usage.syncFailed.value"
              class="text-sm text-warning"
              role="status"
            >
              {{
                $t(
                  usage.syncFailed.value
                    ? "usage.cloudFailed"
                    : "usage.cloudStopped"
                )
              }}
            </p>
          </section>

          <UsagePrivacy class="border-t border-line pt-5" />
        </div>
      </div>
    </template>
  </Modal>

  <Modal
    v-model:isOpen="confirm.open"
    :title="$t('confirmTitle')"
    :confirmText="confirm.button"
    width="sm:max-w-sm"
    @confirm="confirmed?.()"
  >
    <template #body>
      <div class="space-y-2 text-sm text-ink-soft">
        <p v-for="message in confirm.messages" :key="message">{{ message }}</p>
      </div>
    </template>
  </Modal>
</template>
