import { useCallback, useInsertionEffect, useRef } from "react";

/**
 * A ref that always holds the value of the last render. For effects and handlers that outlive a render
 * and must read what is current (a `getToken` that changes identity on every render, the filters in
 * use) without running again each time it changes.
 */
export function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef(value);
  // Before any effect of this render reads it.
  useInsertionEffect(() => {
    ref.current = value;
  });
  return ref;
}

/**
 * A function whose identity never changes and that calls the last render's `callback`. Use it for
 * props of memoized children and for dependencies of effects that should not re-run when only the
 * callback changed (e.g. Clerk's `getToken`). Don't call it during render.
 */
export function useStableCallback<A extends unknown[], R>(callback: (...args: A) => R): (...args: A) => R {
  const latest = useLatest(callback);
  return useCallback((...args: A) => latest.current(...args), [latest]);
}
