/** Reads a theme value (e.g. "--accent") for places CSS cannot reach, like map pins. */
export const cssVar = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();
