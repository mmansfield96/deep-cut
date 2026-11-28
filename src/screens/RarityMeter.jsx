import { useEffect, useState } from 'react';
import { TIERS, MAX_POINTS, UNIQUE_BONUS, tierFor, toPercent } from '../rarity.js';

// After each question: your DE logo rises up the scale to the points your
// answer earned. Rarer answers climb higher.
export default function RarityMeter({ group, questionIndex }) {
  const points = group?.points ?? 0;
  const [level, setLevel] = useState(0);

  // Start at the bottom, then rise, so the climb is visible every round.
  useEffect(() => {
    setLevel(0);
    const t = setTimeout(() => setLevel(points), 80);
    return () => clearTimeout(t);
  }, [points, questionIndex]);

  let caption;
  if (!group) caption = 'No answer this round';
  else if (group.status === 'rejected') caption = 'Rejected by the host';
  else caption = `${tierFor(group.rarity)}${group.unique ? ` + ${UNIQUE_BONUS} only answer` : ''}`;

  const marks = [...TIERS.map((t) => t.min), MAX_POINTS];

  return (
    <section className="panel meter-panel" aria-label={`Your answer scored ${points} points`}>
      <p className="label">Your answer</p>
      <p className="meter-answer">{group ? group.answer : '-'}</p>
      <div className="meter">
        <div className="meter-scale">
          {marks.map((m) => (
            <div key={m} className="meter-mark" style={{ bottom: `${toPercent(m)}%` }}>
              <span className="meter-num">{m}</span>
              <span className="meter-tier">
                {m === MAX_POINTS ? 'Max' : TIERS.find((t) => t.min === m).label}
              </span>
            </div>
          ))}
          <div className="meter-bonus-zone" style={{ bottom: `${toPercent(100)}%`, height: `${100 - toPercent(100)}%` }}>
            <span>only-answer bonus</span>
          </div>
          <div className="meter-trail" style={{ height: `${toPercent(level)}%` }} />
          <div className="meter-logo" style={{ bottom: `${toPercent(level)}%` }}>
            <img src="/de-logo.png" alt="" />
            <span className="meter-points">+{points}</span>
          </div>
        </div>
      </div>
      <p className="meter-caption">{caption}</p>
    </section>
  );
}
