// lib/paths.js
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.join(__dirname, '..', 'data');
const UP_DIR   = path.join(__dirname, '..', 'uploads');
const TMP_DIR  = path.join(__dirname, '..', 'tmp');

// Asegura que existan los directorios necesarios
for (const d of [DATA_DIR, UP_DIR, TMP_DIR]) {
  if (!fs.existsSync(d)) {
    fs.mkdirSync(d, { recursive: true });
  }
}

export { DATA_DIR, UP_DIR, TMP_DIR };
