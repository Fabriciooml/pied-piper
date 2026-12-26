import { useState } from "react";
import { useBlocoTags, useTagActions, useTagOptions } from "../hooks/useTags";
import type { BlocoTag, Desfile, Me } from "../types";
import styles from "./TagEditor.module.css";

const LGBT_LABEL = "LGBT+ friendly";
const tagLabel = (tag: BlocoTag) => (tag.kind === "lgbt" ? LGBT_LABEL : tag.value);

/**
 * The tags of a bloco. They come from users, not from the Prefeitura, and the UI says so.
 * An LGBT+ tag can only say "friendly": no tag means nobody has said anything, never "not friendly".
 */
export function TagEditor({ desfile, user }: { desfile: Desfile; user: Me | null }) {
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { data: tags = [] } = useBlocoTags(desfile.bloco_id);
  const { data: options } = useTagOptions();
  const { add, remove } = useTagActions(desfile.bloco_id);

  const find = (kind: "style" | "lgbt", value: string) => tags.find((t) => t.kind === kind && t.value === value);
  const canRemove = (tag: BlocoTag) => !!user && (user.is_admin || tag.added_by === user.username);

  async function toggle(kind: "style" | "lgbt", value: string) {
    setError(null);
    const existing = find(kind, value);
    try {
      if (existing) await remove.mutateAsync(existing.id);
      else await add.mutateAsync({ kind, value });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar a marcação.");
    }
  }

  const chip = (kind: "style" | "lgbt", value: string, label: string) => {
    const existing = find(kind, value);
    const locked = !!existing && !canRemove(existing);
    return (
      <button
        key={`${kind}:${value}`}
        className={`${styles.chip} ${existing ? styles.chipOn : ""}`}
        aria-pressed={!!existing}
        disabled={locked}
        title={existing ? `Marcado por ${existing.added_by}${locked ? ". Só quem marcou ou um admin tira." : ""}` : undefined}
        onClick={() => toggle(kind, value)}
      >
        {label}
      </button>
    );
  };

  return (
    <section className={styles.box} aria-label="Marcações de usuários">
      <div className={styles.label}>
        Marcações <span className={styles.unofficial}>de usuários · não oficial</span>
      </div>
      {tags.length === 0 ? (
        <div className={styles.none}>Ninguém marcou este bloco ainda.</div>
      ) : (
        <div className={styles.chips}>
          {tags.map((tag) => (
            <span key={tag.id} className={styles.tag} title={`Marcado por ${tag.added_by}`}>{tagLabel(tag)}</span>
          ))}
        </div>
      )}

      {user && !editing && <button className={styles.edit} onClick={() => setEditing(true)}>Marcar este bloco</button>}
      {user && editing && (
        <div className={styles.panel}>
          <div className={styles.chips}>
            {(options?.styles ?? []).map((style) => chip("style", style, style))}
            {chip("lgbt", "friendly", LGBT_LABEL)}
          </div>
          <p className={styles.hint}>Marque só o que você sabe. Sem marcação quer dizer que ninguém disse nada, não que o bloco não é.</p>
          {error && <p className={styles.error} role="alert">{error}</p>}
          <button className={styles.edit} onClick={() => setEditing(false)}>Pronto</button>
        </div>
      )}
    </section>
  );
}
