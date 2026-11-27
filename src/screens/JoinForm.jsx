import { useState } from 'react';
import Logo from '../Logo.jsx';
import { ask, getPlayerId } from '../socket.js';

export default function JoinForm({ code, isHost, onJoined }) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError('');
    const res = await ask('joinRoom', { code, playerId: getPlayerId(), name });
    setBusy(false);
    if (res.error) return setError(res.error);
    onJoined(res);
  }

  return (
    <main className="screen center">
      <Logo small />
      <p className="tagline">
        {isHost ? `You're the host of room ${code}.` : `Joining room ${code}.`} What should we call you?
      </p>
      <form className="join-form" onSubmit={submit}>
        <label htmlFor="name" className="sr-only">Your name</label>
        <input
          id="name"
          className="text-input"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          maxLength={20}
          autoComplete="nickname"
          autoFocus
        />
        <button className="primary" type="submit" disabled={busy || !name.trim()}>
          {isHost ? 'Open the lobby' : 'Join'}
        </button>
      </form>
      {error && <p className="error" role="alert">{error}</p>}
      {!isHost && <p className="hint">Coming back? Type the same name to pick up where you left off.</p>}
    </main>
  );
}
