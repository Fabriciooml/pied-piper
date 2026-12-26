import { type FormEvent, useState } from "react";
import { useAddEntry, useCreateRoteiro, useRoteiros } from "../hooks/useRoteiros";
import type { Desfile, Me } from "../types";
import styles from "./AddToRoteiro.module.css";

interface Props {
  desfile: Desfile;
  user: Me | null;
  navigate: (path: string) => void;
}

/** Puts a Desfile into one of the shared Roteiros, or into a new one. */
export function AddToRoteiro({ desfile, user, navigate }: Props) {
  const [open, setOpen] = useState(false);
  const [added, setAdded] = useState<{ id: string; title: string } | null>(null);
  const [newTitle, setNewTitle] = useState("");
  const [error, setError] = useState<string | null>(null);
  const roteiros = useRoteiros(open && !!user);
  const addEntry = useAddEntry();
  const createRoteiro = useCreateRoteiro();

  if (!user) {
    return (
      <div className={styles.box}>
        <button className={styles.open} onClick={() => navigate("/entrar")}>Entrar para adicionar ao roteiro</button>
      </div>
    );
  }

  async function addTo(id: string, title: string) {
    setError(null);
    try {
      await addEntry.mutateAsync({ roteiroId: id, pbhId: desfile.id });
      setAdded({ id, title });
      setOpen(false);
    } catch {
      setError("Não foi possível adicionar. Tente de novo.");
    }
  }

  async function createAndAdd(event: FormEvent) {
    event.preventDefault();
    if (!newTitle.trim()) return;
    try {
      const roteiro = await createRoteiro.mutateAsync(newTitle.trim());
      setNewTitle("");
      await addTo(roteiro.id, roteiro.title);
    } catch {
      setError("Não foi possível criar o roteiro.");
    }
  }

  if (added) {
    return (
      <div className={styles.box}>
        <p className={styles.done} role="status">
          Adicionado a “{added.title}”.{" "}
          <button className={styles.link} onClick={() => navigate(`/r/${added.id}`)}>Abrir roteiro</button>
        </p>
      </div>
    );
  }

  if (!open) {
    return (
      <div className={styles.box}>
        <button className={styles.open} onClick={() => setOpen(true)}>Adicionar ao roteiro</button>
      </div>
    );
  }

  return (
    <div className={styles.box}>
      <div className={styles.panel}>
        <h3 className={styles.heading}>Adicionar a qual roteiro?</h3>
        {roteiros.isPending && <p>Carregando…</p>}
        <ul className={styles.list}>
          {roteiros.data?.map((r) => (
            <li key={r.id}>
              <button className={styles.choice} onClick={() => addTo(r.id, r.title)}>{r.title} · {r.entry_count}</button>
            </li>
          ))}
        </ul>
        <form className={styles.form} onSubmit={createAndAdd}>
          <input className={styles.input} value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Novo roteiro" aria-label="Nome do novo roteiro" maxLength={80} />
          <button className={styles.create}>Criar e adicionar</button>
        </form>
        {error && <p className={styles.error} role="alert">{error}</p>}
      </div>
    </div>
  );
}
