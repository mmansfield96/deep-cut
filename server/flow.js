// The game clock. The server alone decides when each question starts and
// ends; browsers only draw a countdown to the times it sends them.
import fs from 'node:fs';
import { QUESTIONS_PER_GAME, GET_READY_MS, QUESTION_MS, RESULTS_MS, GRACE_MS, MAX_ANSWER_LENGTH } from './config.js';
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
  beginQuestion(room, broadcast);
}

function beginQuestion(room, broadcast) {
  room.questionIndex += 1;
  room.answers = new Map();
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
  room.phase = 'results';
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
  return { ok: true, answer: text };
}
