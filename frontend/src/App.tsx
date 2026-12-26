import { InvitePage } from "./pages/InvitePage";
import { LoginPage } from "./pages/LoginPage";
import { AdminPage } from "./pages/AdminPage";
import { MainPage } from "./pages/MainPage";
import { RoteirosPage } from "./pages/RoteirosPage";
import { RoteiroPage } from "./pages/RoteiroPage";
import { usePath } from "./hooks/usePath";
import { useTheme } from "./hooks/useTheme";

/** Picks the page from the URL path. Small enough that no router library is needed. */
export default function App() {
  const [path, navigate] = usePath();
  // The theme applies to every page, so it is set here and not inside one page.
  const { theme, next } = useTheme();
  const home = () => navigate("/");

  if (path.startsWith("/convite/")) return <InvitePage token={path.slice("/convite/".length)} onDone={home} />;
  if (path === "/entrar") return <LoginPage onDone={home} />;
  if (path === "/roteiros") return <RoteirosPage navigate={navigate} />;
  if (path.startsWith("/r/")) return <RoteiroPage key={path} id={path.slice("/r/".length)} navigate={navigate} />;
  if (path === "/admin") return <AdminPage onBack={home} />;
  return <MainPage navigate={navigate} theme={theme} onToggleTheme={next} />;
}
