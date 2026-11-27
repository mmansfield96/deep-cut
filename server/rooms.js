// Everything the server remembers about rooms. Rooms live in memory only,
// so restarting the server clears them (fine for version 1).

const rooms = new Map(); // code -> room

const ROOM_IDLE_LIMIT_MS = 2 * 60 * 60 * 1000; // delete after 2 hours of no activity
const MAX_NAME_LENGTH = 20;
const MAX_PLAYERS = 50;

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
    answers: new Map(),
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
export function addPlayer(room, playerId, rawName) {
  const name = cleanName(rawName);
  if (!name) return { error: 'Please type a name.' };
  const taken = [...room.players.values()].some(
    (p) => p.id !== playerId && p.name.toLowerCase() === name.toLowerCase()
  );
  if (taken) return { error: `Someone in this room is already called ${name}. Try another name.` };
  if (!room.players.has(playerId) && room.players.size >= MAX_PLAYERS) {
    return { error: `This room is full (${MAX_PLAYERS} players).` };
  }
  const existing = room.players.get(playerId);
  if (existing) {
    existing.name = name;
    existing.connected = true;
  } else {
    room.players.set(playerId, { id: playerId, name, score: 0, connected: true });
  }
  touch(room);
  return { player: room.players.get(playerId) };
}

// What every player is allowed to see about the room.
export function publicState(room) {
  return {
    code: room.code,
    hostId: room.hostId,
    phase: room.phase,
    players: [...room.players.values()].map(({ id, name, score, connected }) => ({ id, name, score, connected })),
  };
}

// Every 10 minutes, delete rooms nobody has used for 2 hours.
setInterval(() => {
  const now = Date.now();
  for (const [code, room] of rooms) {
    if (now - room.lastActivity > ROOM_IDLE_LIMIT_MS) rooms.delete(code);
  }
}, 10 * 60 * 1000).unref();
