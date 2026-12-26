import { Component, type ErrorInfo, type ReactNode } from "react";
import styles from "./MapBoundary.module.css";

interface State {
  failed: boolean;
}

/** Keeps a map failure (for example a browser without WebGL2) from taking the whole page down. */
export class MapBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("Mapa:", error.message, info.componentStack);
  }

  render() {
    if (this.state.failed) {
      return <div className={styles.notice}>O mapa não pôde ser mostrado neste aparelho. A lista continua funcionando.</div>;
    }
    return this.props.children;
  }
}
