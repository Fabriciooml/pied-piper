import type { HourGroup } from "../lib/group";
import styles from "./DesfileList.module.css";

interface Props {
  groups: HourGroup[];
  selectedId: number | null;
  onSelect: (id: number) => void;
}

export function DesfileList({ groups, selectedId, onSelect }: Props) {
  if (groups.length === 0) {
    return <p className={styles.empty}>Nenhum bloco neste dia.</p>;
  }
  return (
    <div className={styles.list}>
      {groups.map(({ hour, desfiles }) => (
        <section key={hour}>
          <h2 className={styles.hour}>{hour}</h2>
          {desfiles.map((d) => (
            <button
              key={d.id}
              data-desfile-id={d.id}
              className={`${styles.item} ${d.id === selectedId ? styles.selected : ""}`}
              aria-pressed={d.id === selectedId}
              onClick={() => onSelect(d.id)}
            >
              <span className={styles.time}>{d.time}</span>
              <span>
                <span className={styles.name}>{d.bloco}</span>
                <span className={styles.place}>{d.neighborhood || d.address}</span>
              </span>
            </button>
          ))}
        </section>
      ))}
    </div>
  );
}
