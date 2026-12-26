import { useState } from "react";
import { ApiError, api } from "../api";
import { useAuth } from "../hooks/useAuth";
import { useRoteiro, useRoteiroActions } from "../hooks/useRoteiros";
import { longDate } from "../lib/dates";
import { directionsUrl } from "../lib/links";
import { ago, groupEntries, moveWithinDay } from "../lib/roteiro";
import { describeHop, formatWalk, hopBetween } from "../lib/travel";
import { NextStop } from "../components/NextStop";
import type { Roteiro, RoteiroEntry } from "../types";
import styles from "./Roteiros.module.css";

export function RoteiroPage({ id, navigate }: { id: string; navigate: (path: string) => void }) {
  const { user } = useAuth();
  const { data: roteiro, error, isPending } = useRoteiro(id);
  const actions = useRoteiroActions(id);
  const [message, setMessage] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState(false);
  const canEdit = !!user;

  if (isPending) return <p className={styles.page}>Carregando roteiro…</p>;
  if (error || !roteiro) {
    const gone = error instanceof ApiError && error.status === 404;
    return (
      <div className={styles.page}>
        <button className={styles.back} onClick={() => navigate("/")}>← Voltar ao mapa</button>
        <p className={styles.error}>{gone ? "Este roteiro não existe mais, ou o link está errado." : "Não foi possível carregar o roteiro."}</p>
      </div>
    );
  }

  async function copyLink() {
    const link = `${location.origin}/r/${id}`;
    try {
      await navigator.clipboard.writeText(link);
      setMessage("Link copiado.");
    } catch {
      setMessage(`Copie este link: ${link}`);
    }
  }

  async function removeRoteiro() {
    if (!confirm("Apagar este roteiro para todo mundo?")) return;
    try {
      await api.roteiros.remove(id);
      navigate("/roteiros");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Não foi possível apagar.");
    }
  }

  return (
    <div className={styles.page}>
      <button className={styles.back} onClick={() => navigate(user ? "/roteiros" : "/")}>← {user ? "Roteiros" : "Voltar ao mapa"}</button>

      {editingTitle ? (
        <TitleEditor
          title={roteiro.title}
          onSave={async (title) => { await actions.rename.mutateAsync(title); setEditingTitle(false); }}
          onCancel={() => setEditingTitle(false)}
        />
      ) : (
        <h1 className={styles.title}>{roteiro.title}</h1>
      )}
      <p className={styles.meta}>Editado por {roteiro.updated_by} {ago(roteiro.updated_at)} · {roteiro.edition_year}</p>

      {!canEdit && (
        <p className={styles.notice}>
          Você está só olhando. <a className={styles.link} href="/entrar" onClick={(e) => { e.preventDefault(); navigate("/entrar"); }}>Entre</a> para editar.
        </p>
      )}
      {message && <p className={styles.notice} role="status">{message}</p>}

      <div className={styles.tools} style={{ marginBottom: "var(--space-3)" }}>
        <button className={styles.plain} onClick={copyLink}>Copiar link</button>
        {canEdit && <button className={styles.plain} onClick={() => setEditingTitle(true)}>Renomear</button>}
        {canEdit && <button className={styles.plain} onClick={removeRoteiro}>Apagar</button>}
      </div>

      <NextStop entries={roteiro.entries} canEdit={canEdit} onDone={(entryId) => actions.done.mutate({ entryId, done: true })} />

      {roteiro.entries.length === 0 && <p className={styles.meta}>Nenhuma parada ainda. Escolha um bloco no mapa e toque em “Adicionar ao roteiro”.</p>}

      {groupEntries(roteiro.entries).map((group) => (
        <section key={group.date ?? "fora"}>
          <h2 className={styles.day}>{group.date ? longDate(group.date) : "Fora da programação"}</h2>
          {group.entries.map((entry, i) => {
            const hop = i > 0 ? hopBetween(group.entries[i - 1], entry) : null;
            return (
              <div key={entry.id}>
                {hop && (
                  <div className={`${styles.hop} ${hop.status !== "ok" ? styles.hopWarn : ""}`} role={hop.status === "ok" ? undefined : "note"}>
                    <span aria-hidden="true">↓</span> {describeHop(hop)}
                    <span className={styles.tag}>estimativa</span>
                  </div>
                )}
                <EntryRow entry={entry} roteiro={roteiro} canEdit={canEdit} actions={actions} />
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

function TitleEditor({ title, onSave, onCancel }: { title: string; onSave: (title: string) => Promise<void>; onCancel: () => void }) {
  const [value, setValue] = useState(title);
  return (
    <form className={styles.row} onSubmit={(e) => { e.preventDefault(); if (value.trim()) void onSave(value.trim()); }}>
      <input className={styles.input} value={value} onChange={(e) => setValue(e.target.value)} aria-label="Nome do roteiro" maxLength={80} autoFocus />
      <button className={styles.action}>Salvar</button>
      <button type="button" className={styles.plain} onClick={onCancel}>Cancelar</button>
    </form>
  );
}

type Actions = ReturnType<typeof useRoteiroActions>;

// How long the group might stay at a bloco; the next-stop check uses it because PBH gives no end time.
const STAY_OPTIONS = [30, 45, 60, 90, 120, 180, 240];

function EntryRow({ entry, roteiro, canEdit, actions }: { entry: RoteiroEntry; roteiro: Roteiro; canEdit: boolean; actions: Actions }) {
  const [note, setNote] = useState(entry.note);
  const gone = entry.bloco === null;
  const up = moveWithinDay(roteiro.entries, entry.id, -1);
  const down = moveWithinDay(roteiro.entries, entry.id, 1);

  return (
    <div className={`${styles.entry} ${entry.done ? styles.done : ""}`} data-entry-id={entry.id}>
      <div className={styles.time}>{entry.time ?? "—"}</div>
      <div>
        <span className={styles.name}>{entry.bloco ?? "Bloco fora da programação"}</span>
        <span className={styles.place}>{gone ? "Este desfile não está mais na lista da Prefeitura." : entry.neighborhood || entry.address}</span>

        {entry.done && <div className={styles.who}>Feito{entry.done_by ? ` por ${entry.done_by}` : ""}</div>}

        {canEdit ? (
          <input
            className={styles.noteInput}
            value={note}
            placeholder="Anotação (opcional)"
            aria-label={`Anotação de ${entry.bloco ?? "item"}`}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
            onBlur={() => note !== entry.note && actions.note.mutate({ entryId: entry.id, note })}
          />
        ) : (
          entry.note && <div className={styles.note}>{entry.note}</div>
        )}

        <div className={styles.tools}>
          {canEdit && (
            <label className={styles.check}>
              <input type="checkbox" checked={entry.done} onChange={(e) => actions.done.mutate({ entryId: entry.id, done: e.target.checked })} />
              Já fui
            </label>
          )}
          {canEdit && !gone && (
            <label className={styles.stay}>
              Ficamos
              <select
                value={entry.stay_minutes}
                onChange={(e) => actions.stay.mutate({ entryId: entry.id, minutes: Number(e.target.value) })}
                aria-label={`Tempo em ${entry.bloco}`}
              >
                {STAY_OPTIONS.map((m) => <option key={m} value={m}>{formatWalk(m)}</option>)}
              </select>
            </label>
          )}
          {!gone && entry.lat !== null && entry.lng !== null && (
            <a className={styles.link} href={directionsUrl({ lat: entry.lat, lng: entry.lng })} target="_blank" rel="noreferrer">Como chegar</a>
          )}
          {canEdit && (
            <>
              <button className={styles.plain} disabled={!up} onClick={() => up && actions.reorder.mutate(up)} aria-label={`Subir ${entry.bloco ?? "item"}`}>↑</button>
              <button className={styles.plain} disabled={!down} onClick={() => down && actions.reorder.mutate(down)} aria-label={`Descer ${entry.bloco ?? "item"}`}>↓</button>
              <button className={styles.plain} onClick={() => actions.remove.mutate(entry.id)} aria-label={`Remover ${entry.bloco ?? "item"}`}>Remover</button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
