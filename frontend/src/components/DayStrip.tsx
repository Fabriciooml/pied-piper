import { useEffect, useRef } from "react";
import { dayNumber, weekdayShort } from "../lib/dates";
import type { DayCount } from "../lib/group";
import styles from "./DayStrip.module.css";

interface Props {
  days: DayCount[];
  selected: string;
  onSelect: (date: string) => void;
}

export function DayStrip({ days, selected, onSelect }: Props) {
  const selectedRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    selectedRef.current?.scrollIntoView?.({ inline: "center", block: "nearest" });
  }, [selected]);

  return (
    <nav className={styles.strip} aria-label="Dia">
      {days.map(({ date, count }) => {
        const isSelected = date === selected;
        return (
          <button
            key={date}
            ref={isSelected ? selectedRef : undefined}
            className={`${styles.day} ${isSelected ? styles.selected : ""}`}
            aria-pressed={isSelected}
            aria-label={`${weekdayShort(date)} ${dayNumber(date)}, ${count} blocos`}
            onClick={() => onSelect(date)}
          >
            <span className={styles.weekday}>{weekdayShort(date)}</span>
            <span className={styles.number}>{dayNumber(date)}</span>
            <span className={styles.count}>{count}</span>
          </button>
        );
      })}
    </nav>
  );
}
