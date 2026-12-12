import { useCallback } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * A list's search and filters, kept in the URL so reload, Back and a shared link keep them (E6).
 * set() writes every key it is given in one replace (an empty string removes the key): React
 * Router's functional setSearchParams does not queue, so two calls in one handler keep only the last.
 */
export function useUrlFilters() {
  const [params, setSearchParams] = useSearchParams();
  const set = useCallback(
    (next: Record<string, string>) =>
      setSearchParams(
        (prev) => {
          const p = new URLSearchParams(prev);
          for (const [k, v] of Object.entries(next)) {
            if (v) p.set(k, v);
            else p.delete(k);
          }
          return p;
        },
        // Replace so typing doesn't bury the Back button under one entry per key.
        { replace: true },
      ),
    [setSearchParams],
  );
  return [params, set] as const;
}
