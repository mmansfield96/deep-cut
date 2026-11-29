import { TIERS, UNIQUE_BONUS } from '../rarity.js';

// "What scores where": example answers to this question for each rung,
// from the lowest (Analyst) to the top (Tyler's Innovation Station).
export default function ScaleExamples({ examples }) {
  if (!examples) return null;
  const rows = [...TIERS].reverse(); // highest rung first, like the scale
  return (
    <section className="panel scale-examples" aria-label="Example answers for each level">
      <p className="label">What scores where</p>
      <ul className="example-list">
        {rows.map((tier) => {
          const rung = examples.find((r) => r.min === tier.min);
          let body;
          if (tier.min === 125) body = <span className="example-note">Any Design answer that nobody else gave</span>;
          else if (!rung || rung.examples.length === 0) body = <span className="example-note">No answers reach this on rarity alone</span>;
          else body = rung.examples.map((e) => (
            <span key={e.answer} className="example-chip">{e.answer} <span className="example-pts">{e.points}</span></span>
          ));
          return (
            <li key={tier.min}>
              <span className="example-tier">{tier.label}<span className="example-min">{tier.min}+</span></span>
              <span className="example-answers">{body}</span>
            </li>
          );
        })}
      </ul>
      <p className="example-foot">Points shown are for rarity. Add +{UNIQUE_BONUS} if nobody else in the room gave the same answer.</p>
    </section>
  );
}
