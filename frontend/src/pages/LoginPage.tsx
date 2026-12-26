import { type FormEvent, useState } from "react";
import styles from "../components/Form.module.css";
import { useAuth } from "../hooks/useAuth";

export function LoginPage({ onDone }: { onDone: () => void }) {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await login(username.trim(), password);
      onDone();
    } catch (e) {
      setError(e instanceof Error && e.message.includes("Muitas") ? e.message : "Usuário ou senha incorretos.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className={styles.page} onSubmit={submit}>
      <h1 className={styles.title}>Entrar</h1>
      <p className={styles.lead}>Só quem recebeu um convite tem conta.</p>
      {error && <p className={styles.error} role="alert">{error}</p>}
      <label className={styles.field}>
        <span className={styles.label}>Usuário</span>
        <input className={styles.input} value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" required />
      </label>
      <label className={styles.field}>
        <span className={styles.label}>Senha</span>
        <input className={styles.input} type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
      </label>
      <button className={styles.button} disabled={busy}>Entrar</button>
      <p><button type="button" className={styles.link} onClick={onDone}>Voltar ao mapa</button></p>
    </form>
  );
}
