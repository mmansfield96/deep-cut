import { useEffect, useState } from 'react';
import { TIERS, MAX_POINTS, UNIQUE_BONUS, tierFor, toPercent } from '../rarity.js';

// After each question: your DE logo blasts off like a rocket and climbs the
// scale to the points your answer earned. Rarer answers climb higher.
export default function RarityMeter({ group, questionIndex }) {
  const points = group?.points ?? 0;
  const [level, setLevel] = useState(0);
  const [rising, setRising] = useState(false);

  // Start at the bottom, then rise, so the climb is visible every round.
  // The exhaust burns hard while climbing, then settles to a hover.
  useEffect(() => {
    setLevel(0);
    setRising(false);
    const lift = setTimeout(() => { setLevel(points); setRising(points > 0); }, 80);
    const land = setTimeout(() => setRising(false), 2100);
    return () => { clearTimeout(lift); clearTimeout(land); };
  }, [points, questionIndex]);

  let caption;
  if (!group) caption = 'No answer this round';
  else if (group.status === 'rejected') caption = 'Rejected by the host';
  // The level is wherever the rocket lands, bonus included.
  else caption = `${tierFor(points)}${group.unique ? ` (incl. +${UNIQUE_BONUS} only-answer bonus)` : ''}`;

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
          <div className="meter-trail" style={{ height: `max(0px, calc(${toPercent(level)}% - 30px))` }} />
          <div className={rising ? 'meter-logo rising' : 'meter-logo'} style={{ bottom: `${toPercent(level)}%` }}>
            <Rocket lit={points > 0} />
            <span className="meter-points">+{points}</span>
          </div>
        </div>
      </div>
      <p className="meter-caption">{caption}</p>
    </section>
  );
}

// The DE logo with rocket exhaust coming out of the bottom.
export function Rocket({ lit = true }) {
  return (
    <span className="rocket">
      <img src="/de-logo.png" alt="" />
      {lit && <span className="flame" aria-hidden="true"><span className="flame-core" /></span>}
    </span>
  );
}
