import type { ThemeId } from "./themes";

/** Which map style each theme uses. OpenFreeMap serves these free, with no key. */
export const mapStyles: Record<ThemeId, string> = {
  light: "https://tiles.openfreemap.org/styles/positron",
  dark: "https://tiles.openfreemap.org/styles/dark",
};
