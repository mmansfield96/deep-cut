// Rarity labels from the spec's scoring table. Points include the +25
// only-answer bonus, so the scale runs from 0 to 125.
export const MAX_POINTS = 125;
export const UNIQUE_BONUS = 25;

export const TIERS = [
  { min: 0, label: 'Very common' },
  { min: 20, label: 'Common' },
  { min: 40, label: 'Ordinary' },
  { min: 60, label: 'Uncommon' },
  { min: 80, label: 'Rare' },
  { min: 100, label: 'Very rare' },
];

// The label for a rarity score (points before the bonus).
export function tierFor(rarity) {
  let tier = TIERS[0];
  for (const t of TIERS) if (rarity >= t.min) tier = t;
  return tier.label;
}

export const toPercent = (points) => Math.max(0, Math.min(100, (points / MAX_POINTS) * 100));
