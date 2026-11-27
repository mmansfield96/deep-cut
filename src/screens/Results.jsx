import { useServerNow } from '../clock.js';
import Scoreboard from './Scoreboard.jsx';

// Shown to everyone when the clock runs out: what each person said, and the
// top 5 scores so far. Step 4 adds points and sorts answers rarest first.
export default function Results({ state, playerId }) {
  const now = useServerNow();
  const secondsLeft = Math.max(0, Math.ceil((state.resultsEndAt - now) / 1000));
  const isLast = state.questionIndex + 1 >= state.totalQuestions;

  return (
    <main className="screen question">
      <p className="label">Question {state.questionIndex + 1} of {state.totalQuestions} · Results</p>
      <h2 className="prompt">{state.prompt}</h2>
      <div className="results-layout">
      <Scoreboard players={state.players} playerId={playerId} />
      <ul className="player-list results-answers">
        {state.results.map((r) => (
          <li key={r.playerId}>
            <span className="player-name">
              {r.name}
              {r.playerId === playerId && <span className="tag">you</span>}
            </span>
            <span className={r.answer ? 'answer' : 'answer none'}>{r.answer ?? 'No answer'}</span>
          </li>
        ))}
      </ul>
      </div>
      <p className="tagline center-text">
        {isLast ? 'Final scores' : 'Next question'} in {secondsLeft}…
      </p>
    </main>
  );
}
