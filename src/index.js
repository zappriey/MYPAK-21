const path = require('path');
const fs = require('fs');

// Muatkan .env ringkas (tanpa kebergantungan tambahan)
const envFile = path.join(__dirname, '..', '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z_][A-Z0-9_]*)\s*=\s*(.*)\s*$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}

const { openDb, seed } = require('./db');
const { createApp } = require('./app');

const root = path.join(__dirname, '..');
const dbFile = process.env.DB_FILE || path.join(root, 'data', 'mypak21.db');
const uploadDir = process.env.UPLOAD_DIR || path.join(root, 'uploads');
const port = Number(process.env.PORT) || 3000;

const db = openDb(dbFile);
seed(db, {
  dskpFile: path.join(root, 'data', 'dskp-bm-t4-t5.json'),
  adminUser: process.env.ADMIN_USERNAME,
  adminPassword: process.env.ADMIN_PASSWORD
});

const app = createApp({ db, uploadDir, secureCookie: process.env.COOKIE_SECURE === 'true' });
app.listen(port, () => console.log(`[MYPAK-21] Portal berjalan di http://localhost:${port}  (admin: /admin)`));
