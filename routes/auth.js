// routes/auth.js
import { db } from '../lib/db.js';
import { sha256, newToken, newId, now } from '../lib/utils.js';

export function setupAuthRoutes(app) {
  
  // POST /auth/register
  app.post('/auth/register', async (req, reply) => {
    const { name, email, password } = await req.body;
    if (!email || !password) return reply.code(400).send({ error: 'missing_fields' });

    const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (exists) return reply.code(409).send({ error: 'email_exists' });

    const salt = newToken();
    const hash = sha256(password + salt);
    const token = newToken();
    const id = newId();

    db.prepare(
      `INSERT INTO users (id, name, email, salt, hash, api_token, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    ).run(id, name, email, salt, hash, token, now());

    return { ok: true, token, user: { id, name, email } };
  });

  // POST /auth/login
  app.post('/auth/login', async (req, reply) => {
    const { email, password } = await req.body;
    const u = db.prepare('SELECT * FROM users WHERE email = ?').get(email);

    if (!u) return reply.code(401).send({ error: 'bad_credentials' });

    const hash = sha256(password + u.salt);
    if (hash !== u.hash) return reply.code(401).send({ error: 'bad_credentials' });

    // Refrescar token en cada login
    const token = newToken();
    db.prepare('UPDATE users SET api_token = ? WHERE id = ?').run(token, u.id);

    return { ok: true, token, user: { id: u.id, name: u.name, email: u.email } };
  });

  // --- HU-04: RECUPERAR CONTRASEÑA ---

  // 1. SOLICITAR (Genera token y "envía correo" a la consola)
  app.post('/auth/forgot', async (req, reply) => {
    const { email } = await req.body;
    const u = db.prepare('SELECT id, name FROM users WHERE email = ?').get(email);
    
    if (!u) {
      return { ok: true, message: 'Si el correo existe, se envió un código.' };
    }

    const resetToken = Math.floor(100000 + Math.random() * 900000).toString(); // Código 6 dígitos
    
    // Guardamos token en la BD (Asegúrate de haber corrido migrate.js)
    db.prepare('UPDATE users SET reset_token = ? WHERE id = ?').run(resetToken, u.id);

    // --- SIMULADOR DE EMAIL ---
    console.log('==================================================');
    console.log(`📧 [SIMULADOR EMAIL] Para: ${email}`);
    console.log(`Hola ${u.name}, tu código de recuperación es: ${resetToken}`);
    console.log('==================================================');
    // ---------------------------

    return { ok: true, message: 'Código enviado (ver consola)' };
  });

  // 2. CAMBIAR PASSWORD (Con el token)
  app.post('/auth/reset', async (req, reply) => {
    const { email, token, newPassword } = await req.body;
    
    const u = db.prepare('SELECT id, salt FROM users WHERE email = ? AND reset_token = ?').get(email, token);
    
    if (!u) return reply.code(401).send({ error: 'Código inválido o expirado' });

    const newHash = sha256(newPassword + u.salt);
    
    // Actualizamos pass y borramos token
    db.prepare('UPDATE users SET hash = ?, reset_token = NULL WHERE id = ?').run(newHash, u.id);

    return { ok: true };
  });
}