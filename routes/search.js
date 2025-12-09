// routes/search.js
import { db } from '../lib/db.js';
import { cosine } from '../lib/utils.js';

export function setupSearchRoutes(app) {
  app.post('/search/vec', async (req, reply) => {
    const { embedding = null, minSim = 0.88, limit = 10 } = await req.body;

    const emb = Array.isArray(embedding) ? embedding : null;
    if (!emb || !emb.length) return reply.code(400).send({ error: 'no_embedding' });

    // 1. Buscar coincidencias visuales
    const rows = db.prepare(`
        SELECT s.id, s.chain_id, e.vec
        FROM embeddings e
        JOIN sightings s ON s.id = e.sighting_id
        WHERE s.lat IS NOT NULL
    `).all();

    const hits = [];
    for (const r of rows) {
      const v = JSON.parse(r.vec || '[]');
      const sim = cosine(emb, v);
      if (sim >= Number(minSim)) {
        hits.push({ id: r.id, chain_id: r.chain_id, sim });
      }
    }

    hits.sort((a, b) => b.sim - a.sim);
    const topHits = hits.slice(0, limit);

    if (topHits.length === 0) return { ok: true, items: [] };

    // 2. TRAER HISTORIAL COMPLETO (RUTAS)
    const chainIds = [...new Set(topHits.map(h => h.chain_id).filter(c => c))];

    if (chainIds.length === 0) return { ok: true, items: [] };

    const history = db.prepare(`
      SELECT id, chain_id, lat, lng, file, name, created_at
      FROM sightings
      WHERE chain_id IN (${chainIds.map(() => '?').join(',')})
      ORDER BY created_at ASC
    `).all(...chainIds);

    // Marcamos cuál fue el match visual exacto
    const result = history.map(h => {
      const originalHit = topHits.find(t => t.id === h.id);
      return {
        ...h,
        sim: originalHit ? originalHit.sim : 0, 
        isVisualMatch: !!originalHit
      };
    });

    return { ok: true, items: result };
  });
}