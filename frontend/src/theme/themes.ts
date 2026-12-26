/** The available themes. To add one: create themes/<id>.css, import it in index.css, add it here. */
export const themes = [
  { id: "light", label: "Claro" },
  { id: "dark", label: "Escuro" },
] as const;

export type ThemeId = (typeof themes)[number]["id"];
