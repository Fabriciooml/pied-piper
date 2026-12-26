import { useCallback, useEffect, useState } from "react";
import { type ThemeId, themes } from "../theme/themes";

const STORAGE_KEY = "pied-piper-theme";

function initialTheme(): ThemeId {
  const saved = localStorage.getItem(STORAGE_KEY);
  const known = themes.find((t) => t.id === saved);
  if (known) return known.id;
  return matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
}

/** Current theme, kept on <html data-theme="..."> so CSS does all the styling. */
export function useTheme() {
  const [theme, setTheme] = useState<ThemeId>(initialTheme);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    localStorage.setItem(STORAGE_KEY, theme);
  }, [theme]);

  const next = useCallback(() => {
    setTheme((current) => themes[(themes.findIndex((t) => t.id === current) + 1) % themes.length].id);
  }, []);

  return { theme, next };
}
