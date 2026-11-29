import { useServerNow } from '../clock.js';
import { socket } from '../socket.js';
import Scoreboard from './Scoreboard.jsx';
import RarityMeter from './RarityMeter.jsx';
import ScaleExamples from './ScaleExamples.jsx';

const UNIQUE_BONUS = 25;

// Shown to everyone when the clock runs out: each answer, who gave it and
// the points it earned, rarest first, plus the top 5 so far.
export default function Results({ state, playerId }) {
  const now = useServerNow();
  const isHost = state.hostId === playerId;
  const { groups, noAnswer } = state.results;
  const isLast = state.questionIndex + 1 >= state.totalQuestions;
  const judge = (groupId, decision) => socket.emit('judgeAnswer', { groupId, decision });
  const secondsLeft = Math.max(0, Math.ceil((state.resultsEndAt - now) / 1000));
  const myGroup = groups.find((g) => g.players.some((p) => p.id === playerId));
  const playedThisRound = !state.players.find((p) => p.id === playerId)?.waiting;

  return (
    <main className="screen question results">
      <p className="label">Question {state.questionIndex + 1} of {state.totalQuestions} · Results</p>
      <h2 className="prompt">{state.prompt}</h2>
      <p className="tagline center-text" role="status">
        {isLast ? 'Final scores' : 'Next question'} in {secondsLeft}…
      </p>
      <div className={playedThisRound ? 'results-layout with-meter' : 'results-layout'}>
        {playedThisRound && <RarityMeter group={myGroup} questionIndex={state.questionIndex} />}
        <Scoreboard players={state.players} playerId={playerId} />
        <div className="results-answers">
        <ul className="answer-list">
          {groups.map((g) => (
            <AnswerRow key={g.id} group={g} playerId={playerId} isHost={isHost} judge={judge} />
          ))}
          {noAnswer.length > 0 && (
            <li className="answer-row no-answer">
              <div className="answer-main">
                <span className="answer-text">No answer</span>
                <span className="answer-names">{noAnswer.map((p) => p.name).join(', ')}</span>
              </div>
              <div className="answer-points"><span className="points">0</span></div>
            </li>
          )}
        </ul>
        <ScaleExamples examples={state.examples} />
        </div>
      </div>
    </main>
  );
}

function AnswerRow({ group: g, playerId, isHost, judge }) {
  const mine = g.players.some((p) => p.id === playerId);
  const rejected = g.status === 'rejected';

  return (
    <li className={`answer-row ${g.status}${mine ? ' mine' : ''}`}>
      <div className="answer-main">
        <span className="answer-text">{g.answer}</span>
        <span className="answer-names">
          {g.players.map((p) => (p.id === playerId ? `${p.name} (you)` : p.name)).join(', ')}
        </span>
        {rejected ? (
          <span className="badge">Rejected by host</span>
        ) : (
          <span className="breakdown">
            Rarity {g.rarity}
            {g.unique && ` + ${UNIQUE_BONUS} only answer`}
          </span>
        )}
      </div>
      <div className="answer-points">
        <span className="points">+{g.points}</span>
        {/* The host can reject a real word that doesn't fit the prompt. */}
        {isHost && (
          <span className="judge-buttons">
            {rejected ? (
              <button className="small" onClick={() => judge(g.id, 'restore')}>Undo</button>
            ) : (
              <button className="small reject" onClick={() => judge(g.id, 'reject')}>Reject</button>
            )}
          </span>
        )}
      </div>
    </li>
  );
}
