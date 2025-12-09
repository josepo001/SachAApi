// server.js
import Fastify from 'fastify';
import multipart from '@fastify/multipart';
import cors from '@fastify/cors';

import './lib/paths.js';
import './lib/db.js';

import { setupAuthRoutes } from './routes/auth.js';
import { setupSightingRoutes } from './routes/sightings.js';
import { setupWatchRoutes } from './routes/watches.js';
import { setupSearchRoutes } from './routes/search.js';
import { setupUploadRoutes } from './routes/uploads.js';
import { setupCommentRoutes } from './routes/comments.js';
import { setupProfileRoutes } from './routes/profile.js'; // <--- NUEVO

const app = Fastify({ logger: true });

await app.register(cors, { origin: true, credentials: true });
await app.register(multipart, {
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 20 },
});

app.get('/health', async () => ({ ok: true }));

setupAuthRoutes(app);
setupSightingRoutes(app);
setupWatchRoutes(app);
setupSearchRoutes(app);
setupUploadRoutes(app);
setupCommentRoutes(app);
setupProfileRoutes(app); // <--- NUEVO

const PORT = 3000;
app.listen({ port: PORT, host: '0.0.0.0' }, (err) => {
  if (err) {
    app.log.error(err);
    process.exit(1);
  }
});