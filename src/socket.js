// One live connection to the server, shared by every screen.
import { io } from 'socket.io-client';

export const socket = io();

// Send a message and wait for the server's reply.
export function ask(event, data) {
  return new Promise((resolve) => socket.emit(event, data, resolve));
}

// Each browser tab gets its own random player ID. It is kept in
// sessionStorage, which survives a refresh but is separate per tab,
// so two tabs on one computer count as two players (handy for testing).
export function getPlayerId() {
  const KEY = 'deepcut-player-id';
  let id = null;
  try { id = sessionStorage.getItem(KEY); } catch {}
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now();
    try { sessionStorage.setItem(KEY, id); } catch {}
  }
  return id;
}
