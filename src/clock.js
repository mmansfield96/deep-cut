// Keeps this browser's countdowns in step with the server's clock.
// We ask the server for its time a few times, measure how long each
// round trip took, and trust the quickest one most.
import { useEffect, useState } from 'react';
import { socket } from './socket.js';

let offset = 0; // add this to Date.now() to get server time

export function serverNow() {
  return Date.now() + offset;
}

function pingOnce() {
  return new Promise((resolve) => {
    const sent = Date.now();
    socket.emit('timeSync', null, (serverTime) => {
      const received = Date.now();
      const roundTrip = received - sent;
      // The server read its clock roughly halfway through the round trip.
      resolve({ roundTrip, offset: serverTime + roundTrip / 2 - received });
    });
  });
}

export async function syncClock() {
  const samples = [];
  for (let i = 0; i < 5; i++) samples.push(await pingOnce());
  samples.sort((a, b) => a.roundTrip - b.roundTrip);
  offset = samples[0].offset;
  if (typeof window !== 'undefined') window.__deepcutClockOffset = offset; // handy for testing
}

socket.on('connect', syncClock);

// Re-draws the component about 30 times a second, for smooth countdowns.
export function useServerNow(active = true) {
  const [now, setNow] = useState(serverNow);
  useEffect(() => {
    if (!active) return;
    let frame;
    let last = 0;
    const tick = (t) => {
      if (t - last > 33) { setNow(serverNow()); last = t; }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active]);
  return now;
}
