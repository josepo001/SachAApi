// routes/profile.js
import { db } from '../lib/db.js';
import { requireUser } from '../lib/auth.js';
import { sha256, newToken } from '../lib/utils.js';

export function setupProfileRoutes(app) {

  // GET /me (Obtener mis datos)
  app.get('/me', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    return { ok: true, user };
  });

  // POST /me/update (HU-16: Editar)
  app.post('/me/update', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;

    const { name, email, password } = await req.body;

    if (name) {
      db.prepare('UPDATE users SET name = ? WHERE id = ?').run(name, user.id);
    }
    if (email && email !== user.email) {
      const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
      if (exists) return reply.code(409).send({ error: 'email_ocupado' });
      db.prepare('UPDATE users SET email = ? WHERE id = ?').run(email, user.id);
    }
    if (password) {
      const u = db.prepare('SELECT salt FROM users WHERE id = ?').get(user.id);
      const newHash = sha256(password + u.salt);
      db.prepare('UPDATE users SET hash = ? WHERE id = ?').run(newHash, user.id);
    }

    const newUser = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(user.id);
    return { ok: true, user: newUser };
  });
}