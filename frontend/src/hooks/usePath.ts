import { useCallback, useEffect, useState } from "react";

/** The current page path, and a way to go to another one without reloading. */
export function usePath(): [string, (path: string) => void] {
  const [path, setPath] = useState(location.pathname);

  useEffect(() => {
    const onPop = () => setPath(location.pathname);
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigate = useCallback((next: string) => {
    history.pushState(null, "", next);
    setPath(next);
  }, []);

  return [path, navigate];
}
