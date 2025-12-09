// routes/comments.js
import { db } from '../lib/db.js';
import { requireUser } from '../lib/auth.js';
import { newId, now } from '../lib/utils.js';

export function setupCommentRoutes(app) {
  
  // GET: Obtener comentarios de un avistamiento
  app.get('/sightings/:id/comments', async (req, reply) => {
    const { id } = req.params;
    
    // Traemos mensaje, fecha y nombre del usuario
    const rows = db.prepare(`
      SELECT c.id, c.message, c.created_at, u.name as user_name
      FROM comments c
      LEFT JOIN users u ON u.id = c.user_id
      WHERE c.root_sighting_id = ?
      ORDER BY c.created_at ASC
    `).all(id);

    return { ok: true, items: rows };
  });

  // POST: Publicar comentario
  app.post('/sightings/:id/comments', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;

    const { id } = req.params; // ID del avistamiento
    const { message } = await req.body;

    if (!message || !message.trim()) {
      return reply.code(400).send({error:'empty_message'});
    }

    const cid = newId();
    db.prepare(`
      INSERT INTO comments (id, root_sighting_id, user_id, message, created_at)
      VALUES (?, ?, ?, ?, ?)
    `).run(cid, id, user.id, message, now());

    return { ok: true, id: cid };
  });
}