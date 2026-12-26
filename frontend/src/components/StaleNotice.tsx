import type { Edition } from "../types";
import styles from "./StaleNotice.module.css";

const formatter = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Warns when the programação has not been refreshed from the Prefeitura for a while. */
export function StaleNotice({ edition }: { edition?: Edition }) {
  if (!edition?.stale) return null;
  const since = edition.updated_at ? ` Última atualização: ${formatter.format(new Date(edition.updated_at))}.` : "";
  return (
    <p className={styles.notice} role="status">
      Programação possivelmente desatualizada.{since}
    </p>
  );
}
