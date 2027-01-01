import { Component, type ReactNode } from 'react';
import { blog, diagText } from '../debug';

export default class ErrorBoundary extends Component<{ children: ReactNode }, { error: Error | null }> {
  declare props: { children: ReactNode };
  state = { error: null as Error | null };
  static getDerivedStateFromError(error: Error) { return { error }; }
  componentDidCatch(error: Error, info: { componentStack?: string }) {
    blog('error', 'react:error-boundary', { message: error.message, stack: error.stack?.slice(0, 800), componentStack: info.componentStack?.slice(0, 500) });
  }
  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div style={{ minHeight: '100dvh', display: 'grid', placeItems: 'center', background: '#022c22', color: '#fef9c3', fontFamily: 'system-ui,sans-serif', padding: 20 }}>
        <div style={{ maxWidth: 560, width: '100%' }}>
          <h1 style={{ fontSize: 22 }}>🍌 O jogo travou</h1>
          <p style={{ fontSize: 15 }}>Algo deu errado aqui. Recarregue a página; se voltar a acontecer, copie o diagnóstico e envie para quem cuida do jogo.</p>
          <button onClick={() => location.reload()} style={{ padding: '12px 18px', borderRadius: 12, border: 0, background: '#facc15', fontWeight: 800 }}>Recarregar</button>
          <button onClick={() => { navigator.clipboard?.writeText(diagText()).catch(() => {}); }} style={{ padding: '12px 18px', borderRadius: 12, border: 0, background: '#14532d', color: '#fef9c3', fontWeight: 800, marginLeft: 8 }}>Copiar diagnóstico</button>
          <details style={{ marginTop: 12 }}>
            <summary style={{ cursor: 'pointer' }}>Detalhes técnicos</summary>
            <pre style={{ whiteSpace: 'pre-wrap', fontSize: 11, maxHeight: '40vh', overflow: 'auto', background: '#0008', padding: 10, borderRadius: 10 }}>{diagText()}</pre>
          </details>
        </div>
      </div>
    );
  }
}
