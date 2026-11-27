import { rankPlayers } from '../ranking.js';

// The top 5 after each round. If you're not in the top 5, your own
// place is shown underneath.
export default function Scoreboard({ players, playerId, limit = 5 }) {
  const ranked = rankPlayers(players);
  const top = ranked.slice(0, limit);
  const lastShown = top[top.length - 1];
  const moreTied = lastShown ? ranked.slice(limit).filter((p) => p.score === lastShown.score).length : 0;
  const mine = ranked.find((p) => p.id === playerId);
  const meOutsideTop = mine && !top.some((p) => p.id === playerId);

  return (
    <section className="panel scoreboard" aria-label={`Top ${limit} scores`}>
      <p className="label">Top {limit}</p>
      <ol className="score-list">
        {top.map((p) => (
          <li key={p.id} className={p.id === playerId ? 'me' : ''}>
            <span className="rank">{p.rank}</span>
            <span className="player-name">
              {p.name}
              {p.id === playerId && <span className="tag">you</span>}
            </span>
            <span className="score">{p.score} pts</span>
          </li>
        ))}
      </ol>
      {moreTied > 0 && (
        <p className="tie-note">+{moreTied} more tied on {lastShown.score} pts</p>
      )}
      {meOutsideTop && (
        <p className="my-rank">
          You're <strong>#{mine.rank}</strong> with {mine.score} pts
        </p>
      )}
    </section>
  );
}
