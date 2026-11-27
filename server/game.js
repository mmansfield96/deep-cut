// The live connection to every player. Each browser sends small messages
// ("events") and the server answers or broadcasts the room's new state.
import { Server } from 'socket.io';
import { createRoom, getRoom, addPlayer, publicState, touch } from './rooms.js';
import { startGame, submitAnswer, judgeAnswer, judgeAllPending, isInWordList } from './flow.js';

export function attachGame(httpServer) {
  const io = new Server(httpServer);

  const broadcast = (room) => io.to(room.code).emit('roomState', publicState(room));

  io.on('connection', (socket) => {
    // Which room and player this connection belongs to, once known.
    let current = { code: null, playerId: null };
    const setCurrent = (code, playerId) => {
      current = { code, playerId };
      socket.data.playerId = playerId; // lets the server find this player's connections
    };

    const isId = (v) => typeof v === 'string' && v.length >= 8 && v.length <= 64;

    // Home screen: make a new room. Whoever creates it is the host.
    socket.on('createRoom', ({ playerId } = {}, reply) => {
      if (!isId(playerId) || typeof reply !== 'function') return;
      const room = createRoom(playerId);
      reply({ code: room.code });
    });

    // Opening a room link: does the room exist, and am I already in it?
    socket.on('enterRoom', ({ code, playerId } = {}, reply) => {
      if (typeof reply !== 'function') return;
      const room = getRoom(code);
      if (!room) return reply({ exists: false });
      if (!isId(playerId)) return reply({ exists: true, joined: false });
      const player = room.players.get(playerId);
      if (player) {
        player.connected = true;
        setCurrent(room.code, playerId);
        socket.join(room.code);
        touch(room);
        broadcast(room);
      }
      reply({ exists: true, joined: Boolean(player), state: publicState(room), myAnswer: room.answers.get(playerId) ?? null,
        myAnswerInWordList: room.answers.has(playerId) ? isInWordList(room.answers.get(playerId)) : null });
    });

    // Name form: join the room with a display name.
    socket.on('joinRoom', ({ code, playerId, name } = {}, reply) => {
      if (typeof reply !== 'function') return;
      const room = getRoom(code);
      if (!room) return reply({ error: 'That room no longer exists.' });
      if (!isId(playerId)) return reply({ error: 'Something went wrong. Refresh the page and try again.' });
      const result = addPlayer(room, playerId, name);
      if (result.error) return reply({ error: result.error });
      setCurrent(room.code, playerId);
      socket.join(room.code);
      broadcast(room);
      reply({ ok: true, state: publicState(room) });
    });

    // Host only: remove a player from the room.
    socket.on('removePlayer', ({ targetId } = {}) => {
      const room = getRoom(current.code);
      if (!room || room.hostId !== current.playerId || targetId === room.hostId) return;
      if (!room.players.delete(targetId)) return;
      touch(room);
      // Tell the removed player's browser(s), then take them out of the room channel.
      for (const s of io.sockets.adapter.rooms.get(room.code) || []) {
        const other = io.sockets.sockets.get(s);
        if (other?.data.playerId === targetId) {
          other.emit('removed');
          other.leave(room.code);
        }
      }
      broadcast(room);
    });

    // Clock check: the browser uses this to work out how far its own clock
    // is from the server's, so countdowns match even on a phone set wrong.
    socket.on('timeSync', (_data, reply) => {
      if (typeof reply === 'function') reply(Date.now());
    });

    // Host only: start a game from the lobby.
    socket.on('startGame', () => {
      const room = getRoom(current.code);
      if (!room || room.hostId !== current.playerId || room.phase !== 'lobby') return;
      startGame(room, broadcast);
    });

    // Host only, on the Results screen: approve, reject or restore an answer.
    socket.on('judgeAnswer', ({ groupId, decision } = {}) => {
      const room = getRoom(current.code);
      if (!room || room.hostId !== current.playerId) return;
      judgeAnswer(room, String(groupId), decision, broadcast);
    });

    socket.on('judgeAll', ({ decision } = {}) => {
      const room = getRoom(current.code);
      if (!room || room.hostId !== current.playerId) return;
      judgeAllPending(room, decision, broadcast);
    });

    // A player's answer to the current question.
    socket.on('submitAnswer', ({ text } = {}, reply) => {
      if (typeof reply !== 'function') return;
      const room = getRoom(current.code);
      if (!room) return reply({ error: 'That room no longer exists.' });
      const result = submitAnswer(room, current.playerId, text);
      reply(result);
      // Everyone sees how many have answered (but not what).
      if (result.ok) broadcast(room);
    });

    socket.on('disconnect', () => {
      const room = getRoom(current.code);
      const player = room?.players.get(current.playerId);
      if (!player) return;
      // Only mark them away if they have no other open connection to this room.
      const stillHere = [...(io.sockets.adapter.rooms.get(room.code) || [])].some(
        (s) => io.sockets.sockets.get(s)?.data.playerId === current.playerId
      );
      if (!stillHere) {
        player.connected = false;
        broadcast(room);
      }
    });
  });

  return io;
}
