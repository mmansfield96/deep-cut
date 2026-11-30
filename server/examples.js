// Example answers for each rung of the rarity scale, per prompt, shown on
// the Results screen ("what would have scored where"). Prompts with their own
// answer list use that list; the others use the exampleAnswers in prompts.json.
import { answerRarity, rarityPoints, fixedPointsFor } from './scoring.js';

// Rung starting points, matching the levels in src/rarity.js (0-100 rarity).
const RUNGS = [0, 20, 40, 60, 80, 100];
const PER_RUNG = 3;

function rungFor(points) {
  let r = 0;
  RUNGS.forEach((min, i) => { if (points >= min) r = i; });
  return r;
}

export function examplesFor(prompt) {
  const fromList = Boolean(prompt.answers);
  const names = fromList
    ? prompt.answers.map((item) => (Array.isArray(item) ? item[0] : item))
    : [...Object.values(prompt.tiers || {}).flat(), ...(prompt.exampleAnswers || [])];
  const fixed = fixedPointsFor(prompt);
  const rungs = RUNGS.map((min) => ({ min, examples: [] }));
  for (const name of names) {
    let points = fixed?.get(name);
    if (points === undefined) {
      const r = answerRarity(name);
      if (r.unknown && !fromList) continue; // open prompts only show words that would be accepted
      points = r.unknown ? 100 : rarityPoints(r.zipf);
    }
    const rung = rungs[rungFor(points)];
    if (rung.examples.length < PER_RUNG && !rung.examples.some((e) => e.answer.toLowerCase() === name.toLowerCase())) {
      rung.examples.push({ answer: name, points });
    }
  }
  return rungs;
}

// Worked out once at startup.
const cache = new Map();
export function cachedExamples(prompt) {
  if (!prompt) return null;
  if (!cache.has(prompt.id)) cache.set(prompt.id, examplesFor(prompt));
  return cache.get(prompt.id);
}
