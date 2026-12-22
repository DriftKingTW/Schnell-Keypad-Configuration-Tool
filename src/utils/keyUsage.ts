import { checkSpecialKey } from "./specialKeyHandler";

/**
 * Key usage as this browser keeps it.
 *
 * The keypad only has running totals and no clock. Each reading is stored under
 * the month it was made in, as the totals so far. What was used in a month is
 * the difference to the months before it. Totals only grow, so two copies are
 * merged by taking the higher one: reading the same keypad in two browsers does
 * not count anything twice.
 */
export interface UsageData {
  version: 1;
  /** By the number the keypad gives its counts, new each time they start over. */
  runs: Record<string, UsageRun>;
}

export interface UsageRun {
  /** The day of the last reading, for the names below. */
  readOn: string;
  layouts: string[];
  macros: string[];
  /** Presses the keypad had no room to tell apart. */
  overflow: number;
  /** Totals so far by month ("2026-12") and entry; only those that changed. */
  months: Record<string, Record<string, number>>;
}

export type UsageKind = "key" | "macro" | "turn";

/** What one entry was used in one month. */
export interface UsageRow {
  month: string;
  layout: string;
  layoutIndex: number;
  layoutTitle: string;
  /** Row * 7 + column, null for the knob and the extension boards. */
  position: number | null;
  /** Ctrl, Shift, Alt, Meta as bits 0 to 3, whether left or right. */
  mods: number;
  code: number;
  kind: UsageKind;
  /** The user's name for the key, or the macro's. */
  label: string;
  count: number;
}

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const RUN = /^\d{1,10}$/;
// layout|position|mods|code|kind|label
const ENTRY =
  /^(\d{1,3})\|(\d{0,3})\|(\d{1,3})\|(\d{1,3})\|(key|macro|turn)\|([^]{0,40})$/;

export const emptyUsage = (): UsageData => ({ version: 1, runs: {} });

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
const isCount = (value: unknown): value is number =>
  Number.isSafeInteger(value) && (value as number) >= 0;
const names = (value: unknown): string[] =>
  Array.isArray(value)
    ? value.slice(0, 256).map((name) => String(name ?? "").slice(0, 200))
    : [];

/** Checks usage from a file, the cloud or storage. Null if it is not usage. */
export const parseUsage = (value: unknown): UsageData | null => {
  if (!isObject(value) || value.version !== 1 || !isObject(value.runs))
    return null;
  const data = emptyUsage();
  for (const [id, run] of Object.entries(value.runs)) {
    if (!RUN.test(id) || !isObject(run) || !isObject(run.months)) return null;
    const months: UsageRun["months"] = {};
    for (const [month, counts] of Object.entries(run.months)) {
      if (!MONTH.test(month) || !isObject(counts)) return null;
      for (const [entry, count] of Object.entries(counts))
        if (!ENTRY.test(entry) || !isCount(count)) return null;
      months[month] = { ...(counts as Record<string, number>) };
    }
    data.runs[id] = {
      readOn: DAY.test(String(run.readOn)) ? String(run.readOn) : "",
      layouts: names(run.layouts),
      macros: names(run.macros),
      overflow: isCount(run.overflow) ? run.overflow : 0,
      months,
    };
  }
  return data;
};

/** What the keypad answered, or null if it makes no sense. */
export interface KeypadStats {
  enabled: boolean;
  id: string;
  run: Omit<UsageRun, "months" | "readOn">;
  counts: Record<string, number>;
}

export const parseKeypadStats = (value: unknown): KeypadStats | null => {
  if (!isObject(value) || typeof value.enabled !== "boolean") return null;
  const stats: KeypadStats = {
    enabled: value.enabled,
    id: String(value.id),
    run: {
      layouts: names(value.layouts),
      macros: names(value.macros),
      overflow: isCount(value.overflow) ? value.overflow : 0,
    },
    counts: {},
  };
  if (!stats.enabled) return stats;
  if (!RUN.test(stats.id) || !Array.isArray(value.entries)) return null;
  for (const entry of value.entries) {
    if (!Array.isArray(entry)) return null;
    const [layout, position, mods, code, kind, count, label] = entry;
    const name = [layout, position ?? "", mods, code, kind, label].join("|");
    if (!ENTRY.test(name) || !isCount(count)) return null;
    stats.counts[name] = count;
  }
  return stats;
};

/** The totals of a run up to and including a month. */
const totalsUpTo = (run: UsageRun, month: string) => {
  const totals: Record<string, number> = {};
  for (const [at, counts] of Object.entries(run.months)) {
    if (at > month) continue;
    for (const [entry, count] of Object.entries(counts))
      totals[entry] = Math.max(totals[entry] ?? 0, count);
  }
  return totals;
};

