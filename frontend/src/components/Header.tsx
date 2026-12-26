import { config } from "../config";
import { themes } from "../theme/themes";
import type { ThemeId } from "../theme/themes";
import type { Edition, Me } from "../types";
import styles from "./Header.module.css";

interface Props {
  edition?: Edition;
  theme: ThemeId;
  onToggleTheme: () => void;
  user: Me | null;
  onLogin: () => void;
  onLogout: () => void;
  onAdmin: () => void;
  onRoteiros: () => void;
}

export function Header({ edition, theme, onToggleTheme, user, onLogin, onLogout, onAdmin, onRoteiros }: Props) {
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
        {user ? (
          <>
            <button className={styles.theme} onClick={onRoteiros}>Roteiros</button>
            {user.is_admin && <button className={styles.theme} onClick={onAdmin}>Admin</button>}
            <button className={styles.theme} onClick={onLogout} aria-label={`Sair (${user.username})`}>Sair</button>
          </>
        ) : (
          <button className={styles.theme} onClick={onLogin}>Entrar</button>
        )}
      </div>
    </header>
  );
}
