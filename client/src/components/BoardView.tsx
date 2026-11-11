/**
 * Plateau : 3D (Three.js, chargé à la demande) si le navigateur sait faire du
 * WebGL, sinon le plateau 2D. Le choix 2D/3D est mémorisé par appareil.
 */
import { Component, Suspense, lazy, useState, type ReactNode } from 'react';
import type { RoomView } from '@shared/types';
import { Board } from './Board';

const Board3D = lazy(() => import('./board3d/Board3D'));
const KEY = 'hfh:board-mode';

function hasWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

class Boundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

export function useBoardMode() {
  const [mode, setMode] = useState<'3d' | '2d'>(() => {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === '2d' || saved === '3d') return saved;
    } catch { /* stockage indisponible */ }
    return hasWebGL() ? '3d' : '2d';
  });
  const toggle = () => {
    const next = mode === '3d' ? '2d' : '3d';
    setMode(next);
    try { localStorage.setItem(KEY, next); } catch { /* ignore */ }
  };
  return { mode, toggle };
}

interface Props {
  view: RoomView;
  mode: '3d' | '2d';
  focusId?: string | null;
  sound?: boolean;
  soundFor?: string | null;
  className?: string;
}

export function BoardView({ view, mode, focusId, sound, soundFor, className }: Props) {
  const common = { board: view.board, alt: view.alt, layout: view.layout, players: view.players, currentId: view.currentPlayerId, focusId, sound, soundFor, className };
  const flat = <Board {...common} />;
  if (mode === '2d') return flat;
  return (
    <Boundary fallback={flat}>
      <Suspense fallback={flat}>
        <Board3D {...common} />
      </Suspense>
    </Boundary>
  );
}
