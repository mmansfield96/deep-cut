// The game clock. The server alone decides when each question starts and
// ends; browsers only draw a countdown to the times it sends them.
import fs from 'node:fs';
import { QUESTIONS_PER_GAME, GET_READY_MS, QUESTION_MS, RESULTS_MS, JUDGE_MS, GRACE_MS, MAX_ANSWER_LENGTH } from './config.js';
import { scoreRound, groupPoints, answerRarity } from './scoring.js';
import { isPlaying, touch } from './rooms.js';

const ALL_PROMPTS = JSON.parse(fs.readFileSync(new URL('./prompts.json', import.meta.url), 'utf8'));

function pickPrompts(count) {
  const shuffled = [...ALL_PROMPTS];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
  }
  return shuffled.slice(0, Math.min(count, shuffled.length));
}

// Runs `fn` at server time `at`. Only one step is ever scheduled per room.
function schedule(room, at, fn) {
  clearTimeout(room.timer);
  room.timer = setTimeout(fn, Math.max(0, at - Date.now()));
}

export function startGame(room, broadcast) {
  room.prompts = pickPrompts(QUESTIONS_PER_GAME);
  room.questionIndex = -1;
  for (const p of room.players.values()) {
    p.score = 0;
    p.activeFrom = 0; // everyone in the room plays from the first question
  }
  room.round = null;
  beginQuestion(room, broadcast);
}

function beginQuestion(room, broadcast) {
  room.questionIndex += 1;
  room.answers = new Map();
  room.round = null;
  const now = Date.now();
  room.phase = 'getReady';
  room.startsAt = now + GET_READY_MS; // the 3-second lead-in comes first
  room.endsAt = room.startsAt + QUESTION_MS;
  room.resultsEndAt = null;
  touch(room);
  broadcast(room);
  schedule(room, room.startsAt, () => {
    room.phase = 'question';
    broadcast(room);
    // Wait out the grace period, so a last-moment answer still counts.
    schedule(room, room.endsAt + GRACE_MS, () => showResults(room, broadcast));
  });
}

function showResults(room, broadcast) {
  // Only answers from players taking part in this question count.
  const counted = new Map([...room.answers].filter(([id]) => isPlaying(room, room.players.get(id))));
  room.round = {
    groups: scoreRound(counted),
    // Everyone's total before this round, so host decisions can be re-applied.
    before: new Map([...room.players.values()].map((p) => [p.id, p.score])),
  };
  applyRoundScores(room);
  room.phase = 'results';
  touch(room);
  if (pendingCount(room) > 0) {
    // Wait for the host to approve or reject unknown words, up to JUDGE_MS.
    room.resultsEndAt = null;
    room.judgeEndsAt = Date.now() + JUDGE_MS;
    broadcast(room);
    schedule(room, room.judgeEndsAt, () => {
      for (const g of room.round.groups) if (g.status === 'pending') g.status = 'rejected';
      applyRoundScores(room);
      startResultsCountdown(room, broadcast);
    });
  } else {
    startResultsCountdown(room, broadcast);
  }
}

function startResultsCountdown(room, broadcast) {
  room.judgeEndsAt = null;
  room.resultsEndAt = Date.now() + RESULTS_MS;
  touch(room);
  broadcast(room);
  schedule(room, room.resultsEndAt, () => {
    if (room.questionIndex + 1 < room.prompts.length) beginQuestion(room, broadcast);
    else {
      room.phase = 'final';
      touch(room);
      broadcast(room);
    }
  });
}

function pendingCount(room) {
  return room.round ? room.round.groups.filter((g) => g.status === 'pending').length : 0;
}

// Total = score before this round + this round's points.
function applyRoundScores(room) {
  const earned = new Map();
  for (const g of room.round.groups) for (const id of g.playerIds) earned.set(id, groupPoints(g));
  room.round.earned = earned;
  for (const p of room.players.values()) {
    p.score = (room.round.before.get(p.id) ?? p.score) + (earned.get(p.id) ?? 0);
  }
}

export function isInWordList(text) {
  return !answerRarity(text).unknown;
}

// Host only: approve or reject every answer still waiting at once.
export function judgeAllPending(room, decision, broadcast) {
  if (room.phase !== 'results' || !room.round) return;
  if (decision !== 'approve' && decision !== 'reject') return;
  let changed = false;
  for (const g of room.round.groups) {
    if (g.status === 'pending') { g.status = decision === 'approve' ? 'approved' : 'rejected'; changed = true; }
  }
  if (!changed) return;
  applyRoundScores(room);
  touch(room);
  if (room.judgeEndsAt) startResultsCountdown(room, broadcast);
  else broadcast(room);
}

// Host only, on the Results screen: approve an unknown word (100 points plus
// any bonus), reject any answer (0), or undo a rejection.
export function judgeAnswer(room, groupId, decision, broadcast) {
  if (room.phase !== 'results' || !room.round) return;
  const group = room.round.groups.find((g) => g.id === groupId);
  if (!group) return;
  const unknown = group.rarity === null;
  if (decision === 'reject') group.status = 'rejected';
  else if (decision === 'approve' && unknown) group.status = 'approved';
  else if (decision === 'restore' && !unknown) group.status = 'auto';
  else return;
  applyRoundScores(room);
  touch(room);
  if (room.judgeEndsAt && pendingCount(room) === 0) startResultsCountdown(room, broadcast);
  else broadcast(room);
}

// A player's answer. Returns a message a person can read if it's refused.
export function submitAnswer(room, playerId, rawText) {
  const now = Date.now();
  const player = room.players.get(playerId);
  if (!player) return { error: "You're not in this room." };
  if (room.phase !== 'getReady' && room.phase !== 'question') return { error: 'There is no question open right now.' };
  if (!isPlaying(room, player)) return { error: "You'll join in at the next question." };
  if (now < room.startsAt) return { error: 'The question has not started yet.' };
  if (now > room.endsAt + GRACE_MS) return { error: "Too late, time's up." };
  const text = String(rawText || '').replace(/\s+/g, ' ').trim().slice(0, MAX_ANSWER_LENGTH);
  if (!text) return { error: 'Type an answer first.' };
  room.answers.set(playerId, text); // the last one submitted counts
  touch(room);
  // Tell the player straight away if the host will have to judge it.
  return { ok: true, answer: text, inWordList: isInWordList(text) };
}
