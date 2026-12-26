import { type FormEvent, useEffect, useState } from "react";
import { ApiError, api } from "../api";
import styles from "../components/Form.module.css";
import { useAuth } from "../hooks/useAuth";

export function InvitePage({ token, onDone }: { token: string; onDone: () => void }) {
  const { login } = useAuth();
  const [valid, setValid] = useState<boolean | null>(null);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [again, setAgain] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    api.invite.check(token).then(() => setValid(true), () => setValid(false));
  }, [token]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (password !== again) return setError("As senhas não são iguais.");
    setBusy(true);
    try {
      await api.invite.accept(token, username.trim(), password);
      await login(username.trim(), password);
      onDone();
    } catch (e) {
      setError(e instanceof ApiError && e.status === 422 ? "Use 3 a 32 letras, números, ponto, hífen ou _ no usuário, e pelo menos 8 caracteres na senha." : e instanceof Error ? e.message : "Não foi possível criar a conta.");
    } finally {
      setBusy(false);
    }
  }

  if (valid === null) return <p className={styles.page}>Verificando convite…</p>;
  if (!valid) {
    return (
      <div className={styles.page}>
        <h1 className={styles.title}>Convite inválido</h1>
        <p className={styles.lead}>Este convite já foi usado ou expirou. Peça um novo a quem administra o app.</p>
        <button className={`${styles.button} ${styles.secondary}`} onClick={onDone}>Ir ao mapa</button>
      </div>
    );
  }
  return (
    <form className={styles.page} onSubmit={submit}>
      <h1 className={styles.title}>Criar sua conta</h1>
      <p className={styles.lead}>Escolha um usuário e uma senha. Este convite só funciona uma vez.</p>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <label className={styles.field}>
        <span className={styles.label}>Usuário</span>
        <input className={styles.input} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" required />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Senha</span>
        <input className={styles.input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" required />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Repita a senha</span>
        <input className={styles.input} type="password" value={again} onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" required />
      </label>
      <button className={styles.button} disabled={busy}>Criar conta</button>
    </form>
  );
}
