// The game server. In development it also runs Vite, so one command
// (npm run dev) serves the whole app on one address.
import express from 'express';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { attachGame } from './game.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const isProduction = process.env.NODE_ENV === 'production';
const port = process.env.PORT || 3000;

const app = express();
const httpServer = createServer(app);
attachGame(httpServer);

// A tiny check that the server is alive.
app.get('/api/health', (req, res) => res.json({ ok: true, time: Date.now() }));

if (isProduction) {
  // Serve the built front end, and send every page request to index.html
  // so links like /room/K7QX open the app.
  const dist = path.join(root, 'dist');
  app.use(express.static(dist));
  app.get('/{*path}', (req, res) => res.sendFile(path.join(dist, 'index.html')));
} else {
  const { createServer: createVite } = await import('vite');
  const vite = await createVite({ root, server: { middlewareMode: true }, appType: 'spa' });
  app.use(vite.middlewares);
}

httpServer.listen(port, () => {
  console.log(`Deep Cut is running at http://localhost:${port}`);
});
