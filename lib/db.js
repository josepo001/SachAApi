// lib/db.js
import path from 'path';
import Database from 'better-sqlite3';
import { DATA_DIR } from './paths.js';

const DB_PATH = path.join(DATA_DIR, 'app.db');

const db = new Database(DB_PATH);
db.pragma('foreign_keys = ON');

// Esquema igual al de tu server.js original
db.exec(`
CREATE TABLE IF NOT EXISTS users(
  id TEXT PRIMARY KEY, name TEXT, email TEXT UNIQUE NOT NULL,
  salt TEXT NOT NULL, hash TEXT NOT NULL, api_token TEXT UNIQUE, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS sightings(
  id TEXT PRIMARY KEY, user_id TEXT, lat REAL, lng REAL, file TEXT NOT NULL, created_at INTEGER NOT NULL,
  name TEXT, cond TEXT, size TEXT, behavior TEXT, notes TEXT, address TEXT, sensitive INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS embeddings(
  sighting_id TEXT PRIMARY KEY, dim INTEGER NOT NULL, vec TEXT NOT NULL, created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS watches(
  id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT, file TEXT, dim INTEGER NOT NULL,
  vec TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1, created_at INTEGER NOT NULL, resolved_at INTEGER
);
CREATE TABLE IF NOT EXISTS watch_hits(
  id TEXT PRIMARY KEY, watch_id TEXT NOT NULL, sighting_id TEXT NOT NULL, sim REAL NOT NULL, created_at INTEGER NOT NULL
);
`);

export { db, DB_PATH };
