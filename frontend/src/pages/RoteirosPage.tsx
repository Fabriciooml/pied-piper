import { type FormEvent, useState } from "react";
import styles from "./Roteiros.module.css";
import { useAuth } from "../hooks/useAuth";
import { useCreateRoteiro, useRoteiros } from "../hooks/useRoteiros";
import { ago } from "../lib/roteiro";

export function RoteirosPage({ navigate }: { navigate: (path: string) => void }) {
  const { user, loading } = useAuth();
  const roteiros = useRoteiros(!!user);
  const create = useCreateRoteiro();
  const [title, setTitle] = useState("");

  if (loading) return <p className={styles.page}>Carregando…</p>;
  if (!user) {
    return (
      <div className={styles.page}>
        <button className={styles.back} onClick={() => navigate("/")}>← Voltar ao mapa</button>
        <h1 className={styles.title}>Roteiros</h1>
        <p className={styles.meta}>Entre para ver e criar roteiros.</p>
        <button className={styles.action} onClick={() => navigate("/entrar")}>Entrar</button>
      </div>
    );
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!title.trim()) return;
    const roteiro = await create.mutateAsync(title.trim());
    setTitle("");
    navigate(`/r/${roteiro.id}`);
  }

  return (
    <div className={styles.page}>
      <button className={styles.back} onClick={() => navigate("/")}>← Voltar ao mapa</button>
      <h1 className={styles.title}>Roteiros</h1>
      <p className={styles.meta}>Todo mundo com conta pode editar qualquer roteiro.</p>

      <form className={styles.row} onSubmit={submit}>
        <input className={styles.input} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Nome do novo roteiro" aria-label="Nome do novo roteiro" maxLength={80} />
        <button className={styles.action} disabled={create.isPending}>Criar roteiro</button>
      </form>

      {roteiros.isPending && <p className={styles.meta}>Carregando…</p>}
      {roteiros.error && <p className={styles.error}>Não foi possível carregar os roteiros.</p>}
      {roteiros.data?.length === 0 && <p className={styles.meta}>Nenhum roteiro ainda. Crie o primeiro acima.</p>}
      <ul className={styles.list}>
        {roteiros.data?.map((r) => (
          <li key={r.id}>
            <a className={styles.card} href={`/r/${r.id}`} onClick={(e) => { e.preventDefault(); navigate(`/r/${r.id}`); }}>
              <span className={styles.cardTitle}>{r.title}</span>
              <div className={styles.who}>{r.entry_count} {r.entry_count === 1 ? "parada" : "paradas"} · editado por {r.updated_by} {ago(r.updated_at)}</div>
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
