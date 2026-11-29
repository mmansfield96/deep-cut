// The levels on the rarity scale, lowest to highest, using the spec's
// rarity bands (very common = 0 ... very rare = 100). Points include the +25
// only-answer bonus, so the scale runs from 0 to 125.
export const MAX_POINTS = 125;
export const UNIQUE_BONUS = 25;

export const TIERS = [
  { min: 0, label: 'Analyst' }, // very common
  { min: 20, label: 'Consultant' }, // common
  { min: 40, label: 'Engineer' }, // ordinary
  { min: 60, label: 'Engagement Manager' }, // uncommon
  { min: 80, label: 'Partner' }, // rare
  { min: 100, label: 'Design' }, // very rare
  { min: 125, label: "Tyler's Innovation Station" }, // the top: very rare and nobody else said it
];

// The level for a score: wherever the rocket lands on the 0-125 scale.
export function tierFor(rarity) {
  let tier = TIERS[0];
  for (const t of TIERS) if (rarity >= t.min) tier = t;
  return tier.label;
}

export const toPercent = (points) => Math.max(0, Math.min(100, (points / MAX_POINTS) * 100));
