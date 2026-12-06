import { useSearchParams } from "react-router-dom";

/**
 * A tab or view that lives in ?<param>= and is remembered on this device.
 * The link wins, then the learner's last pick, then the default (see docs/deep-links.md).
 * The default stays out of the URL; other params on the page are kept.
 */
export function useStickyTab<T extends string>(
  param: string,
  storageKey: string,
  allowed: readonly T[],
  fallback: T,
) {
  const [params, setParams] = useSearchParams();
  const pick = (v: string | null): T | null =>
    v !== null && (allowed as readonly string[]).includes(v) ? (v as T) : null;

  let saved: string | null = null;
  try {
    saved = localStorage.getItem(storageKey);
  } catch {
    /* storage blocked: fall through to the default */
  }
  const value = pick(params.get(param)) ?? pick(saved) ?? fallback;

  const setValue = (v: string) => {
    const next = pick(v);
    if (!next) return;
    try {
      localStorage.setItem(storageKey, next);
    } catch {
      /* storage blocked: the URL still carries the pick */
    }
    setParams(
      (prev) => {
        const p = new URLSearchParams(prev);
        if (next === fallback) p.delete(param);
        else p.set(param, next);
        return p;
      },
      { replace: true },
    );
  };

  return [value, setValue] as const;
}
