import { useServerNow } from '../clock.js';
import { socket } from '../socket.js';
import Scoreboard from './Scoreboard.jsx';

const UNIQUE_BONUS = 25;

// Shown to everyone when the clock runs out: each answer, who gave it and
// the points it earned, rarest first, plus the top 5 so far.
export default function Results({ state, playerId }) {
  const now = useServerNow();
  const isHost = state.hostId === playerId;
  const { groups, noAnswer } = state.results;
  const pending = groups.filter((g) => g.status === 'pending').length;
  const isLast = state.questionIndex + 1 >= state.totalQuestions;
  const judge = (groupId, decision) => socket.emit('judgeAnswer', { groupId, decision });
  const judgeAll = (decision) => socket.emit('judgeAll', { decision });

  let footer;
  if (state.judgeEndsAt) {
    const s = Math.max(0, Math.ceil((state.judgeEndsAt - now) / 1000));
    footer = isHost
      ? `Approve or reject the ${pending === 1 ? 'answer' : `${pending} answers`} marked "Not in word list" to carry on. You have ${s}s, then any left undecided score 0.`
      : `Waiting for the host to check ${pending === 1 ? 'an answer' : `${pending} answers`}… (${s}s)`;
  } else if (state.resultsEndAt) {
    const s = Math.max(0, Math.ceil((state.resultsEndAt - now) / 1000));
    footer = `${isLast ? 'Final scores' : 'Next question'} in ${s}…`;
  }

  return (
    <main className="screen question results">
      <p className="label">Question {state.questionIndex + 1} of {state.totalQuestions} · Results</p>
      <h2 className="prompt">{state.prompt}</h2>
      {footer && <p className={state.judgeEndsAt ? 'judge-banner' : 'tagline center-text'} role="status">{footer}</p>}
      {isHost && pending > 1 && (
        <div className="judge-all">
          <button className="small approve" onClick={() => judgeAll('approve')}>Approve all {pending}</button>
          <button className="small reject" onClick={() => judgeAll('reject')}>Reject all {pending}</button>
        </div>
      )}
      <div className="results-layout">
        <Scoreboard players={state.players} playerId={playerId} />
        <ul className="answer-list results-answers">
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
      </div>
    </main>
  );
}

function AnswerRow({ group: g, playerId, isHost, judge }) {
  const mine = g.players.some((p) => p.id === playerId);
  const unknown = g.rarity === null;

  let detail;
  if (g.status === 'pending') detail = <span className="badge warn">{mine ? 'Not in word list - go fish' : 'Not in word list'}</span>;
  else if (g.status === 'rejected') detail = <span className="badge">Rejected by host</span>;
  else {
    const rarity = g.status === 'approved' ? 100 : g.rarity;
    detail = (
      <span className="breakdown">
        {g.status === 'approved' ? 'Approved: 100' : `Rarity ${rarity}`}
        {g.unique && ` + ${UNIQUE_BONUS} only answer`}
      </span>
    );
  }

  return (
    <li className={`answer-row ${g.status}${mine ? ' mine' : ''}`}>
      <div className="answer-main">
        <span className="answer-text">{g.answer}</span>
        <span className="answer-names">
          {g.players.map((p) => (p.id === playerId ? `${p.name} (you)` : p.name)).join(', ')}
        </span>
        {detail}
      </div>
      <div className="answer-points">
        <span className="points">{g.status === 'pending' ? '?' : `+${g.points}`}</span>
        {isHost && (
          <span className="judge-buttons">
            {unknown && g.status !== 'approved' && (
              <button className="small approve" onClick={() => judge(g.id, 'approve')}>Approve</button>
            )}
            {g.status !== 'rejected' && (
              <button className="small reject" onClick={() => judge(g.id, 'reject')}>Reject</button>
            )}
            {g.status === 'rejected' && !unknown && (
              <button className="small" onClick={() => judge(g.id, 'restore')}>Undo</button>
            )}
          </span>
        )}
      </div>
    </li>
  );
}
