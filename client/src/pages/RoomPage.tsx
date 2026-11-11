/** Aiguillage selon la phase : lobby → jeu → fin. Gère la reprise de session. */
import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { loadSession } from '../lib/session';
import { resume, socket } from '../lib/socket';
import { useGame } from '../lib/store';
import { EndScreen } from './EndScreen';
import { GameView } from './GameView';
import { Lobby } from './Lobby';
import { PhotoFlash } from '../components/PhotoFlash';

export function RoomPage() {
  const { code = '' } = useParams();
  const nav = useNavigate();
  const view = useGame((s) => s.view);
  const kicked = useGame((s) => s.kicked);
  const resumeFailed = useGame((s) => s.resumeFailed);
  const session = loadSession();

  useEffect(() => {
    useGame.setState({ watching: null });
    // Arrivée directe sur l'URL (rechargement) : on reprend la session.
    if (!view || view.code !== code.toUpperCase()) {
      if (session?.code === code.toUpperCase() && socket.connected) resume();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [code]);

  if (kicked) {
    return (
      <Centered emoji="🚪" title="Tu as été exclu·e de la partie">
        <button className="btn-primary" onClick={() => { useGame.setState({ kicked: false }); nav('/'); }}>Retour à l’accueil</button>
      </Centered>
    );
  }
  if (!session || session.code !== code.toUpperCase() || resumeFailed) {
    return (
      <Centered emoji="🌫️" title="Session introuvable" text="La partie est peut-être terminée, ou tu n’en fais pas (encore) partie.">
        <div className="flex gap-2">
          <button className="btn-primary" onClick={() => nav(`/join/${code.toUpperCase()}`)}>Rejoindre {code.toUpperCase()}</button>
          <button className="btn-ghost" onClick={() => nav('/')}>Accueil</button>
        </div>
      </Centered>
    );
  }
  if (!view || view.code !== code.toUpperCase()) return <Centered emoji="💨" title="Connexion à la partie…" />;
  if (view.phase === 'lobby') return <Lobby view={view} />;
  if (view.phase === 'ended') return <EndScreen view={view} />;
  return <><GameView view={view} /><PhotoFlash view={view} /></>;
}

export function Centered({ emoji, title, text, children }: { emoji: string; title: string; text?: string; children?: React.ReactNode }) {
  return (
    <div className="grid min-h-[100dvh] place-items-center p-6 text-center">
      <div className="space-y-4">
        <div className="mono-emoji text-4xl">{emoji}</div>
        <h1 className="font-display text-2xl font-bold">{title}</h1>
        {text && <p className="max-w-xs text-white/60">{text}</p>}
        {children}
      </div>
    </div>
  );
}
