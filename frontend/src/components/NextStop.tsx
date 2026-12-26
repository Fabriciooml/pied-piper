import { useMemo } from "react";
import { useMyLocation } from "../hooks/useMyLocation";
import { directionsUrl } from "../lib/links";
import { formatDistance, distanceKm, formatWalk, minutesUntil, pickNextStop, walkMinutes } from "../lib/travel";
import type { RoteiroEntry } from "../types";
import styles from "./NextStop.module.css";

interface Props {
  entries: RoteiroEntry[];
  canEdit: boolean;
  onDone: (entryId: number) => void;
}

const when = (minutes: number) => {
  if (minutes < -60 * 24) return `começou há ${Math.round(-minutes / 1440)} dias`;
  if (minutes < 0) return minutes > -60 ? `começou há ${-minutes} min` : `começou há ${Math.round(-minutes / 60)} h`;
  if (minutes < 60) return `começa em ${minutes} min`;
  if (minutes < 24 * 60) return `começa em ${Math.round(minutes / 60)} h`;
  return `começa em ${Math.round(minutes / 1440)} dias`;
};

/** The stop to head for now: its time, a way there, and how far it is from where you are. */
export function NextStop({ entries, canEdit, onDone }: Props) {
  const now = Date.now();
  const next = useMemo(() => pickNextStop(entries, now), [entries, now]);
  const [location, askLocation] = useMyLocation();

  if (entries.length === 0) return null;
  if (!next) return <p className={styles.empty}>Tudo feito neste roteiro. Boa folia!</p>;

  const from = location.status === "ok" ? location.point : null;
  const km = from && next.lat !== null && next.lng !== null ? distanceKm(from, { lat: next.lat, lng: next.lng }) : null;

  return (
    <section className={styles.card} aria-label="Próxima parada">
      <div className={styles.label}>Próxima parada</div>
      <p className={styles.time}>
        {next.time}
        <span className={styles.when}>{when(minutesUntil(next, now))}</span>
      </p>
      <h2 className={styles.name}>{next.bloco}</h2>
      <div className={styles.place}>{next.address}{next.neighborhood ? ` · ${next.neighborhood}` : ""}</div>

      {km !== null && (
        <div className={styles.estimate}>
          A {formatDistance(km)} de você · ~{formatWalk(walkMinutes(km))} a pé<span className={styles.tag}>estimativa</span>
        </div>
      )}
      {location.status === "denied" && <div className={styles.estimate}>Sem permissão para ver sua localização. Libere no navegador para ver a distância.</div>}
      {location.status === "unavailable" && <div className={styles.estimate}>Não foi possível obter sua localização agora.</div>}

      <div className={styles.row}>
        {next.lat !== null && next.lng !== null && (
          <a className={styles.primary} href={directionsUrl({ lat: next.lat, lng: next.lng })} target="_blank" rel="noreferrer">Como chegar</a>
        )}
        {location.status !== "ok" && (
          <button className={styles.secondary} onClick={askLocation} disabled={location.status === "asking"}>
            {location.status === "asking" ? "Buscando…" : "Usar minha localização"}
          </button>
        )}
        {canEdit && <button className={styles.secondary} onClick={() => onDone(next.id)}>Já fui</button>}
      </div>
    </section>
  );
}
