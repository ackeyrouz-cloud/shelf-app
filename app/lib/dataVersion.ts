// Tiny change counters, so a screen can keep data it already has until
// something it depends on actually changes (instead of refetching on every
// tab switch). Bumped by the lib functions that write; read by the caches.

const versions = { mealLogs: 0, trainingTypes: 0 };
export type DataKey = keyof typeof versions;

export function bump(key: DataKey): void {
  versions[key] += 1;
}

export function version(key: DataKey): number {
  return versions[key];
}
