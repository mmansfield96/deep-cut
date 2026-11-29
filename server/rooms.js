// Everything the server remembers about rooms. Rooms live in memory only,
// so restarting the server clears them (fine for version 1).

const rooms = new Map(); // code -> room

const ROOM_IDLE_LIMIT_MS = 2 * 60 * 60 * 1000; // delete after 2 hours of no activity
const MAX_NAME_LENGTH = 20;
const MAX_PLAYERS = 50;
import { QUESTIONS_PER_GAME } from './config.js';
import { cachedExamples } from './examples.js';

// Letters and numbers that are hard to mix up when read aloud (no O/0, I/1, etc.).
const CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function makeCode() {
  let code;
  do {
    code = Array.from({ length: 4 }, () => CODE_CHARS[Math.floor(Math.random() * CODE_CHARS.length)]).join('');
  } while (rooms.has(code));
  return code;
}

export function createRoom(hostId) {
  const room = {
    code: makeCode(),
    hostId,
    players: new Map(), // playerId -> { id, name, score, connected }
    phase: 'lobby',
    questionIndex: -1,
    prompts: [],
    startsAt: null,
    endsAt: null,
    answers: new Map(), // playerId -> answer text, for the current question
    timer: null, // the server's next scheduled step for this room
    round: null, // scored answers for the Results screen
    lastActivity: Date.now(),
  };
  rooms.set(room.code, room);
  return room;
}

export function getRoom(code) {
  return rooms.get(String(code || '').toUpperCase());
}

export function touch(room) {
  room.lastActivity = Date.now();
}

export function cleanName(name) {
  return String(name || '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
}

// Adds a player, or returns an error message a person can read.
// If the name belongs to a player who is away (their tab closed, phone died),
// this person takes that player back over, keeping their score: the reply's
// playerId is then the old player's ID, which the browser switches to.
export function addPlayer(room, playerId, rawName) {
  const name = cleanName(rawName);
  if (!name) return { error: 'Please type a name.' };
  const sameName = [...room.players.values()].find(
    (p) => p.id !== playerId && p.name.toLowerCase() === name.toLowerCase()
  );
  if (sameName && !sameName.connected) {
    sameName.connected = true;
    touch(room);
    return { player: sameName, playerId: sameName.id, rejoined: true };
  }
  if (sameName) return { error: `Someone in this room is already called ${name}. Try another name.` };
  if (!room.players.has(playerId) && room.players.size >= MAX_PLAYERS) {
    return { error: `This room is full (${MAX_PLAYERS} players).` };
  }
  const existing = room.players.get(playerId);
  if (existing) {
    existing.name = name;
    existing.connected = true;
  } else {
    room.players.set(playerId, { id: playerId, name, score: 0, connected: true, activeFrom: nextPlayableQuestion(room) });
  }
  touch(room);
  return { player: room.players.get(playerId), playerId };
}

// Someone joining mid-game starts at the next question, not the live one.
export function nextPlayableQuestion(room) {
  if (room.phase === 'getReady' || room.phase === 'question') return room.questionIndex + 1;
  if (room.phase === 'results') return room.questionIndex + 1;
  return 0; // lobby or final: they play the whole next game
}

// Can this player answer the current question?
export function isPlaying(room, player) {
  return Boolean(player) && player.activeFrom <= room.questionIndex;
}

// What every player is allowed to see about the room.
// Answers stay secret until the Results screen.
export function publicState(room) {
  const inGame = room.phase !== 'lobby';
  const playing = [...room.players.values()].filter((p) => isPlaying(room, p));
  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    players: [...room.players.values()].map(({ id, name, score, connected, activeFrom, history }) => ({
      id, name, score, connected, waiting: inGame && activeFrom > room.questionIndex,
      // Points per question so far (null where they didn't play).
      history: Array.from({ length: Math.max(0, room.questionIndex + 1) }, (_, i) => history?.[i] ?? null),
    })),
    questionIndex: room.questionIndex,
    totalQuestions: room.prompts.length || QUESTIONS_PER_GAME,
    prompt: inGame && room.phase !== 'final' ? room.prompts[room.questionIndex]?.text ?? null : null,
    startsAt: room.startsAt,
    endsAt: room.endsAt,
    resultsEndAt: room.resultsEndAt ?? null,
    answeredCount: playing.filter((p) => room.answers.has(p.id)).length,
    playingCount: playing.length,
    results: room.phase === 'results' && room.round ? resultsView(room, playing) : null,
    // Example answers for each rung of the scale, shown with the results.
    examples: room.phase === 'results' ? cachedExamples(room.prompts[room.questionIndex]) : null,
  };
}

// The Results screen: answers grouped and scored, rarest first.
const STATUS_ORDER = { auto: 0, rejected: 1 };
function resultsView(room, playing) {
  const name = (id) => room.players.get(id)?.name ?? 'Someone';
  const groups = room.round.groups
    .map((g) => ({
      id: g.id,
      answer: g.display,
      players: g.playerIds.map((id) => ({ id, name: name(id) })),
      unique: g.unique,
      rarity: g.rarity,
      status: g.status,
      points: room.round.earned.get(g.playerIds[0]) ?? 0,
    }))
    .sort((a, b) => STATUS_ORDER[a.status] - STATUS_ORDER[b.status] || b.points - a.points || a.answer.localeCompare(b.answer));
  const answered = new Set(room.round.groups.flatMap((g) => g.playerIds));
  const noAnswer = playing.filter((p) => !answered.has(p.id)).map((p) => ({ id: p.id, name: p.name }));
  return { groups, noAnswer };
}

export function deleteRoom(code) {
  const room = rooms.get(code);
  if (room) clearTimeout(room.timer);
  rooms.delete(code);
}

// Every 10 minutes, delete rooms nobody has used for 2 hours.
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.lastActivity > ROOM_IDLE_LIMIT_MS) deleteRoom(code);
  }
}, 10 * 60 * 1000).unref();
