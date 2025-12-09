// seed_path.js
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, 'data', 'app.db');

const db = new Database(DB_PATH);

// Coordenadas de inicio (Edita esto si quieres que aparezca en tu casa)
const START_LAT = -33.4500; 
const START_LNG = -70.6600;

console.log('Generando camino de prueba...');

let userId = db.prepare('SELECT id FROM users LIMIT 1').get()?.id;
if (!userId) {
  userId = crypto.randomUUID();
  db.prepare("INSERT INTO users (id, name, email, salt, hash, created_at) VALUES (?, 'Bot', 'b@b.com', 's', 'h', ?)")
    .run(userId, Date.now());
}

const chainId = crypto.randomUUID();
const numPoints = 6;
// Vector de prueba
const vec = Array(64).fill(0.5); 

for (let i = 0; i < numPoints; i++) {
  const id = crypto.randomUUID();
  // Caminar en diagonal
  const lat = START_LAT + (i * 0.0015);
  const lng = START_LNG + (i * 0.0010);
  
  db.prepare(`
    INSERT INTO sightings (id, chain_id, user_id, lat, lng, file, created_at, name, sensitive)
    VALUES (?, ?, ?, ?, ?, 'test.jpg', ?, 'Perro Viajero', 0)
  `).run(id, chainId, userId, lat, lng, Date.now() + (i * 3600000));

  db.prepare('INSERT INTO embeddings (sighting_id, dim, vec, created_at) VALUES (?,64,?,?)')
    .run(id, JSON.stringify(vec), Date.now());
}

console.log('✅ Camino creado. Busca por foto con "test.jpg" para verlo.');