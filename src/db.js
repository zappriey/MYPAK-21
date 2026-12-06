const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const Database = require('better-sqlite3');

const seedActivities = require('../data/seed/activities');
const seedModels = require('../data/seed/models');
const seedContent = require('../data/seed/content');

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash };
}

function verifyPassword(password, salt, hash) {
  const test = crypto.scryptSync(password, salt, 64);
  const known = Buffer.from(hash, 'hex');
  return known.length === test.length && crypto.timingSafeEqual(known, test);
}

function openDb(file) {
  if (file !== ':memory:') fs.mkdirSync(path.dirname(file), { recursive: true });
  const db = new Database(file);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.exec(`
    CREATE TABLE IF NOT EXISTS activities (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      skill TEXT NOT NULL,
      mode TEXT NOT NULL,
      phase TEXT NOT NULL,
      duration TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      objective TEXT NOT NULL DEFAULT '',
      bbm TEXT NOT NULL DEFAULT '',
      layout TEXT NOT NULL DEFAULT '',
      steps TEXT NOT NULL DEFAULT '[]',
      control TEXT NOT NULL DEFAULT '',
      pbd TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL DEFAULT '',
      school TEXT NOT NULL DEFAULT '',
      level TEXT NOT NULL DEFAULT '',
      is_community INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published','pending','revision','rejected')),
      likes INTEGER NOT NULL DEFAULT 0,
      images TEXT NOT NULL DEFAULT '[]',
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS likes (
      activity_id TEXT NOT NULL REFERENCES activities(id) ON DELETE CASCADE,
      voter TEXT NOT NULL,
      PRIMARY KEY (activity_id, voter)
    );
    CREATE TABLE IF NOT EXISTS content (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS models (
      id TEXT PRIMARY KEY,
      sort INTEGER NOT NULL,
      data TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS dskp (
      level TEXT NOT NULL,
      skill TEXT NOT NULL,
      kod TEXT NOT NULL,
      sk TEXT NOT NULL,
      sp TEXT NOT NULL,
      PRIMARY KEY (level, kod)
    );
    CREATE TABLE IF NOT EXISTS dskp_sources (
      level TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      uploaded_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE TABLE IF NOT EXISTS admins (
      username TEXT PRIMARY KEY,
      salt TEXT NOT NULL,
      hash TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token TEXT PRIMARY KEY,
      username TEXT NOT NULL REFERENCES admins(username) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL
    );
  `);
  return db;
}

function seed(db, { dskpFile, adminUser, adminPassword, log = console.log } = {}) {
  const count = db.prepare('SELECT COUNT(*) AS n FROM activities').get().n;
  if (count === 0) {
    const ins = db.prepare(`INSERT INTO activities (id,title,skill,mode,phase,duration,summary,objective,bbm,layout,steps,control,pbd,author,school,is_community,status,likes)
      VALUES (@id,@title,@skill,@mode,@phase,@duration,@summary,@objective,@bbm,@layout,@steps,@control,@pbd,@author,@school,@is_community,'published',@likes)`);
    db.transaction(() => {
      for (const a of seedActivities) ins.run({ ...a, steps: JSON.stringify(a.steps), is_community: a.isCommunity ? 1 : 0, school: a.school || '' });
    })();
  }
  const setContent = db.prepare('INSERT OR IGNORE INTO content (key, value) VALUES (?, ?)');
  for (const [k, v] of Object.entries(seedContent)) setContent.run(k, JSON.stringify(v));

  if (db.prepare('SELECT COUNT(*) AS n FROM models').get().n === 0) {
    const insM = db.prepare('INSERT INTO models (id, sort, data) VALUES (?, ?, ?)');
    seedModels.forEach((m, i) => insM.run(m.id, i, JSON.stringify(m)));
  }

  if (dskpFile && db.prepare('SELECT COUNT(*) AS n FROM dskp').get().n === 0 && fs.existsSync(dskpFile)) {
    importDskp(db, JSON.parse(fs.readFileSync(dskpFile, 'utf8')), 'DSKP KSSM Bahasa Melayu Tingkatan 4 & 5');
  }

  if (db.prepare('SELECT COUNT(*) AS n FROM admins').get().n === 0) {
    const user = adminUser || 'admin';
    let pass = adminPassword;
    if (!pass) {
      pass = crypto.randomBytes(9).toString('base64url');
      log(`[MYPAK-21] Akaun admin dicipta. Nama pengguna: ${user}  Kata laluan sementara: ${pass}`);
      log('[MYPAK-21] Tetapkan ADMIN_PASSWORD dalam .env untuk kata laluan tetap.');
    }
    const { salt, hash } = hashPassword(pass);
    db.prepare('INSERT INTO admins (username, salt, hash) VALUES (?, ?, ?)').run(user, salt, hash);
  }
}

// rows: [{ ting|level, skill, kod, sk, sp: [{kod, teks}] }]
function importDskp(db, rows, title) {
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('Data DSKP kosong atau tidak sah.');
  const levels = new Set();
  const norm = rows.map((r) => {
    const level = r.level || (r.ting ? `Tingkatan ${r.ting}` : '');
    if (!level || !r.skill || !r.kod || !r.sk || !Array.isArray(r.sp)) throw new Error(`Baris DSKP tidak lengkap: ${JSON.stringify(r).slice(0, 80)}`);
    levels.add(level);
    return { level, skill: r.skill, kod: String(r.kod), sk: r.sk, sp: JSON.stringify(r.sp.map((s) => ({ kod: String(s.kod), teks: s.teks }))) };
  });
  db.transaction(() => {
    const del = db.prepare('DELETE FROM dskp WHERE level = ?');
    const src = db.prepare('INSERT OR REPLACE INTO dskp_sources (level, title, uploaded_at) VALUES (?, ?, datetime(\'now\'))');
    for (const l of levels) { del.run(l); src.run(l, title || 'DSKP'); }
    const ins = db.prepare('INSERT INTO dskp (level, skill, kod, sk, sp) VALUES (@level, @skill, @kod, @sk, @sp)');
    for (const r of norm) ins.run(r);
  })();
  return { levels: [...levels], sk: norm.length, sp: norm.reduce((n, r) => n + JSON.parse(r.sp).length, 0) };
}

function rowToActivity(r, { admin = false } = {}) {
  const a = {
    id: r.id, title: r.title, skill: r.skill, mode: r.mode, phase: r.phase, duration: r.duration,
    summary: r.summary, objective: r.objective, bbm: r.bbm, layout: r.layout, steps: JSON.parse(r.steps),
    control: r.control, pbd: r.pbd, author: r.author, school: r.school, level: r.level,
    isCommunity: !!r.is_community, likes: r.likes, images: JSON.parse(r.images), createdAt: r.created_at
  };
  if (admin) Object.assign(a, { status: r.status, adminNote: r.admin_note, updatedAt: r.updated_at });
  return a;
}

module.exports = { openDb, seed, importDskp, rowToActivity, hashPassword, verifyPassword };
