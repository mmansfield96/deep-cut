import { useEffect, useState } from 'react';
import { MAX_POINTS, toPercent } from '../rarity.js';
import { Rocket } from './RarityMeter.jsx';

// Final screen: how high each of your answers climbed, question by question.
export default function GameChart({ history }) {
  const [risen, setRisen] = useState(false);
  const [landed, setLanded] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setRisen(true), 120);
    const l = setTimeout(() => setLanded(true), 120 + 1400 + history.length * 150);
    return () => { clearTimeout(t); clearTimeout(l); };
  }, [history.length]);
  const gridlines = [0, 25, 50, 75, 100, 125];

  return (
    <section className="panel game-chart" aria-label="Your points per question">
      <p className="label">Your game · higher = rarer</p>
      <div className="chart-area">
        {gridlines.map((g) => (
          <div key={g} className="chart-grid" style={{ bottom: `${toPercent(g)}%` }}>
            <span>{g}</span>
          </div>
        ))}
        <div className="chart-columns">
          {history.map((pts, i) => (
            <div key={i} className="chart-col">
              {pts === null ? (
                <span className="chart-skip">-</span>
              ) : (
                <>
                  <div className="chart-line" style={{ height: risen ? `max(0px, calc(${toPercent(pts)}% - 26px))` : 0, transitionDelay: `${i * 150}ms` }} />
                  <div className={landed ? 'chart-logo' : 'chart-logo rising'} style={{ bottom: risen ? `${toPercent(pts)}%` : 0, transitionDelay: `${i * 150}ms` }}>
                    <span className="chart-pts">{pts}</span>
                    <Rocket lit={pts > 0} />
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
      <div className="chart-labels">
        {history.map((_, i) => <span key={i}>Q{i + 1}</span>)}
      </div>
      <p className="sr-only">
        Points per question: {history.map((p, i) => `question ${i + 1}: ${p ?? 'did not play'}`).join(', ')}. Maximum {MAX_POINTS}.
      </p>
    </section>
  );
}
