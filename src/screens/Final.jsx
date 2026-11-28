import { useState } from 'react';
import { socket } from '../socket.js';
import { rankPlayers } from '../ranking.js';
import GameChart from './GameChart.jsx';

// The final leaderboard: everyone's total, ranked. Players on the same
// score share a place. The host can start a new game in the same room.
export default function Final({ state, playerId }) {
  const [starting, setStarting] = useState(false);
  const isHost = state.hostId === playerId;
  const ranked = rankPlayers(state.players);
  const me = ranked.find((p) => p.id === playerId);
  const top = ranked.filter((p) => p.rank === 1);

  const headline =
    top.length === 1
      ? `${top[0].id === playerId ? 'You win' : `${top[0].name} wins`} with ${top[0].score} pts!`
      : `It's a tie! ${top.map((p) => (p.id === playerId ? 'You' : p.name)).join(' & ')} on ${top[0].score} pts`;

  function playAgain() {
    setStarting(true);
    socket.emit('startGame');
  }

  return (
    <main className="screen question final">
      <p className="label">Game over · Final leaderboard</p>
      <h2 className="prompt">{headline}</h2>
      {me && (
        <p className="tagline">
          You finished <strong>#{me.rank}</strong> of {ranked.length} with {me.score} pts.
        </p>
      )}

      {me?.history?.length > 0 && <GameChart history={me.history} />}

      <ol className="score-list leaderboard" aria-label="Final scores">
        {ranked.map((p) => (
          <li key={p.id} className={`${p.id === playerId ? 'me' : ''} ${p.rank <= 3 ? `place-${p.rank}` : ''}`}>
            <span className="rank">{p.rank}</span>
            <span className="player-name">
              {p.name}
              {p.id === playerId && <span className="tag">you</span>}
              {!p.connected && <span className="tag">left</span>}
            </span>
            <span className="score">{p.score} pts</span>
          </li>
        ))}
      </ol>

      {isHost ? (
        <button className="primary play-again" onClick={playAgain} disabled={starting}>
          {starting ? 'Starting…' : 'Play again'}
        </button>
      ) : (
        <p className="tagline center-text">Waiting for the host to start another game…</p>
      )}
    </main>
  );
}
