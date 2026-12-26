import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../hooks/useAuth";
import type { AccountRow, DuplicateBloco, DuplicatePair, SnapshotRow } from "../types";
import styles from "./AdminPage.module.css";

const when = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "—";

export function AdminPage({ onBack }: { onBack: () => void }) {
  const { user, loading } = useAuth();
  const [snapshots, setSnapshots] = useState<SnapshotRow[]>([]);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [duplicates, setDuplicates] = useState<DuplicatePair[]>([]);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    // Each part loads on its own, so one failing request does not blank the whole page.
    const [s, a, d] = await Promise.allSettled([api.admin.snapshots(), api.admin.accounts(), api.admin.duplicates()]);
    if (s.status === "fulfilled") setSnapshots(s.value);
    if (a.status === "fulfilled") setAccounts(a.value);
    if (d.status === "fulfilled") setDuplicates(d.value);
    if ([s, a, d].some((r) => r.status === "rejected")) setMessage("Parte da página não carregou. Tente atualizar.");
  }, []);

  useEffect(() => {
    if (user?.is_admin) void load();
  }, [user, load]);

  if (loading) return <p className={styles.page}>Carregando…</p>;
  if (!user?.is_admin) {
    return (
      <div className={styles.page}>
        <button className={styles.back} onClick={onBack}>← Voltar</button>
        <p>Esta página é só para quem administra o app.</p>
      </div>
    );
  }

  async function pull() {
    setBusy(true);
    setMessage(null);
    try {
      const result = await api.admin.pull();
      setMessage(`Importação concluída: ${result.desfile_count} desfiles${result.unchanged ? " (sem mudanças)" : ""}.`);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "A importação falhou.");
    } finally {
      setBusy(false);
    }
  }

  async function merge(keep: DuplicateBloco, drop: DuplicateBloco) {
    if (!confirm(`Juntar “${drop.name}” em “${keep.name}”? Os desfiles e as marcações passam para “${keep.name}”.`)) return;
    try {
      await api.admin.merge(keep.id, drop.id);
      await load();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível juntar os blocos.");
    }
  }

  async function notDuplicate(pair: DuplicatePair) {
    await api.admin.notDuplicate(pair.a.id, pair.b.id);
    await load();
  }

  async function createInvite() {
    const invite = await api.admin.createInvite();
    setInviteLink(`${location.origin}/convite/${invite.token}`);
  }

  return (
    <div className={styles.page}>
      <button className={styles.back} onClick={onBack}>← Voltar ao mapa</button>

      <section className={styles.section}>
        <h2 className={styles.heading}>Dados da Prefeitura</h2>
        <div className={styles.row}>
          <button className={styles.action} onClick={pull} disabled={busy}>Atualizar agora</button>
          {message && <span role="status">{message}</span>}
        </div>
        <ul className={styles.list}>
          {snapshots.slice(0, 5).map((s) => (
            <li key={s.id} className={styles.item}>
              #{s.id} · {when(s.finished_at ?? s.started_at)} ·{" "}
              {s.status === "ok" ? `${s.desfile_count} desfiles` : <span className={styles.bad}>{s.status === "failed" ? `falhou: ${s.error ?? ""}` : "em andamento"}</span>}
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Convites</h2>
        <button className={styles.action} onClick={createInvite}>Criar convite</button>
        {inviteLink && (
          <div className={styles.linkBox}>
            <div className={styles.muted}>Copie e envie. Vale por alguns dias e só funciona uma vez.</div>
            <div data-testid="invite-link">{inviteLink}</div>
          </div>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Possíveis blocos repetidos</h2>
        <p className={styles.muted}>Nomes parecidos. Nada é juntado sozinho: confira cada par.</p>
        {duplicates.length === 0 && <p>Nenhum par para conferir.</p>}
        <ul className={styles.list}>
          {duplicates.map((pair) => (
            <li key={`${pair.a.id}-${pair.b.id}`} className={styles.item}>
              <div><strong>{pair.a.name}</strong> <span className={styles.muted}>({pair.a.desfiles} desfiles, {pair.a.tags} marcações)</span></div>
              <div><strong>{pair.b.name}</strong> <span className={styles.muted}>({pair.b.desfiles} desfiles, {pair.b.tags} marcações)</span></div>
              <div className={styles.row} style={{ marginTop: "var(--space-2)" }}>
                <button className={styles.small} onClick={() => merge(pair.a, pair.b)}>Manter “{pair.a.name}”</button>
                <button className={styles.small} onClick={() => merge(pair.b, pair.a)}>Manter “{pair.b.name}”</button>
                <button className={styles.small} onClick={() => notDuplicate(pair)}>São blocos diferentes</button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className={styles.section}>
        <h2 className={styles.heading}>Contas</h2>
        <ul className={styles.list}>
          {accounts.map((a) => (
            <li key={a.username} className={styles.item}>
              {a.username}{a.is_admin ? " · admin" : ""} <span className={styles.muted}>desde {when(a.created_at)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
