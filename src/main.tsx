import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import Omega from './Omega';
import { createProgress } from './progress';

const query = new URLSearchParams(location.search);
const dev = import.meta.env.DEV;
const arena = query.get('arena');
const previewArena = dev && (arena === 'rink' || arena === 'bridge') ? arena : undefined;
const previewSplitter = dev && query.get('enemy') === 'splitter';
const previewWalls = dev && (query.get('walls') === '1' || previewSplitter);
const debug = dev && query.get('debug') === '1';
const initialLevel = dev ? query.get('level') : null;
const preview = debug || previewArena || previewWalls || initialLevel !== null;
const progress = createProgress(preview ? Number(initialLevel) : undefined);

function App() {
  const [session, setSession] = useState(0);
  return <Omega key={session} progress={progress} onExit={() => setSession(session + 1)}
    debug={debug} previewArena={previewArena} previewSplitter={previewSplitter} previewWalls={previewWalls}
    initialDebugRoom={debug ? query.get('room') ?? undefined : undefined}
    initialDebugLevel={initialLevel ?? undefined} />;
}

createRoot(document.getElementById('omega')!).render(<App />);
