import { useState } from "react";
import { activeCount, type Filters, type NeighborhoodCount, tagFilterOn } from "../lib/filter";
import styles from "./FilterBar.module.css";

interface Props {
  filters: Filters;
  onChange: (change: Partial<Filters>) => void;
  onClear: () => void;
  neighborhoods: NeighborhoodCount[]; // those with Desfiles on the selected day
  shown: number;
  total: number; // Desfiles on the selected day
  styleOptions: string[]; // the music styles users can tag with
  untagged: number; // blocos of the selected day with no tag, which a tag filter cannot show
}

const hours = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
const label = (hour: number) => `${String(hour).padStart(2, "0")}h`;

export function FilterBar({ filters, onChange, onClear, neighborhoods, shown, total, styleOptions, untagged }: Props) {
  const [open, setOpen] = useState(false);
  const active = activeCount(filters);
  // A neighborhood chosen on another day stays selectable, so the choice never disappears silently.
  const options = filters.neighborhood && !neighborhoods.some((n) => n.name === filters.neighborhood)
    ? [...neighborhoods, { name: filters.neighborhood, count: 0 }]
    : neighborhoods;

  return (
    <div className={styles.bar}>
      <div className={styles.row}>
        <input
          className={styles.search}
          type="search"
          value={filters.q}
          onChange={(e) => onChange({ q: e.target.value })}
          placeholder="Buscar bloco"
          aria-label="Buscar bloco"
        />
        <button className={`${styles.toggle} ${open ? styles.toggleOn : ""}`} aria-expanded={open} onClick={() => setOpen(!open)}>
          Filtros{active > 0 && <span className={styles.badge}>{active}</span>}
        </button>
      </div>

      {open && (
        <div className={styles.panel}>
          <label className={styles.field}>
            Bairro
            <select className={styles.select} value={filters.neighborhood} onChange={(e) => onChange({ neighborhood: e.target.value })}>
              <option value="">Todos os bairros</option>
              {options.map((n) => (
                <option key={n.name} value={n.name}>{n.name} ({n.count})</option>
              ))}
            </select>
          </label>
          <div className={styles.hours}>
            <label className={styles.field}>
              Começa a partir das
              <select className={styles.select} value={filters.from} onChange={(e) => onChange({ from: Number(e.target.value) })}>
                {hours(0, 23).map((h) => <option key={h} value={h}>{label(h)}</option>)}
              </select>
            </label>
            <label className={styles.field}>
              e antes das
              <select className={styles.select} value={filters.until} onChange={(e) => onChange({ until: Number(e.target.value) })}>
                {hours(1, 24).map((h) => <option key={h} value={h}>{label(h)}</option>)}
              </select>
            </label>
          </div>
          <fieldset className={styles.tags}>
            <legend className={styles.legend}>Marcações de usuários <span className={styles.unofficial}>não oficial</span></legend>
            <div className={styles.chips}>
              {styleOptions.map((style) => {
                const on = filters.styles.includes(style);
                return (
                  <button
                    key={style}
                    className={`${styles.chip} ${on ? styles.chipOn : ""}`}
                    aria-pressed={on}
                    onClick={() => onChange({ styles: on ? filters.styles.filter((s) => s !== style) : [...filters.styles, style] })}
                  >
                    {style}
                  </button>
                );
              })}
              <button className={`${styles.chip} ${filters.lgbt ? styles.chipOn : ""}`} aria-pressed={filters.lgbt} onClick={() => onChange({ lgbt: !filters.lgbt })}>
                LGBT+ friendly
              </button>
            </div>
          </fieldset>
          {active > 0 && <button className={styles.clear} onClick={onClear}>Limpar filtros</button>}
        </div>
      )}

      {active > 0 && (
        <p className={styles.count} role="status">
          {shown} de {total} blocos neste dia
          {tagFilterOn(filters) && untagged > 0 && (
            <>
              {" · "}
              {untagged} {untagged === 1 ? "bloco ainda não tem marcação e não aparece" : "blocos ainda não têm marcação e não aparecem"} aqui
            </>
          )}
        </p>
      )}
    </div>
  );
}
