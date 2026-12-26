import { config } from "../config";
import { themes } from "../theme/themes";
import type { ThemeId } from "../theme/themes";
import type { Edition } from "../types";
import styles from "./Header.module.css";

interface Props {
  edition?: Edition;
  theme: ThemeId;
  onToggleTheme: () => void;
}

export function Header({ edition, theme, onToggleTheme }: Props) {
  const nextLabel = themes[(themes.findIndex((t) => t.id === theme) + 1) % themes.length].label;
  return (
    <header className={styles.header}>
      <h1 className={styles.title}>{config.appName}</h1>
      <div className={styles.right}>
        {edition && (
          <span className={styles.notice} title="Dados da edição anterior usados até a nova programação sair">
            {edition.year}{edition.provisional ? " · provisório" : ""}
          </span>
        )}
        <button className={styles.theme} onClick={onToggleTheme} aria-label={`Mudar para tema ${nextLabel}`}>
          {nextLabel}
        </button>
      </div>
    </header>
  );
}
