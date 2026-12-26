import { longDate } from "../lib/dates";
import { directionsUrl } from "../lib/links";
import type { Desfile } from "../types";
import styles from "./DesfileDetail.module.css";

interface Props {
  desfile: Desfile;
  onClose: () => void;
}

export function DesfileDetail({ desfile, onClose }: Props) {
  return (
    <aside className={styles.card} aria-label="Detalhe do desfile">
      <div className={styles.meta}>
        {longDate(desfile.date)} · {desfile.time}
      </div>
      <h2 className={styles.name}>{desfile.bloco}</h2>
      <div className={styles.meta}>
        {desfile.address}
        {desfile.neighborhood ? ` · ${desfile.neighborhood}` : ""}
      </div>
      <div className={styles.row}>
        <a className={styles.primary} href={directionsUrl(desfile)} target="_blank" rel="noreferrer">
          Como chegar
        </a>
        <button className={styles.secondary} onClick={onClose}>
          Fechar
        </button>
      </div>
    </aside>
  );
}
