import { useEffect, useState } from 'react';
import { ask } from '../socket.js';
import { useServerNow } from '../clock.js';

// The Get-ready lead-in and the question itself. Everything here is timed
// from startsAt and endsAt, which come from the server.
export default function Question({ state, me, initialAnswer }) {
  const now = useServerNow();
  const [draft, setDraft] = useState(initialAnswer ?? '');
  const [locked, setLocked] = useState(initialAnswer ?? null);
  const [goFish, setGoFish] = useState(null); // the last word that wasn't in the word list
  const [error, setError] = useState('');

  // A fresh question clears the previous answer.
  useEffect(() => {
    setDraft(initialAnswer ?? '');
    setLocked(initialAnswer ?? null);
    setGoFish(null);
    setError('');
  }, [state.questionIndex]); // eslint-disable-line react-hooks/exhaustive-deps

  const questionMs = state.endsAt - state.startsAt;
  const beforeStart = now < state.startsAt;
  const remaining = Math.max(0, state.endsAt - now);
  const timeUp = remaining <= 0;
  const header = `Question ${state.questionIndex + 1} of ${state.totalQuestions}`;

  if (beforeStart) {
    const count = Math.ceil((state.startsAt - now) / 1000);
    return (
      <main className="screen center">
        <p className="label">{header}</p>
        <p className="get-ready">Get ready…</p>
        <p className="get-ready-count" aria-live="polite">{count}</p>
      </main>
    );
  }

  if (me?.waiting) {
    return (
      <main className="screen center">
        <p className="label">{header}</p>
        <h2 className="prompt">{state.prompt}</h2>
        <Countdown remaining={remaining} total={questionMs} />
        <p className="tagline">You joined mid-question. You'll play from the next one.</p>
      </main>
    );
  }

  async function submit(e) {
    e.preventDefault();
    if (!draft.trim() || timeUp) return;
    setError('');
    const res = await ask('submitAnswer', { text: draft });
    if (res.notInWordList) return setGoFish(draft.trim());
    if (res.error) return setError(res.error);
    setGoFish(null);
    setLocked(res.answer);
  }

  const changed = draft.trim() && draft.trim() !== locked;

  return (
    <main className="screen question">
      <p className="label">{header}</p>
      <h2 className="prompt">{state.prompt}</h2>
      <Countdown remaining={remaining} total={questionMs} />

      <form className="answer-form" onSubmit={submit}>
        <label htmlFor="answer" className="sr-only">Your answer</label>
        <input
          id="answer"
          className="text-input"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Your answer"
          maxLength={60}
          autoComplete="off"
          autoCapitalize="off"
          autoFocus
          disabled={timeUp}
        />
        <button className="primary" type="submit" disabled={timeUp || !changed}>
          {locked ? 'Change answer' : 'Submit'}
        </button>
      </form>

      {locked && (
        <p className="locked" role="status">
          Answer locked in: <strong>{locked}</strong>
        </p>
      )}
      {goFish && (
        <p className="go-fish" role="alert">
          <strong>Try Again - Cannot Launch.</strong> "{goFish}" isn't on the list, so it didn't count. Try another answer
          {locked ? `; "${locked}" still stands until you lock in a new one.` : ' before time runs out.'}
        </p>
      )}
      {error && <p className="error" role="alert">{error}</p>}
      <p className="tagline answered-count">
        {state.answeredCount} of {state.playingCount} players have answered
      </p>
      {timeUp && <p className="tagline">Time's up!</p>}
    </main>
  );
}

function Countdown({ remaining, total }) {
  const fraction = Math.max(0, Math.min(1, remaining / total));
  const seconds = Math.ceil(remaining / 1000);
  return (
    <div className="countdown" aria-label={`${seconds} seconds left`}>
      <div className="countdown-track">
        <div
          className={seconds <= 5 ? 'countdown-bar low' : 'countdown-bar'}
          style={{ width: `${fraction * 100}%` }}
          data-remaining={Math.round(remaining)}
        />
      </div>
      <span className="countdown-seconds">{seconds}</span>
    </div>
  );
}
