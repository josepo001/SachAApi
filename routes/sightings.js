// SachAApi/routes/sightings.js
import fs from 'fs';
import path from 'path';
import { db } from '../lib/db.js';
import { sniffImage, cosine, newId, now, getDistanceFromLatLonInKm } from '../lib/utils.js';
import { looksLikeAnimal } from '../lib/ai.js'; 
import { requireUser } from '../lib/auth.js';
import { UP_DIR, TMP_DIR } from '../lib/paths.js';

export function setupSightingRoutes(app) {
  
  // 1. MODERACIÓN
  app.post('/sightings/moderate', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    const file = await req.file();
    const buf = await file.toBuffer();
    
    const isAnimal = await looksLikeAnimal(buf, file.filename);
    
    if (!isAnimal) {
      return reply.code(422).send({ ok: false, error: 'not_animal' });
    }

    const tmpName = `tmp_${user.id}_${Date.now()}_${Math.random().toString(36).slice(2)}.jpg`;
    await fs.promises.writeFile(path.join(TMP_DIR, tmpName), buf);
    return { ok: true, tmpId: tmpName };
  });

  // 2. PUBLICACIÓN
  app.post('/sightings/submit', async (req, reply) => {
    const user = requireUser(req, reply);
    if (!user) return;
    const body = await req.body;
    
    const { tmpId, lat, lng, embedding, name, cond, size, behavior, notes, address } = body;
    const base = path.basename(tmpId);
    
    if (!fs.existsSync(path.join(TMP_DIR, base))) return reply.code(400).send({error: 'no_tmp'});

    let finalId = newId();
    let finalChainId = finalId; 
    let matchFound = false;

    // Lógica de Coincidencia
    const nLat = Number(lat), nLng = Number(lng);
    if (embedding && !Number.isNaN(nLat)) {
       const candidates = db.prepare(`SELECT s.id, s.chain_id, s.lat, s.lng, e.vec FROM sightings s JOIN embeddings e ON e.sighting_id = s.id WHERE s.chain_id IS NOT NULL`).all();
       
       for (const cand of candidates) {
         if (getDistanceFromLatLonInKm(nLat, nLng, cand.lat, cand.lng) > 1.5) continue;
         const sim = cosine(embedding, JSON.parse(cand.vec));
         if (sim > 0.85) { 
           finalChainId = cand.chain_id;
           matchFound = true; 
           break;
         }
       }
    }

    const fname = `img_${Date.now()}.jpg`;
    await fs.promises.rename(path.join(TMP_DIR, base), path.join(UP_DIR, fname));

    db.prepare(`INSERT INTO sightings (id, chain_id, user_id, lat, lng, file, created_at, name, cond, size, behavior, notes, address, sensitive) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,0)`)
      .run(finalId, finalChainId, user.id, nLat, nLng, fname, now(), name, cond, size, behavior, notes, address);
    
    if (embedding) {
      db.prepare(`INSERT INTO embeddings (sighting_id, dim, vec, created_at) VALUES (?,?,?,?)`)
        .run(finalId, embedding.length, JSON.stringify(embedding), now());
    }

    return { ok: true, linked: matchFound }; 
  });

  // 3. LEER MAPA (Limpio)
  app.get('/sightings', async (req) => {
    const limit = 200; 
    const rows = db.prepare(`
      SELECT id, chain_id, lat, lng, file, name, MAX(created_at) as created_at 
      FROM sightings 
      WHERE lat IS NOT NULL 
      GROUP BY chain_id 
      ORDER BY created_at DESC 
      LIMIT ?
    `).all(limit);
    return { ok: true, items: rows };
  });

  // 4. LEER DETALLE + COMENTARIOS (¡AQUÍ ESTABA EL ERROR!)
  app.get('/sightings/:id', async (req, reply) => {
    const { id } = req.params;
    const row = db.prepare('SELECT * FROM sightings WHERE id = ?').get(id);
    if (!row) return reply.code(404).send({ ok: false, error: 'not_found' });
    
    // CORRECCIÓN: Usamos 'root_sighting_id' en lugar de 'sighting_id'
    // También hacemos JOIN con usuarios para saber quién comentó
    const comments = db.prepare(`
      SELECT c.id, c.message as text, c.created_at, u.name as user_name, c.user_id
      FROM comments c
      LEFT JOIN users u ON u.id = c.user_id
      WHERE c.root_sighting_id = ? 
      ORDER BY c.created_at ASC
    `).all(id);
    
    return { ok: true, sighting: row, comments };
  });
}