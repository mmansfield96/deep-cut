import { useState } from 'react';
import Logo from '../Logo.jsx';
import { socket } from '../socket.js';

export default function Lobby({ state, playerId }) {
  const [copied, setCopied] = useState(false);
  const isHost = state.hostId === playerId;
  const link = `${window.location.origin}/room/${state.code}`;

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this link:', link);
    }
  }

  function startGame() {
    alert('Starting the game comes in step 3.');
  }

  return (
    <main className="screen lobby">
      <Logo small />

      <section className="panel">
        <p className="label">Room code</p>
        <p className="room-code">{state.code}</p>
        <div className="link-row">
          <span className="link-text">{link}</span>
          <button className="secondary" onClick={copyLink}>{copied ? 'Copied!' : 'Copy link'}</button>
        </div>
      </section>

      <section className="panel">
        <p className="label">
          Players ({state.players.length})
        </p>
        <ul className="player-list">
          {state.players.map((p) => (
            <li key={p.id} className={p.connected ? '' : 'away'}>
              <span className="player-name">
                {p.name}
                {p.id === playerId && <span className="tag">you</span>}
                {p.id === state.hostId && <span className="tag">host</span>}
                {!p.connected && <span className="tag">away</span>}
              </span>
              {isHost && p.id !== playerId && (
                <button
                  className="link-button"
                  onClick={() => socket.emit('removePlayer', { targetId: p.id })}
                  aria-label={`Remove ${p.name}`}
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      {isHost ? (
        <button className="primary" onClick={startGame}>Start game</button>
      ) : (
        <p className="tagline">Waiting for the host to start the game…</p>
      )}
    </main>
  );
}
