// Example answers for each rung of the rarity scale, shown on the Results
// screen ("what would have scored where"). Picked fresh each round: shuffled,
// and spread out so one rung doesn't show three fencing events or three
// films that share a word. Prompts with their own answer list use that list;
// the others use the exampleAnswers in prompts.json.
import { answerRarity, rarityPoints, fixedPointsFor, cleanAnswer } from './scoring.js';

// Rung starting points, matching the levels in src/rarity.js (0-100 rarity).
const RUNGS = [0, 20, 40, 60, 80, 100];
const PER_RUNG = 3;

// Words that don't say what an answer is about.
const FILLER = new Set(['the', 'of', 'and', 'a', 'an', 'to', 'in', 'with', 'individual', 'team', 'mixed', 'men', 'women', 'mens', 'womens']);
// Compared by their first 5 letters, so "canoe" and "canoeing" count as the same.
const keyWords = (name) =>
  cleanAnswer(name).split(' ').filter((w) => w && !FILLER.has(w) && !/\d/.test(w)).map((w) => w.slice(0, 5));

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pick up to PER_RUNG examples that share no key word, if possible.
function pickVaried(candidates) {
  const chosen = [];
  const used = new Set();
  const pool = shuffle(candidates);
  for (const c of pool) {
    if (chosen.length === PER_RUNG) break;
    const words = keyWords(c.answer);
    if (words.some((w) => used.has(w))) continue;
    chosen.push(c);
    words.forEach((w) => used.add(w));
  }
  for (const c of pool) {
    if (chosen.length === PER_RUNG) break;
    if (!chosen.includes(c)) chosen.push(c); // not enough variety: fill up anyway
  }
  return chosen;
}

function rungFor(points) {
  let r = 0;
  RUNGS.forEach((min, i) => { if (points >= min) r = i; });
  return r;
}

// Every candidate answer for a prompt, with its rarity points. Worked out once.
const candidateCache = new Map();
function candidatesFor(prompt) {
  if (candidateCache.has(prompt.id)) return candidateCache.get(prompt.id);
  const fromList = Boolean(prompt.answers);
  const names = fromList
    ? prompt.answers.map((item) => (Array.isArray(item) ? item[0] : item))
    : [...Object.values(prompt.tiers || {}).flat().map((i) => (Array.isArray(i) ? i[0] : i)), ...(prompt.exampleAnswers || [])];
  const fixed = fixedPointsFor(prompt);
  const seen = new Set();
  const list = [];
  for (const name of names) {
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    let points = fixed?.get(name);
    if (points === undefined) {
      const r = answerRarity(name);
      if (r.unknown && !fromList) continue; // open prompts only show words that would be accepted
      points = r.unknown ? 100 : rarityPoints(r.zipf);
    }
    list.push({ answer: name, points });
  }
  candidateCache.set(prompt.id, list);
  return list;
}

// A fresh, varied set of examples for each rung.
export function examplesFor(prompt) {
  if (!prompt) return null;
  const byRung = RUNGS.map(() => []);
  for (const c of candidatesFor(prompt)) byRung[rungFor(c.points)].push(c);
  return RUNGS.map((min, i) => ({ min, examples: pickVaried(byRung[i]) }));
}
