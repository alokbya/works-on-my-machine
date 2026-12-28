import { useEffect, useState } from "react";

/** What `load` gives for `key`. Null while it runs, and after it failed. */
export function useLoaded<Value>(key: string, load: () => Promise<Value>): Value | null {
  const [loaded, setLoaded] = useState<{ readonly key: string; readonly value: Value } | null>(null);
  useEffect(() => {
    let wanted = true;
    load().then((value) => wanted && setLoaded({ key, value }), (error: unknown) => console.warn("Part of this page could not load.", error));
    return () => { wanted = false; };
    // `load` belongs to `key`. It is a new function each time, so it cannot stand here itself.
  }, [key]);
  return loaded?.key === key ? loaded.value : null;
}
