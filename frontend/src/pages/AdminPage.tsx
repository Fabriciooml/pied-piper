import { useCallback, useEffect, useState } from "react";
import { api } from "../api";
import { useAuth } from "../hooks/useAuth";
import type { AccountRow, SnapshotRow } from "../types";
import styles from "./AdminPage.module.css";

const when = (iso: string | null) =>
  iso ? new Intl.DateTimeFormat("pt-BR", { dateStyle: "short", timeStyle: "short" }).format(new Date(iso)) : "—";

export function AdminPage({ onBack }: { onBack: () => void }) {
  const { user, loading } = useAuth();
  const [snapshots, setSnapshots] = useState<SnapshotRow[]>([]);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [inviteLink, setInviteLink] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    const [s, a] = await Promise.all([api.admin.snapshots(), api.admin.accounts()]);
    setSnapshots(s);
    setAccounts(a);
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
