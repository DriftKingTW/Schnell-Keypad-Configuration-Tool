/**
 * Whether a stable release (v1.2.0) is newer than what a keypad reports, which
 * comes from `git describe`: 1.1.0, 1.2.0-beta.3 or, for a build after a
 * release, 1.1.0-3-gabc123. Versions it cannot read count as up to date.
 */
export const isNewerRelease = (release: string, installed: string) => {
  const parse = (version: string) =>
    /^v?(\d+)\.(\d+)\.(\d+)(-beta)?/.exec(version.trim());
  const a = parse(release);
  const b = parse(installed);
  if (!a || !b) return false;
  for (let i = 1; i <= 3; i++) {
    if (Number(a[i]) !== Number(b[i])) return Number(a[i]) > Number(b[i]);
  }
  return !a[4] && !!b[4];
};
