// Scoring. Each answer earns up to 100 points for how rare the word is in
// everyday English, plus 25 if nobody else in the room gave it.
import fs from 'node:fs';

const FREQUENCIES = JSON.parse(fs.readFileSync(new URL('./frequencies.json', import.meta.url), 'utf8'));

export const MAX_RARITY = 100;
export const UNIQUE_BONUS = 25;

// Small words ignored when scoring a phrase like "From Russia with Love".
const SMALL_WORDS = new Set([
  'a', 'an', 'the', 'of', 'and', 'or', 'in', 'on', 'at', 'to', 'for', 'with', 'from', 'by', 'as', 'is', 'it',
  'de', 'la', 'le', 'les', 'el', 'del', 'du', 'des', 'di', 'da', 'von', 'van',
]);

// "Zipf 6 or higher = 0 points ... 1 or lower = 100 points".
export function rarityPoints(zipf) {
  return Math.max(0, Math.min(MAX_RARITY, Math.round((6 - zipf) * 20)));
}

// Lowercase, remove accents and punctuation, tidy spaces, drop a leading "the".
export function cleanAnswer(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '') // accents: "déjà" -> "deja"
    .toLowerCase()
    .replace(/(\d)\s*[×x]\s*(\d)/g, '$1x$2') // "4 × 100m" -> "4x100m"
    .replace(/(\d),(\d)/g, '$1$2') // "1,500m" -> "1500m"
    .replace(/(\d)\s*(metres|meters|metre|meter)\b/g, '$1m') // "100 metres" -> "100m"
    .replace(/(\d)\s*(kilograms|kilos|kgs)\b/g, '$1kg')
    .replace(/\+\s*(\d)/g, ' plus$1') // "+100kg" (heavyweight) stays different from "100kg"
    .replace(/['’]/g, '') // "o'neill" -> "oneill"
    .replace(/[^a-z0-9]+/g, ' ') // other punctuation becomes a space
    .trim()
    .replace(/^the\s+/, '')
    .replace(/^(mens|womens)\s+/, ''); // "men's 100m sprint" -> "100m sprint"
}

// Treat simple plurals as the same word. A word can have more than one
// possible singular ("bries" -> "brie", "lilies" -> "lily"), so we list them all.
export function wordForms(word) {
  const forms = new Set([word]);
  if (word.length > 3 && word.endsWith('s') && !word.endsWith('ss')) {
    forms.add(word.slice(0, -1)); // tulips -> tulip, bries -> brie
    if (/(s|x|z|ch|sh)es$/.test(word)) forms.add(word.slice(0, -2)); // boxes -> box
    if (word.endsWith('ies') && word.length > 4) forms.add(word.slice(0, -3) + 'y'); // lilies -> lily
  }
  return [...forms];
}

// The words two answers are compared by.
export function matchWords(text) {
  const cleaned = cleanAnswer(text);
  return cleaned ? cleaned.split(' ') : [];
}

// Are two words the same apart from one wrong, missing or extra letter?
// Only allowed for words longer than 5 letters.
function oneTypoApart(a, b) {
  if (a === b) return true;
  // Numbers must match exactly: "100m" is not a typo of "200m".
  if (a.replace(/\D/g, '') !== b.replace(/\D/g, '')) return false;
  if (a.length <= 5 || b.length <= 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++edits > 1) return false;
    if (a.length > b.length) i++;
    else if (b.length > a.length) j++;
    else { i++; j++; }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

function wordsMatch(a, b) {
  const formsA = wordForms(a);
  const formsB = wordForms(b);
  return formsA.some((x) => formsB.some((y) => oneTypoApart(x, y)));
}

export function answersMatch(wordsA, wordsB) {
  if (wordsA.length === 0 || wordsB.length === 0) return false;
  if (wordsA.length === wordsB.length && wordsA.every((w, k) => wordsMatch(w, wordsB[k]))) return true;
  // Ignore spacing too: "coup d etat" = "coup d'etat", "fengshui" = "feng shui".
  return wordsMatch(wordsA.join(''), wordsB.join(''));
}

// Zipf score for one word, trying the plural-free form too. null = not in the file.
// If a word has several forms in the file ("majestys" and "majesty"), use the
// most common one, so odd spellings don't look rarer than they are.
function wordZipf(word) {
  let best = null;
  for (const form of wordForms(word)) {
    if (form in FREQUENCIES && (best === null || FREQUENCIES[form] > best)) best = FREQUENCIES[form];
  }
  return best;
}

// How rare an answer is: the rarest of its words, ignoring small words.
// Returns { zipf } or { unknown: true } if any word is missing from the file.
export function answerRarity(text) {
  const words = cleanAnswer(text).split(' ').filter(Boolean);
  const important = words.filter((w) => !SMALL_WORDS.has(w));
  const toScore = important.length ? important : words;
  let rarest = Infinity;
  for (const w of toScore) {
    const z = wordZipf(w);
    if (z === null) return { unknown: true };
    rarest = Math.min(rarest, z);
  }
  return toScore.length ? { zipf: rarest } : { unknown: true };
}

// For prompts with their own answer list: find which accepted answer the
// player meant ("license to kill" -> "Licence to Kill"). null = not on the list.
// Each list item is a name, or [name, other spellings...].
export function findInList(text, list) {
  const words = matchWords(text);
  if (!words.length) return null;
  for (const item of list) {
    const [name, ...others] = Array.isArray(item) ? item : [item];
    if ([name, ...others].some((spelling) => answersMatch(words, matchWords(spelling)))) return name;
  }
  return null;
}

// Rarity points for each level, when a prompt sets its answers' levels by hand
// in prompts.json ("tiers"). Design + the only-answer bonus = 125, the top.
export const TIER_POINTS = {
  Analyst: 10,
  Consultant: 30,
  Engineer: 50,
  'Engagement Manager': 70,
  Partner: 90,
  Design: 100,
};

// For a prompt with hand-set levels: something that finds an answer's rarity
// points, matched the same forgiving way as players' answers (capitals,
// accents, plurals, one-letter typos). get(text) returns undefined if the
// answer has no hand-set level.
export function fixedPointsFor(prompt) {
  if (!prompt?.tiers) return null;
  const entries = [];
  for (const [tier, names] of Object.entries(prompt.tiers)) {
    if (!(tier in TIER_POINTS)) throw new Error(`Unknown level "${tier}" in prompts.json for "${prompt.text}"`);
    // An entry is a name, or [name, other spellings...] like the answer lists.
    for (const item of names) {
      const [name, ...others] = Array.isArray(item) ? item : [item];
      for (const spelling of [name, ...others]) entries.push({ name, words: matchWords(spelling), points: TIER_POINTS[tier] });
    }
  }
  return {
    entries,
    get(text) {
      const words = matchWords(text);
      return entries.find((e) => answersMatch(words, e.words))?.points;
    },
  };
}

// Groups matching answers and scores each group.
// answers: Map of playerId -> text. With fromList, answers are names from the
// prompt's own list, so a name missing from the word file counts as very rare.
// Returns a list of groups.
export function scoreRound(answers, { fromList = false, fixedPoints = null } = {}) {
  const entries = [...answers.entries()].map(([playerId, text]) => ({ playerId, text, words: matchWords(text) }));
  const groups = [];
  for (const entry of entries) {
    const group = groups.find((g) => g.members.some((m) => answersMatch(m.words, entry.words)));
    if (group) group.members.push(entry);
    else groups.push({ members: [entry] });
  }
  return groups.map((g, index) => {
    // Show the most popular spelling, and score from the first spelling found in the word list.
    const counts = new Map();
    for (const m of g.members) counts.set(m.text, (counts.get(m.text) || 0) + 1);
    const spellings = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([t]) => t);
    // Hand-set level from prompts.json, if this prompt has them.
    const fixed = fixedPoints?.get(spellings[0]);
    let rarity = { unknown: true };
    if (fixed !== undefined) rarity = { points: fixed };
    else {
      for (const s of spellings) {
        rarity = answerRarity(s);
        if (!rarity.unknown) break;
      }
      if (rarity.unknown && fromList) rarity = { zipf: 1 }; // e.g. "3x3 basketball": 100 points
      if (!rarity.unknown) rarity = { zipf: rarity.zipf, points: rarityPoints(rarity.zipf) };
    }
    const unique = g.members.length === 1;
    return {
      id: `g${index}`,
      display: spellings[0],
      playerIds: g.members.map((m) => m.playerId),
      unique,
      zipf: rarity.zipf ?? null,
      rarity: rarity.unknown ? null : rarity.points,
      // Answers are checked against the word list when submitted, so an
      // unknown word here is unusual; it simply scores 0.
      status: rarity.unknown ? 'rejected' : 'auto',
    };
  });
}

// Points each player in a group gets. A rejected answer scores 0.
export function groupPoints(group) {
  if (group.status === 'rejected' || group.rarity === null) return 0;
  return group.rarity + (group.unique ? UNIQUE_BONUS : 0);
}
