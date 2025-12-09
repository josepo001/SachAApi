// migrate.js
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import Database from 'better-sqlite3';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA, 'app.db');

if (!fs.existsSync(DATA)) fs.mkdirSync(DATA, { recursive: true });

const db = new Database(DB_PATH);
db.pragma('foreign_keys = ON');

const run = (sql) => {
  try { db.exec(sql); console.log('OK:', sql.split('\n')[0]); }
  catch (e) {
    const msg = String(e.message || '');
    if (/duplicate column|already exists/i.test(msg)) console.log('SKIP:', msg);
    else { console.error('ERR:', msg); }
  }
};

// ===== Tablas base =====
run(`
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  name TEXT,
  email TEXT UNIQUE NOT NULL,
  salt TEXT NOT NULL,
  hash TEXT NOT NULL,
  reset_token TEXT,
  reset_at INTEGER,
  api_token TEXT UNIQUE,
  created_at INTEGER NOT NULL
);
`);

run(`
CREATE TABLE IF NOT EXISTS sightings (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  lat REAL,
  lng REAL,
  file TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
`);

// Columnas adicionales
[
  "ALTER TABLE sightings ADD COLUMN name TEXT",
  "ALTER TABLE sightings ADD COLUMN cond TEXT",
  "ALTER TABLE sightings ADD COLUMN size TEXT",
  "ALTER TABLE sightings ADD COLUMN behavior TEXT",
  "ALTER TABLE sightings ADD COLUMN notes TEXT",
  "ALTER TABLE sightings ADD COLUMN address TEXT",
  "ALTER TABLE sightings ADD COLUMN sensitive INTEGER DEFAULT 0",
  // NUEVO: chain_id para el rastreo
  "ALTER TABLE sightings ADD COLUMN chain_id TEXT"
].forEach(run);

// Si chain_id es null (datos viejos), lo llenamos con su propio ID
run("UPDATE sightings SET chain_id = id WHERE chain_id IS NULL");

run(`CREATE INDEX IF NOT EXISTS idx_sightings_user ON sightings(user_id);`);
run(`CREATE INDEX IF NOT EXISTS idx_chain ON sightings(chain_id);`); 

// ===== Embeddings =====
run(`
CREATE TABLE IF NOT EXISTS embeddings (
  sighting_id TEXT PRIMARY KEY,
  dim INTEGER NOT NULL,
  vec TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
`);
run(`CREATE INDEX IF NOT EXISTS idx_emb_created ON embeddings(created_at);`);

// ===== Mis mascotas =====
run(`
CREATE TABLE IF NOT EXISTS watches (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  name TEXT,
  file TEXT,
  dim INTEGER NOT NULL,
  vec TEXT NOT NULL,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL,
  resolved_at INTEGER
);
`);
run(`CREATE INDEX IF NOT EXISTS idx_watches_user ON watches(user_id);`);

run(`
CREATE TABLE IF NOT EXISTS watch_hits (
  id TEXT PRIMARY KEY,
  watch_id TEXT NOT NULL,
  sighting_id TEXT NOT NULL,
  sim REAL NOT NULL,
  created_at INTEGER NOT NULL
);
`);
run(`CREATE INDEX IF NOT EXISTS idx_hits_watch ON watch_hits(watch_id);`);

// ===== Comentarios =====
run(`
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  root_sighting_id TEXT NOT NULL,
  user_id TEXT,
  message TEXT NOT NULL,
  image TEXT,
  created_at INTEGER NOT NULL
);
`);
run(`CREATE INDEX IF NOT EXISTS idx_comments_root ON comments(root_sighting_id);`);

console.log('Migración completada.');
db.close();