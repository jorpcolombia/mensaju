/** What was used last, newest first, remembered on this device. */
export function readRecent<T>(key: string): T[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? (value as T[]) : [];
  } catch {
    return [];
  }
}

export function addRecent(key: string, item: string, max: number): void {
  const next = [item, ...readRecent<string>(key).filter((other) => other !== item)].slice(0, max);
  try {
    window.localStorage.setItem(key, JSON.stringify(next));
  } catch {
    // Storage can be unavailable (private mode); it just won't be remembered.
  }
}