const pad = (n: number) => String(n).padStart(2, "0");
export const monthOf = (date: Date) =>
  `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;

/** Adds a reading made at `now`. */
export const addReading = (data: UsageData, stats: KeypadStats, now: Date) => {
  const month = monthOf(now);
  const run = (data.runs[stats.id] ??= {
    ...stats.run,
    readOn: "",
    months: {},
  });
  const before = totalsUpTo(run, month);
  const changed = Object.entries(stats.counts).filter(
    ([entry, count]) => count > (before[entry] ?? 0)
  );
  if (changed.length)
    run.months[month] = { ...run.months[month], ...Object.fromEntries(changed) };
  Object.assign(run, stats.run, {
    readOn: `${month}-${pad(now.getDate())}`,
    overflow: Math.max(run.overflow, stats.run.overflow),
  });
};

/** Both copies as one. Merging the same copy again changes nothing. */
export const mergeUsage = (a: UsageData, b: UsageData): UsageData => {
  const merged: UsageData = JSON.parse(JSON.stringify(a));
  for (const [id, run] of Object.entries(b.runs)) {
    const own = merged.runs[id];
    if (!own) {
      merged.runs[id] = JSON.parse(JSON.stringify(run));
      continue;
    }
    if (run.readOn > own.readOn) {
      own.readOn = run.readOn;
      own.layouts = [...run.layouts];
      own.macros = [...run.macros];
    }
    own.overflow = Math.max(own.overflow, run.overflow);
    for (const [month, counts] of Object.entries(run.months)) {
      const mine = (own.months[month] ??= {});
      for (const [entry, count] of Object.entries(counts))
        mine[entry] = Math.max(mine[entry] ?? 0, count);
    }
  }
  return merged;
};

export const isEmpty = (data: UsageData) =>
  Object.values(data.runs).every((run) => !Object.keys(run.months).length);

/** One row for each entry and month it was used in. */
export const usageRows = (data: UsageData): UsageRow[] => {
  const rows: UsageRow[] = [];
  for (const run of Object.values(data.runs)) {
    const totals: Record<string, number> = {};
    for (const month of Object.keys(run.months).sort()) {
      for (const [entry, total] of Object.entries(run.months[month])) {
        const count = total - (totals[entry] ?? 0);
        if (count <= 0) continue;
        totals[entry] = total;
        const [, layout, position, mods, code, kind, label] =
          ENTRY.exec(entry)!;
        const layoutTitle = run.layouts[Number(layout)] ?? "";
        rows.push({
          month,
          layout: `${layout}|${layoutTitle}`,
          layoutIndex: Number(layout),
          layoutTitle,
          position: position === "" ? null : Number(position),
          mods: (Number(mods) | (Number(mods) >> 4)) & 15,
          code: Number(code),
          kind: kind as UsageKind,
          label: kind === "macro" ? run.macros[Number(code)] ?? "" : label,
          count,
        });
      }
    }
  }
  return rows;
};

export interface Ranked<T> {
  key: string;
  count: number;
  /** The row used most within the group. */
  top: T;
}

/** Sums rows by a key, the most used first. */
export const rank = (
  rows: UsageRow[],
  by: (row: UsageRow) => string
): Ranked<UsageRow>[] => {
  const groups = new Map<string, Ranked<UsageRow>>();
  for (const row of rows) {
    const key = by(row);
    const group = groups.get(key);
    if (!group) groups.set(key, { key, count: row.count, top: row });
    else {
      group.count += row.count;
      if (row.count > group.top.count) group.top = row;
    }
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
};

export const total = (rows: UsageRow[]) =>
  rows.reduce((sum, row) => sum + row.count, 0);

/** Ctrl, Shift, Alt or Meta by itself: part of a shortcut, not one. */
export const isModifier = ({ kind, code }: UsageRow) =>
  kind !== "macro" && code >= 128 && code <= 135;

export const shortcutKey = ({ kind, mods, code, label }: UsageRow) =>
  kind === "macro" ? `macro|${code}|${label}` : `${kind}|${mods}|${code}`;

const isMac = /Mac|iP(hone|ad)/.test(navigator.platform);
const MODIFIERS = isMac
  ? ["⌃", "⇧", "⌥", "⌘"]
  : ["Ctrl", "Shift", "Alt", "Win"];

const codeName = (code: number) =>
  code >= 128 && code <= 135
    ? MODIFIERS[(code - 128) % 4]
    : checkSpecialKey(code) ||
      (code === 32 ? "Space" : String.fromCharCode(code).toUpperCase());

/** The keys of a shortcut, each to be shown as a keycap. */
export const shortcutCaps = ({ mods, code }: UsageRow) => [
  ...MODIFIERS.filter((_, bit) => mods & (1 << bit)),
  codeName(code),
];

// What the page names a key after when it is assigned (KeyboardEvent.code).
const CODE_NAME =
  /^(Key[A-Z]|Digit\d|Numpad\w+|(Meta|Control|Shift|Alt)(Left|Right)|Bracket(Left|Right)|(Intl)?Backslash|Backquote|Quote|Semicolon|Comma|Period|Slash|Minus|Equal|Enter|Space)$/;

/** The user's name for a key, unless it only says what the keycaps do. */
export const ownLabel = ({ label, code, kind }: UsageRow) =>
  kind !== "macro" &&
  (CODE_NAME.test(label) ||
    label.toLowerCase() === codeName(code).toLowerCase())
    ? ""
    : label;
