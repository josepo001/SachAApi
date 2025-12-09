// lib/auth.js
import { db } from './db.js';

export function getAuthToken(req) {
  const h = req.headers['authorization'] || '';
  const m = /^Bearer\s+(.+)$/i.exec(h);
  return m ? m[1] : null;
}

export function requireUser(req, reply) {
  const tok = getAuthToken(req);
  if (!tok) {
    reply.code(401).send({ ok: false, error: 'no_auth' });
    return null;
  }

  const u = db
    .prepare('SELECT id, name, email FROM users WHERE api_token = ?')
    .get(tok);

  if (!u) {
    reply.code(401).send({ ok: false, error: 'invalid_token' });
    return null;
  }

  return u;
}
