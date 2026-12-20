/* Solarscribe · © 2026 AdamGhostAwad · All rights reserved */
import { Component, ReactNode } from 'react';
import { ssStore } from '../utils/storage';

interface State {
  failed: boolean;
}

/** If something in the interface throws, show a way out instead of a blank (black in dark mode) window. */
export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };
  static getDerivedStateFromError(): State {
    return { failed: true };
  }
  componentDidCatch(e: unknown): void {
    console.error('Solarscribe crashed while drawing the interface', e);
  }
  private saveCopy = async () => {
    try {
      const data = await ssStore.load();
      const blob = new Blob([JSON.stringify(data)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `solarscribe-rescue-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    } catch {
      alert('Could not read your notebooks. They are still stored on this device; do not clear site data.');
    }
  };
  render() {
    if (!this.state.failed) return this.props.children;
    const btn = { minHeight: 44, padding: '0 18px', borderRadius: 999, border: '1px solid #8886', background: 'transparent', color: 'inherit', font: 'inherit', cursor: 'pointer' } as const;
    return (
      <div role="alert" style={{ position: 'fixed', inset: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, textAlign: 'center', background: '#0b0b0d', color: '#f2f2f4', fontFamily: 'system-ui, sans-serif' }}>
        <h1 style={{ margin: 0, fontSize: 20 }}>Solarscribe hit a problem</h1>
        <p style={{ margin: 0, maxWidth: 420, color: '#a1a1a8' }}>Your notebooks are safe on this device. Try reloading. If it keeps happening, use safe graphics mode.</p>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          <button style={btn} onClick={() => location.reload()}>Reload</button>
          <button style={btn} onClick={() => { location.href = location.pathname + '?safe=1'; }}>Reload in safe graphics mode</button>
          <button style={btn} onClick={this.saveCopy}>Save a copy of my notebooks</button>
        </div>
      </div>
    );
  }
}
