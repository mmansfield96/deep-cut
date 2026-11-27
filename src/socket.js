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
// Switch this tab to another player ID (used when taking back an away player).
export function setPlayerId(id) {
  try { sessionStorage.setItem('deepcut-player-id', id); } catch {}
  memoryId = id;
}

let memoryId = null; // fallback if the browser blocks sessionStorage

export function getPlayerId() {
  const KEY = 'deepcut-player-id';
  let id = memoryId;
  try { id = sessionStorage.getItem(KEY) || id; } catch {}
  if (!id) {
    id = crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2) + Date.now();
    try { sessionStorage.setItem(KEY, id); } catch {}
  }
  memoryId = id;
  return id;
}
