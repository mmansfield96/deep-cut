import { useState } from 'react';
import Logo from '../Logo.jsx';
import { ask, getPlayerId } from '../socket.js';
import { navigate } from '../navigate.js';

export default function Home() {
  const [busy, setBusy] = useState(false);

  async function createRoom() {
    setBusy(true);
    const { code } = await ask('createRoom', { playerId: getPlayerId() });
    navigate(`/room/${code}`);
  }

  return (
    <main className="screen center">
      <Logo />
      <p className="tagline">Name something nobody else would. Rare answers score big.</p>
      <button className="primary" onClick={createRoom} disabled={busy}>
        {busy ? 'Creating…' : 'Create a room'}
      </button>
    </main>
  );
}
