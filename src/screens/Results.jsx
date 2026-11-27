import { useServerNow } from '../clock.js';

// Shown to everyone when the clock runs out. Step 4 adds points and
// sorts the answers rarest first; for now it lists what each person said.
export default function Results({ state, playerId }) {
  const now = useServerNow();
  const secondsLeft = Math.max(0, Math.ceil((state.resultsEndAt - now) / 1000));
  const isLast = state.questionIndex + 1 >= state.totalQuestions;

  return (
    <main className="screen question">
      <p className="label">Question {state.questionIndex + 1} of {state.totalQuestions} · Results</p>
      <h2 className="prompt">{state.prompt}</h2>
      <ul className="player-list">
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
      <p className="tagline center-text">
        {isLast ? 'Final scores' : 'Next question'} in {secondsLeft}…
      </p>
    </main>
  );
}
