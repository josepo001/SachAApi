// routes/uploads.js
import fs from 'fs';
import path from 'path';
import { UP_DIR } from '../lib/paths.js';

export function setupUploadRoutes(app) {
  // GET /uploads/:file
  app.get('/uploads/:file', async (req, reply) => {
    const f = path.join(UP_DIR, path.basename(req.params.file));
    if (!fs.existsSync(f)) {
      return reply.code(404).send();
    }

    const ext = path.extname(f).toLowerCase();
    const mime = ext === '.png' ? 'image/png' : 'image/jpeg';

    return reply.type(mime).send(fs.createReadStream(f));
  });
}
