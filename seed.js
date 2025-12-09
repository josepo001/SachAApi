// seed.js - Generador de Datos Falsos para Pruebas
import path from 'path';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';
import crypto from 'crypto';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DB_PATH = path.join(__dirname, 'data', 'app.db');

const db = new Database(DB_PATH);

// --- CONFIGURACIÓN ---
// Coordenadas centrales (Santiago aprox). 
// Si quieres que aparezcan cerca de ti, cambia esto por los nros que ves en tu mapa.
const CENTER_LAT = -33.45; 
const CENTER_LNG = -70.66;
const RADIUS_KM = 2; // Radio de dispersión de los puntos
const NUM_DOGS = 15; // Cuántos perros falsos crear

// Utils
const newId = () => crypto.randomUUID();
const now = () => Date.now();

// Generador de coordenadas aleatorias en un radio
function randomGeo(centerLat, centerLng, radiusKm) {
  const y0 = centerLat;
  const x0 = centerLng;
  const rd = radiusKm / 111.3; // 1 grado lat aprox 111.3km

  const u = Math.random();
  const v = Math.random();
  const w = rd * Math.sqrt(u);
  const t = 2 * Math.PI * v;
  const x = w * Math.cos(t);
  const y = w * Math.sin(t);

  // Ajuste simple para longitud (la tierra no es plana pero sirve para esto)
  const newLat = y + y0;
  const newLng = x + x0; // Debería ajustarse por cos(lat) pero para distancias cortas da igual

  return { lat: newLat, lng: newLng };
}

// Datos de relleno
const NAMES = ['Bobby', 'Rex', 'Manchas', 'Pelusa', 'Thor', 'Luna', 'Rocky', 'Max', 'Coco', 'Princesa'];
const CONDS = ['Sano', 'Herido', 'Hambriento', 'Asustado'];
const SIZES = ['Pequeño', 'Mediano', 'Grande'];

console.log('🌱 Iniciando siembra de datos...');

// 1. Obtener o Crear un Usuario Falso para asignar los reportes
let user = db.prepare('SELECT id FROM users LIMIT 1').get();
if (!user) {
  console.log('Creando usuario de prueba...');
  const uid = newId();
  db.prepare(`
    INSERT INTO users (id, name, email, salt, hash, created_at)
    VALUES (?, 'Tester Bot', 'bot@test.com', 'fake_salt', 'fake_hash', ?)
  `).run(uid, now());
  user = { id: uid };
}

// 2. Generar Avistamientos
const insertSighting = db.prepare(`
  INSERT INTO sightings (id, user_id, lat, lng, file, name, cond, size, behavior, notes, created_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Tranquilo', 'Generado automáticamente', ?)
`);

const insertEmb = db.prepare(`
  INSERT INTO embeddings (sighting_id, dim, vec, created_at)
  VALUES (?, ?, ?, ?)
`);

const insertComment = db.prepare(`
  INSERT INTO comments (id, root_sighting_id, user_id, message, created_at)
  VALUES (?, ?, ?, ?, ?)
`);

for (let i = 0; i < NUM_DOGS; i++) {
  const id = newId();
  const coords = randomGeo(CENTER_LAT, CENTER_LNG, RADIUS_KM);
  const name = NAMES[Math.floor(Math.random() * NAMES.length)];
  const cond = CONDS[Math.floor(Math.random() * CONDS.length)];
  const size = SIZES[Math.floor(Math.random() * SIZES.length)];

  // Insertar Avistamiento
  insertSighting.run(
    id, 
    user.id, 
    coords.lat, 
    coords.lng, 
    'test.jpg', // ¡Asegúrate de tener esta foto en uploads!
    name, 
    cond, 
    size, 
    now() - Math.floor(Math.random() * 10000000) // Fecha aleatoria en el pasado
  );

  // Insertar Vector Falso (Para que funcionen las búsquedas aunque sea mal)
  // Creamos un vector de 64 dim con valores aleatorios
  const vec = Array.from({length: 64}, () => Math.random());
  insertEmb.run(id, 64, JSON.stringify(vec), now());

  // Insertar Comentarios Random (A algunos)
  if (Math.random() > 0.5) {
    insertComment.run(newId(), id, user.id, '¿Sigue ahí?', now());
    if (Math.random() > 0.5) {
      insertComment.run(newId(), id, user.id, 'Sí, le dejé agua.', now() + 1000);
    }
  }
}

console.log(`✅ Se insertaron ${NUM_DOGS} perros alrededor de ${CENTER_LAT}, ${CENTER_LNG}`);
console.log('⚠️ Recuerda tener un archivo "test.jpg" en la carpeta uploads para ver las fotos.');