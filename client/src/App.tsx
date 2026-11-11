import { Navigate, Route, Routes, useParams } from 'react-router-dom';
import { AlbumPage } from './pages/AlbumPage';
import { AgeGate } from './components/AgeGate';
import { ConnectionBadge, Toasts } from './components/Common';
import { useFullscreenKey } from './lib/fullscreen';
import { BoardScreen } from './pages/BoardScreen';
import { Home } from './pages/Home';
import { ProfileSetup } from './pages/ProfileSetup';
import { RoomPage } from './pages/RoomPage';

function JoinRoute() {
  const { code = '' } = useParams();
  return <ProfileSetup mode="join" code={code.toUpperCase()} />;
}

export function App() {
  useFullscreenKey();
  return (
    <div className="relative min-h-[100dvh] overflow-x-hidden">
      <div className="relative z-10">
        <AgeGate>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/create" element={<ProfileSetup mode="create" />} />
            <Route path="/join/:code" element={<JoinRoute />} />
            <Route path="/room/:code" element={<RoomPage />} />
            <Route path="/board/:code" element={<BoardScreen />} />
            <Route path="/album/:id" element={<AlbumPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AgeGate>
      </div>
      <Toasts />
      <ConnectionBadge />
    </div>
  );
}
