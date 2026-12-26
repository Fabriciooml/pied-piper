import { useEffect, useMemo, useState } from "react";
import styles from "./MainPage.module.css";
import { DayStrip } from "../components/DayStrip";
import { DesfileDetail } from "../components/DesfileDetail";
import { DesfileList } from "../components/DesfileList";
import { Header } from "../components/Header";
import { MapView } from "../components/MapView";
import { StaleNotice } from "../components/StaleNotice";
import { useDesfiles, useEdition } from "../hooks/useDesfiles";
import { useAuth } from "../hooks/useAuth";
import { useUrlParam } from "../hooks/useUrlParam";
import type { ThemeId } from "../theme/themes";
import { daysWithCounts, groupByHour, pickInitialDay } from "../lib/group";

const todayIso = () => new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" });

interface Props {
  navigate: (path: string) => void;
  theme: ThemeId;
  onToggleTheme: () => void;
}

export function MainPage({ navigate, theme, onToggleTheme }: Props) {
  const { user, logout } = useAuth();
  const { data: desfiles, error, isPending } = useDesfiles();
  const { data: edition } = useEdition();
  const [dayParam, setDayParam] = useUrlParam("day");
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const days = useMemo(() => daysWithCounts(desfiles ?? []), [desfiles]);
  const day = dayParam && days.some((d) => d.date === dayParam) ? dayParam : pickInitialDay(days, todayIso());
  const groups = useMemo(() => (day && desfiles ? groupByHour(desfiles, day) : []), [desfiles, day]);
  const visible = useMemo(() => groups.flatMap((g) => g.desfiles), [groups]);
  const selected = visible.find((d) => d.id === selectedId) ?? null;

  // Selecting in the map scrolls the list to the same Desfile.
  useEffect(() => {
    if (selectedId !== null) {
      document.querySelector(`[data-desfile-id="${selectedId}"]`)?.scrollIntoView?.({ block: "nearest" });
    }
  }, [selectedId]);

  const selectDay = (date: string) => {
    setSelectedId(null);
    setDayParam(date);
  };

  return (
    <div className={styles.app}>
      <div className={styles.top}>
        <Header
          edition={edition}
          theme={theme}
          onToggleTheme={onToggleTheme}
          user={user}
          onLogin={() => navigate("/entrar")}
          onLogout={logout}
          onAdmin={() => navigate("/admin")}
          onRoteiros={() => navigate("/roteiros")}
        />
        <StaleNotice edition={edition} />
        {days.length > 0 && day && <DayStrip days={days} selected={day} onSelect={selectDay} />}
      </div>

      {isPending && <p className={styles.status}>Carregando blocos…</p>}
      {error && <p className={styles.status}>Não foi possível carregar os blocos. Tente de novo em instantes.</p>}

      {desfiles && (
        <div className={styles.body}>
          <div className={styles.mapArea}>
            <MapView desfiles={visible} selectedId={selectedId} theme={theme} onSelect={setSelectedId} />
          </div>
          <div className={styles.listArea}>
            <DesfileList groups={groups} selectedId={selectedId} onSelect={setSelectedId} />
            {selected && <DesfileDetail desfile={selected} onClose={() => setSelectedId(null)} user={user} navigate={navigate} />}
          </div>
        </div>
      )}

      <footer className={styles.footer}>
        Fonte: {edition?.source ?? "Prefeitura de Belo Horizonte"}. Horários e locais podem mudar.
      </footer>
    </div>
  );
}
