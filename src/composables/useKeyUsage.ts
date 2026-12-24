import { computed, ref, watch } from "vue";
import { supabase, isSupabaseEnabled } from "@/lib/supabase";
import { useAuth } from "@/composables/useAuth";
import {
  deviceStatus,
  statsLink,
  type StatsCommand,
} from "@/composables/useDeviceStatus";
import {
  addReading,
  emptyUsage,
  isEmpty,
  mergeUsage,
  parseKeypadStats,
  parseUsage,
  type UsageData,
} from "@/utils/keyUsage";

// Everything here is off until the user agrees: without `consent` the page does
// not read a keypad's counts, even if that keypad is counting. The cloud copy
// needs a second yes.
interface Stored {
  consent: boolean;
  /** The cloud copy this browser keeps up to date, and whose it is. */
  sync: { userId: string; rowId: string } | null;
  data: UsageData;
}

const STORAGE_KEY = "keyUsage";
const TABLE = "key_usage";

const load = (): Stored => {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    return {
      consent: saved?.consent === true,
      sync:
        saved?.sync?.userId && saved.sync.rowId
          ? { userId: saved.sync.userId, rowId: saved.sync.rowId }
          : null,
      data: parseUsage(saved?.data) ?? emptyUsage(),
    };
  } catch {
    return { consent: false, sync: null, data: emptyUsage() };
  }
};

const state = ref<Stored>(load());
// Another tab changed it.
window.addEventListener("storage", (e) => {
  if (e.key === STORAGE_KEY || e.key === null) state.value = load();
});

/** Changes what is stored, on top of what other tabs stored. */
const update = (change: (next: Stored) => void) => {
  const next = load();
  change(next);
  if (!next.consent && !next.sync && isEmpty(next.data))
    localStorage.removeItem(STORAGE_KEY);
  else localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  state.value = next;
};

/** Why something failed: a key under usage.errors in the locales. */
export class UsageError extends Error {
  constructor(public reason: "keypad" | "signIn" | "cloud" | "file") {
    super(reason);
  }
}

// --- Keypad ------------------------------------------------------------------

const ask = async (command: StatsCommand) => {
  const stats = parseKeypadStats(await statsLink.ask(command));
  if (!stats) throw new UsageError("keypad");
  if (deviceStatus.info) deviceStatus.info.stats = stats.enabled;
  return stats;
};

/** Reads the counts into this browser. */
const readKeypad = async () => {
  const stats = await ask("READ_STATS");
  if (stats.enabled && state.value.consent)
    update((next) => addReading(next.data, stats, new Date()));
  await syncQuietly();
};

const turnOn = async () => {
  const stats = await ask("STATS_ON");
  if (!stats.enabled) throw new UsageError("keypad");
  update((next) => {
    next.consent = true;
    addReading(next.data, stats, new Date());
  });
};

/** For a keypad that is counting already. */
const showHere = async () => {
  update((next) => (next.consent = true));
  await readKeypad();
};

/** Stops counting. What was read stays here, the keypad deletes its counts. */
const turnOff = async () => {
  if (state.value.consent) await readKeypad();
  if ((await ask("STATS_OFF")).enabled) throw new UsageError("keypad");
  update((next) => (next.consent = false));
};

// --- Cloud copy, one row for each user (supabase/schema.sql) -----------------

const { user } = useAuth();
const syncedHere = computed(
  () => !!user.value && state.value.sync?.userId === user.value.id
);
/** The cloud copy was deleted from another browser. */
const syncStopped = ref(false);

const fetchRow = async () => {
  const { data, error } = await supabase
    .from(TABLE)
    .select("id, data")
    .maybeSingle();
  if (error) throw new UsageError("cloud");
  return data as { id: string; data: unknown } | null;
};

const sync = async () => {
  const mine = state.value.sync;
  if (!mine || !syncedHere.value) return;
  const row = await fetchRow();
  // Deleted, or deleted and made again: uploading would undo the deletion.
  if (row?.id !== mine.rowId) {
    update((next) => (next.sync = null));
    syncStopped.value = true;
    return;
  }
  const theirs = parseUsage(row.data);
  if (!theirs) throw new UsageError("cloud");
  update((next) => (next.data = mergeUsage(next.data, theirs)));
  // Nothing new for the cloud.
  if (
    JSON.stringify(mergeUsage(theirs, state.value.data)) ===
    JSON.stringify(theirs)
  )
    return;
  const { error } = await supabase
    .from(TABLE)
    .update({ data: state.value.data, updated_at: new Date().toISOString() })
    .eq("id", mine.rowId);
  if (error) throw new UsageError("cloud");
};

/** After a reading: that worked, whatever happens to the cloud copy. */
const syncFailed = ref(false);
const syncQuietly = async () => {
  try {
    await sync();
    syncFailed.value = false;
  } catch {
    syncFailed.value = true;
  }
};

const startSync = async () => {
  if (!user.value) throw new UsageError("signIn");
  let row = await fetchRow();
  if (!row) {
    const { data, error } = await supabase
      .from(TABLE)
      .insert({ data: state.value.data })
      .select("id, data")
      .single();
    if (error) throw new UsageError("cloud");
    row = data as { id: string; data: unknown };
  }
  const rowId = row.id;
  const userId = user.value.id;
  update((next) => (next.sync = { userId, rowId }));
  syncStopped.value = false;
  await sync();
  syncFailed.value = false;
};

/** Deletes the cloud copy. Other browsers then stop too, and keep their own. */
const stopSync = async () => {
  if (!syncedHere.value) throw new UsageError("signIn");
  const { error } = await supabase
    .from(TABLE)
    .delete()
    .eq("id", state.value.sync!.rowId);
  if (error) throw new UsageError("cloud");
  update((next) => (next.sync = null));
  syncFailed.value = false;
};

// --- Data --------------------------------------------------------------------

const importData = async (text: string) => {
  let data: UsageData | null = null;
  try {
    data = parseUsage(JSON.parse(text));
  } catch {
    // Not JSON.
  }
  if (!data || isEmpty(data)) throw new UsageError("file");
  const imported = data;
  update((next) => (next.data = mergeUsage(next.data, imported)));
  await syncQuietly();
};

/**
 * Deletes the counts everywhere this page can reach. A keypad that is not
 * connected keeps its own, so the page stops reading it.
 */
const deleteAll = async () => {
  if (state.value.sync) await stopSync();
  const counting = deviceStatus.info?.stats === true;
  if (counting && Object.keys((await ask("RESET_STATS")).counts).length)
    throw new UsageError("keypad");
  update((next) => {
    next.data = emptyUsage();
    if (!counting) next.consent = false;
  });
};

// A keypad was connected, or another user signed in.
watch(
  () => deviceStatus.info?.stats,
  (counting, before) => {
    if (counting && before === undefined && state.value.consent)
      readKeypad().catch(() => {});
  }
);
watch(syncedHere, (synced) => synced && syncQuietly(), { immediate: true });

export function useKeyUsage() {
  return {
    usageData: computed(() => state.value.data),
    usageConsent: computed(() => state.value.consent),
    syncOn: computed(() => !!state.value.sync),
    syncedHere,
    syncStopped,
    syncFailed,
    isSupabaseEnabled,
    user,
    readKeypad,
    turnOn,
    turnOff,
    showHere,
    startSync,
    stopSync,
    importData,
    deleteAll,
  };
}
