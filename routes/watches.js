// routes/watches.js
import fs from 'fs';
import path from 'path';
import { db } from '../lib/db.js';
import { sniffImage, newId, now } from '../lib/utils.js';
import { looksLikeAnimal } from '../lib/ai.js';
import { requireUser } from '../lib/auth.js';
import { UP_DIR } from '../lib/paths.js';

export function setupWatchRoutes(app) {
  // POST /watches
  app.post('/watches', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;

    try {
      const f = await req.file();
      if (!f) {
        return reply.code(400).send({ ok: false, error: 'no_file' });
      }

      const fields = f.fields || {};
      const name = fields.name?.value
        ? String(fields.name.value).trim()
        : null;

      let vec = null;
      if (fields.vec?.value) {
        try {
          vec = JSON.parse(fields.vec.value);
        } catch {
          // ignore parse error
        }
      }
      if (!Array.isArray(vec)) vec = [];
      const dim = vec.length;

      const buf = await f.toBuffer();
      const meta = sniffImage(buf);
      if (!meta) {
        return reply
          .code(415)
          .send({ ok: false, error: 'source_image_cannot_be_decoded' });
      }

      const isAnimal = await looksLikeAnimal(buf);
      if (!isAnimal) {
        return reply.code(422).send({ ok: false, error: 'not_animal' });
      }

      const fname = `watch_${user.id}_${Date.now()}${meta.ext}`;
      await fs.promises.writeFile(path.join(UP_DIR, fname), buf);

      const id = newId();
      db.prepare(
        `INSERT INTO watches (id,user_id,name,file,dim,vec,active,created_at)
         VALUES (?,?,?,?,?,?,1,?)`
      ).run(id, user.id, name, fname, dim, JSON.stringify(vec), now());

      return { ok: true, watch: { id, name, file: fname } };
    } catch (e) {
      req.log.error({ err: e }, 'POST /watches failed');
      return reply.code(500).send({ ok: false, error: 'server_error' });
    }
  });

  // GET /me/watches
  app.get('/me/watches', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;

    const rows = db
      .prepare(
        `SELECT id,name,file,active,created_at,resolved_at
         FROM watches
         WHERE user_id = ?
         ORDER BY created_at DESC`
      )
      .all(user.id);

    return { ok: true, items: rows };
  });

  // POST /watches/:id/resolve
  app.post('/watches/:id/resolve', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;

    const { id } = req.params;
    const w = db
      .prepare('SELECT user_id,file,active FROM watches WHERE id = ?')
      .get(id);

    if (!w) {
      return reply.code(404).send({ ok: false, error: 'not_found' });
    }

    if (w.user_id !== user.id) {
      return reply.code(403).send({ ok: false, error: 'forbidden' });
    }

    if (w.file) {
      const f = path.join(UP_DIR, path.basename(w.file));
      if (fs.existsSync(f)) {
        try {
          await fs.promises.unlink(f);
        } catch {
          // ignorar error
        }
      }
    }

    db.prepare(
      'UPDATE watches SET active = 0, file = NULL, resolved_at = ? WHERE id = ?'
    ).run(now(), id);

    return { ok: true };
  });

  // GET /me/watch-hits
  app.get('/me/watch-hits', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;

    const rows = db
      .prepare(
        `SELECT h.id,h.watch_id,h.sighting_id,h.sim,h.created_at,
                s.file AS sight_file,s.lat,s.lng,s.created_at AS sight_time,
                w.name AS watch_name
         FROM watch_hits h
         JOIN watches w ON w.id = h.watch_id
         JOIN sightings s ON s.id = h.sighting_id
         WHERE w.user_id = ?
         ORDER BY h.created_at DESC`
      )
      .all(user.id);

    return { ok: true, items: rows };
  });
}
