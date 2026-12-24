<script setup lang="ts">
import { reactive, ref, watch } from "vue";
import { useI18n } from "vue-i18n";
import { useStore } from "vuex";
import { key } from "@/store";
import { useAuth } from "@/composables/useAuth";
import { useCloudConfigs, type CloudConfig } from "@/composables/useCloudConfigs";
import CloudUploadIcon from "icons/CloudUpload.vue";
import TrayArrowDownIcon from "icons/TrayArrowDown.vue";
import TrashCanOutlineIcon from "icons/TrashCanOutline.vue";
import Modal from "@/components/Modal.vue";

const props = defineProps<{
  isOpen: boolean;
  // Full combinedConfig object to save to the cloud.
  currentConfig: any;
  // Suggested name for a new save (e.g. current layout title).
  suggestedName?: string;
}>();

const emit = defineEmits<{
  (e: "update:isOpen", value: boolean): void;
  (e: "load", config: any): void;
}>();

const i18n = useI18n();
const store = useStore(key);
const { user, signInWithGoogle, signOut } = useAuth();
const { configs, loading, listConfigs, saveConfig, deleteConfig } =
  useCloudConfigs();

const newName = ref("");
const saving = ref(false);

const toast = (message: string, type: "success" | "danger") =>
  store.commit("showToast", { message, type });

// Refresh the list and reset the name field whenever the modal opens while
// signed in.
watch(
  () => props.isOpen,
  (open) => {
    if (open && user.value) {
      newName.value = props.suggestedName ?? "";
      refresh();
    }
  }
);

// Also load once the user signs in while the modal is already open.
watch(user, (u) => {
  if (u && props.isOpen) {
    newName.value = props.suggestedName ?? "";
    refresh();
  }
});

const refresh = async () => {
  try {
    await listConfigs();
  } catch (e: any) {
    toast(`${i18n.t("cloud.loadListError")}: ${e.message}`, "danger");
  }
};

const close = () => emit("update:isOpen", false);

const onSignIn = async () => {
  try {
    await signInWithGoogle();
  } catch (e: any) {
    toast(`${i18n.t("cloud.signInError")}: ${e.message}`, "danger");
  }
};

const onSignOut = async () => {
  try {
    await signOut();
    configs.value = [];
  } catch (e: any) {
    toast(e.message, "danger");
  }
};

// In-modal confirmation dialog (replaces native window.confirm).
const confirm = reactive({ open: false, message: "" });
let confirmAction: (() => void) | null = null;

const askConfirm = (message: string, action: () => void) => {
  confirm.message = message;
  confirmAction = action;
  confirm.open = true;
};

// The dialog closes itself.
const onConfirm = () => {
  const action = confirmAction;
  confirmAction = null;
  action?.();
};

const doSave = async (name: string) => {
  saving.value = true;
  try {
    await saveConfig(name, props.currentConfig);
    await refresh();
    toast(i18n.t("cloud.saveSuccess"), "success");
  } catch (e: any) {
    toast(`${i18n.t("cloud.saveError")}: ${e.message}`, "danger");
  } finally {
    saving.value = false;
  }
};

const onSave = () => {
  const name = newName.value.trim();
  if (!name) {
    toast(i18n.t("cloud.nameRequired"), "danger");
    return;
  }
  const exists = configs.value.some((c) => c.name === name);
  if (exists) {
    askConfirm(i18n.t("cloud.overwriteConfirm", { name }), () => doSave(name));
  } else {
    doSave(name);
  }
};

const onLoad = (cfg: CloudConfig) => {
  askConfirm(i18n.t("cloud.loadConfirm", { name: cfg.name }), () => {
    emit("load", cfg.config);
    toast(i18n.t("cloud.loadSuccess"), "success");
    close();
  });
};

const onDelete = (cfg: CloudConfig) => {
  askConfirm(i18n.t("cloud.deleteConfirm", { name: cfg.name }), async () => {
    try {
      await deleteConfig(cfg.id);
      toast(i18n.t("cloud.deleteSuccess"), "success");
    } catch (e: any) {
      toast(`${i18n.t("cloud.deleteError")}: ${e.message}`, "danger");
    }
  });
};

const formatDate = (iso: string) => new Date(iso).toLocaleString();
</script>

<template>
  <Modal
    :isOpen="isOpen"
    :title="$t('cloud.title')"
    width="sm:max-w-lg"
    hideFooter
    @update:isOpen="close"
  >
    <template #body>
      <!-- Signed out -->
      <div v-if="!user" class="py-6 text-center">
        <p class="mb-4 text-sm text-ink-soft">{{ $t("cloud.signInHint") }}</p>
        <button type="button" class="btn" @click="onSignIn">
          <img
            src="https://www.google.com/favicon.ico"
            alt=""
            class="h-4 w-4"
          />
          {{ $t("cloud.signInGoogle") }}
        </button>
      </div>

      <!-- Signed in -->
      <div v-else class="space-y-4">
        <div class="flex items-center justify-between gap-2 text-sm">
          <span class="truncate text-ink-soft">{{ user.email }}</span>
          <button
            type="button"
            class="whitespace-nowrap font-medium text-ink-soft hover:text-ink hover:underline"
            @click="onSignOut"
          >
            {{ $t("cloud.signOut") }}
          </button>
        </div>

        <!-- Save current config -->
        <div class="flex gap-2">
          <input
            v-model="newName"
            type="text"
            :placeholder="$t('cloud.namePlaceholder')"
            class="field min-w-0 flex-1"
            @keyup.enter="onSave"
          />
          <button
            type="button"
            class="btn-primary"
            :disabled="saving"
            @click="onSave"
          >
            <cloud-upload-icon :size="16" />
            {{ $t("cloud.save") }}
          </button>
        </div>

        <!-- Saved configs list -->
        <p
          v-if="loading || configs.length === 0"
          class="py-4 text-center text-sm text-ink-soft"
        >
          {{ loading ? $t("cloud.loading") : $t("cloud.empty") }}
        </p>
        <ul
          v-else
          class="max-h-72 divide-y divide-line-subtle overflow-y-auto rounded-panel bg-surface-subtle px-4"
        >
          <li
            v-for="cfg in configs"
            :key="cfg.id"
            class="flex items-center justify-between gap-2 py-2.5"
          >
            <div class="min-w-0">
              <div class="truncate text-sm font-medium">{{ cfg.name }}</div>
              <div class="text-xs text-ink-muted">
                {{ formatDate(cfg.updated_at) }}
              </div>
            </div>
            <div class="flex shrink-0 items-center">
              <button
                type="button"
                class="btn-icon"
                :title="$t('cloud.load')"
                @click="onLoad(cfg)"
              >
                <tray-arrow-down-icon :size="18" />
              </button>
              <button
                type="button"
                class="btn-icon !text-danger"
                :title="$t('cloud.delete')"
                @click="onDelete(cfg)"
              >
                <trash-can-outline-icon :size="18" />
              </button>
            </div>
          </li>
        </ul>
      </div>
    </template>
  </Modal>

  <!-- Confirmation dialog (in-app, replaces native window.confirm) -->
  <Modal
    v-model:isOpen="confirm.open"
    :title="$t('confirmTitle')"
    width="sm:max-w-sm"
    @confirm="onConfirm"
  >
    <template #body>
      <p class="text-sm text-ink-soft [overflow-wrap:anywhere]">{{ confirm.message }}</p>
    </template>
  </Modal>
</template>
