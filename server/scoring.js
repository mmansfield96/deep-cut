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
    .replace(/['’]/g, '') // "o'neill" -> "oneill"
    .replace(/[^a-z0-9]+/g, ' ') // other punctuation becomes a space
    .trim()
    .replace(/^the\s+/, '');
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
  if (wordsA.length !== wordsB.length || wordsA.length === 0) return false;
  return wordsA.every((w, k) => wordsMatch(w, wordsB[k]));
}

// Zipf score for one word, trying the plural-free form too. null = not in the file.
function wordZipf(word) {
  for (const form of wordForms(word)) if (form in FREQUENCIES) return FREQUENCIES[form];
  return null;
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

// Groups matching answers and scores each group.
// answers: Map of playerId -> raw text. Returns a list of groups.
export function scoreRound(answers) {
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
    let rarity = { unknown: true };
    for (const s of spellings) {
      rarity = answerRarity(s);
      if (!rarity.unknown) break;
    }
    const unique = g.members.length === 1;
    return {
      id: `g${index}`,
      display: spellings[0],
      playerIds: g.members.map((m) => m.playerId),
      unique,
      zipf: rarity.unknown ? null : rarity.zipf,
      rarity: rarity.unknown ? null : rarityPoints(rarity.zipf),
      // Unknown words wait for the host; everything else is scored automatically.
      status: rarity.unknown ? 'pending' : 'auto',
    };
  });
}

// Points each player in a group gets, given the host's decision.
export function groupPoints(group) {
  if (group.status === 'rejected' || group.status === 'pending') return 0;
  const rarity = group.status === 'approved' ? MAX_RARITY : group.rarity;
  return rarity + (group.unique ? UNIQUE_BONUS : 0);
}
