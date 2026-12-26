import { useCallback, useState } from "react";

/** A string state kept in the URL query (?name=value), so views are linkable. */
export function useUrlParam(name: string): [string | null, (value: string | null) => void] {
  const [value, setValue] = useState(() => new URLSearchParams(location.search).get(name));

  const update = useCallback(
    (next: string | null) => {
      const url = new URL(location.href);
      if (next === null) url.searchParams.delete(name);
      else url.searchParams.set(name, next);
      history.replaceState(null, "", url);
      setValue(next);
    },
    [name],
  );

  return [value, update];
}
