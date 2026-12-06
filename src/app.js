const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { rowToActivity, importDskp } = require('./db');
const { makeAuth } = require('./auth');
const C = require('./constants');

const str = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

function createApp({ db, uploadDir, secureCookie = false, publicDir = path.join(__dirname, '..', 'public') }) {
  fs.mkdirSync(uploadDir, { recursive: true });
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '2mb' }));
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    next();
  });

  const auth = makeAuth(db, { secureCookie });
  const getContent = (key) => {
    const r = db.prepare('SELECT value FROM content WHERE key = ?').get(key);
    return r ? JSON.parse(r.value) : null;
  };
  const formCfg = () => getContent('form') || { maxImages: 3, maxImageMB: 5 };

  // ---------- Muat naik gambar BBM ----------
  const ALLOWED = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };
  const storage = multer.diskStorage({
    destination: uploadDir,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(12).toString('hex') + ALLOWED[file.mimetype])
  });
  const upload = (req, res, next) => {
    const cfg = formCfg();
    multer({
      storage,
      limits: { fileSize: (cfg.maxImageMB || 5) * 1024 * 1024, files: cfg.maxImages || 3, fields: 30 },
      fileFilter: (r, file, cb) => (ALLOWED[file.mimetype] ? cb(null, true) : cb(new Error('Hanya gambar JPG, PNG atau WEBP dibenarkan.')))
    }).array('images', cfg.maxImages || 3)(req, res, (err) => {
      if (err) {
        const msg = err.code === 'LIMIT_FILE_SIZE' ? `Saiz gambar melebihi ${cfg.maxImageMB} MB.`
          : err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE' ? `Maksimum ${cfg.maxImages} gambar sahaja.` : err.message;
        return res.status(400).json({ error: msg });
      }
      next();
    });
  };

  // Had kadar ringkas untuk penghantaran awam
  const hits = new Map();
  const rateLimit = (max, windowMs) => (req, res, next) => {
    const key = req.path + '|' + (req.ip || 'x');
    const now = Date.now();
    const arr = (hits.get(key) || []).filter((t) => now - t < windowMs);
    if (arr.length >= max) return res.status(429).json({ error: 'Terlalu banyak permintaan. Cuba sebentar lagi.' });
    arr.push(now); hits.set(key, arr); next();
  };

  const api = express.Router();

  // ---------- API awam ----------
  api.get('/content', (req, res) => {
    const out = {};
    for (const k of C.CONTENT_KEYS) out[k] = getContent(k);
    out.stats = { totalActivities: db.prepare("SELECT COUNT(*) n FROM activities WHERE status='published'").get().n,
      communityCount: db.prepare("SELECT COUNT(*) n FROM activities WHERE status='published' AND is_community=1").get().n };
    res.json(out);
  });

  api.get('/activities', (req, res) => {
    let sql = "SELECT * FROM activities WHERE status = 'published'";
    const p = [];
    if (C.SKILLS.includes(req.query.skill)) { sql += ' AND skill = ?'; p.push(req.query.skill); }
    if (C.MODES.includes(req.query.mode)) { sql += ' AND mode = ?'; p.push(req.query.mode); }
    if (C.PHASES.includes(req.query.phase)) { sql += ' AND phase = ?'; p.push(req.query.phase); }
    if (req.query.community === '1') sql += ' AND is_community = 1';
    const q = str(req.query.q, 100).toLowerCase();
    if (q) {
      sql += ' AND (lower(title) LIKE ? OR lower(summary) LIKE ? OR lower(skill) LIKE ? OR lower(bbm) LIKE ?)';
      const like = `%${q.replace(/[%_]/g, '')}%`; p.push(like, like, like, like);
    }
    sql += ' ORDER BY is_community DESC, created_at DESC, rowid';
    res.json(db.prepare(sql).all(...p).map((r) => rowToActivity(r)));
  });

  api.get('/activities/:id', (req, res) => {
    const r = db.prepare("SELECT * FROM activities WHERE id = ? AND status = 'published'").get(req.params.id);
    if (!r) return res.status(404).json({ error: 'Aktiviti tidak ditemui.' });
    res.json(rowToActivity(r));
  });

  api.post('/activities/:id/like', rateLimit(60, 60 * 1000), (req, res) => {
    const r = db.prepare("SELECT id FROM activities WHERE id = ? AND status = 'published'").get(req.params.id);
    if (!r) return res.status(404).json({ error: 'Aktiviti tidak ditemui.' });
    const voter = crypto.createHash('sha256').update(String(req.ip) + '|' + String(req.headers['user-agent'] || '')).digest('hex');
    const info = db.prepare('INSERT OR IGNORE INTO likes (activity_id, voter) VALUES (?, ?)').run(r.id, voter);
    if (info.changes) db.prepare('UPDATE activities SET likes = likes + 1 WHERE id = ?').run(r.id);
    res.json({ likes: db.prepare('SELECT likes FROM activities WHERE id = ?').get(r.id).likes, liked: true });
  });

  api.post('/submissions', rateLimit(5, 10 * 60 * 1000), upload, (req, res) => {
    const b = req.body || {};
    const cleanup = () => (req.files || []).forEach((f) => fs.rm(f.path, () => {}));
    const title = str(b.title, 150), skill = str(b.skill), mode = str(b.mode), phase = str(b.phase) || 'Langkah Perkembangan';
    const level = str(b.level, 30), bbm = str(b.bbm, 500), control = str(b.control, 500), stepsRaw = str(b.steps, 3000);
    const missing = [];
    if (!title) missing.push('Tajuk Aktiviti');
    if (!C.SKILLS.includes(skill)) missing.push('Kemahiran Bahasa');
    if (!C.MODES.includes(mode)) missing.push('Mod');
    if (!C.PHASES.includes(phase)) missing.push('Fasa PdP');
    if (!C.LEVELS.includes(level)) missing.push('Tahun / Tingkatan');
    if (!bbm) missing.push('BBM');
    if (!stepsRaw) missing.push('Langkah Pelaksanaan');
    if (!control) missing.push('Tip Kawalan Kelas');
    if (missing.length) { cleanup(); return res.status(400).json({ error: 'Sila lengkapkan: ' + missing.join(', ') + '.' }); }
    const steps = stepsRaw.split(/\n+|(?<=\.)\s+(?=[A-Z0-9])/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
    const id = 'sub-' + crypto.randomBytes(6).toString('hex');
    const images = (req.files || []).map((f) => '/uploads/' + path.basename(f.path));
    db.prepare(`INSERT INTO activities (id,title,skill,mode,phase,duration,summary,bbm,steps,control,author,school,level,is_community,status,images)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,1,'pending',?)`).run(
      id, title, skill, mode, phase, str(b.duration, 40) || '15 - 20 Minit', steps.join(' ').slice(0, 220), bbm, JSON.stringify(steps), control,
      str(b.author, 80) || 'Guru (tanpa nama)', str(b.school, 120), level, JSON.stringify(images));
    res.status(201).json({ id, status: 'pending', message: formCfg().successMessage });
  });

  api.get('/models', (req, res) => {
    res.json(db.prepare('SELECT data FROM models ORDER BY sort').all().map((r) => JSON.parse(r.data)));
  });

  api.get('/dskp/levels', (req, res) => {
    res.json(db.prepare('SELECT s.level, s.title, s.uploaded_at AS uploadedAt, COUNT(d.kod) AS sk FROM dskp_sources s LEFT JOIN dskp d ON d.level = s.level GROUP BY s.level ORDER BY s.level').all());
  });

  api.get('/dskp', (req, res) => {
    const level = str(req.query.level, 30);
    let rows = db.prepare('SELECT * FROM dskp WHERE level = ?').all(level);
    if (C.SKILLS.includes(req.query.skill)) rows = rows.filter((r) => r.skill === req.query.skill);
    rows.sort((a, b) => a.kod.localeCompare(b.kod, undefined, { numeric: true }));
    res.json(rows.map((r) => ({ level: r.level, skill: r.skill, kod: r.kod, sk: r.sk, sp: JSON.parse(r.sp) })));
  });

  // ---------- API admin ----------
  api.post('/admin/login', auth.login);
  api.post('/admin/logout', auth.logout);
  api.get('/admin/me', (req, res) => {
    const who = auth.current(req);
    return who ? res.json({ username: who.username }) : res.status(401).json({ error: 'Belum log masuk.' });
  });

  const admin = express.Router();
  admin.use(auth.requireAdmin);
  admin.use((req, res, next) => {
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && req.method !== 'DELETE' && !req.is('application/json')) {
      return res.status(415).json({ error: 'Gunakan JSON.' });
    }
    next();
  });
  admin.post('/password', auth.changePassword);

  admin.get('/summary', (req, res) => {
    const counts = Object.fromEntries(C.STATUSES.map((s) => [s, 0]));
    for (const r of db.prepare("SELECT status, COUNT(*) n FROM activities WHERE is_community = 1 GROUP BY status").all()) counts[r.status] = r.n;
    res.json({ submissions: counts, activities: db.prepare("SELECT COUNT(*) n FROM activities WHERE status='published'").get().n });
  });

  admin.get('/submissions', (req, res) => {
    const st = C.STATUSES.includes(req.query.status) ? req.query.status : 'pending';
    res.json(db.prepare('SELECT * FROM activities WHERE is_community = 1 AND status = ? ORDER BY created_at DESC').all(st).map((r) => rowToActivity(r, { admin: true })));
  });

  admin.get('/activities', (req, res) => {
    res.json(db.prepare("SELECT * FROM activities WHERE status = 'published' ORDER BY is_community, rowid").all().map((r) => rowToActivity(r, { admin: true })));
  });

  const ACT_FIELDS = ['title', 'skill', 'mode', 'phase', 'duration', 'summary', 'objective', 'bbm', 'layout', 'control', 'pbd', 'author', 'school', 'level'];
  function readActivity(b, partial) {
    const out = {};
    for (const f of ACT_FIELDS) if (b[f] !== undefined) out[f] = str(b[f], 3000);
    if (b.steps !== undefined) out.steps = JSON.stringify((Array.isArray(b.steps) ? b.steps : []).map((s) => str(s, 500)).filter(Boolean));
    if (!partial || out.skill !== undefined) if (!C.SKILLS.includes(out.skill)) return { error: 'Kemahiran tidak sah.' };
    if (!partial || out.mode !== undefined) if (!C.MODES.includes(out.mode)) return { error: 'Mod tidak sah.' };
    if (!partial || out.phase !== undefined) if (!C.PHASES.includes(out.phase)) return { error: 'Fasa PdP tidak sah.' };
    if (!partial && !out.title) return { error: 'Tajuk diperlukan.' };
    if (partial && out.title !== undefined && !out.title) return { error: 'Tajuk diperlukan.' };
    return { data: out };
  }

  admin.post('/activities', (req, res) => {
    const { error, data } = readActivity(req.body || {}, false);
    if (error) return res.status(400).json({ error });
    const id = 'act-' + crypto.randomBytes(5).toString('hex');
    const cols = Object.keys(data);
    db.prepare(`INSERT INTO activities (id, ${cols.join(',')}, author, status) VALUES (?, ${cols.map(() => '?').join(',')}, ?, 'published')`)
      .run(id, ...cols.map((c) => data[c]), data.author || 'Pangkalan Data Teras Pedagogi-BM 21');
    res.status(201).json(rowToActivity(db.prepare('SELECT * FROM activities WHERE id = ?').get(id), { admin: true }));
  });

  admin.patch('/activities/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM activities WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Aktiviti tidak ditemui.' });
    const { error, data } = readActivity(req.body || {}, true);
    if (error) return res.status(400).json({ error });
    const cols = Object.keys(data);
    if (cols.length) db.prepare(`UPDATE activities SET ${cols.map((c) => c + ' = ?').join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(...cols.map((c) => data[c]), row.id);
    res.json(rowToActivity(db.prepare('SELECT * FROM activities WHERE id = ?').get(row.id), { admin: true }));
  });

  admin.delete('/activities/:id', (req, res) => {
    const row = db.prepare('SELECT images FROM activities WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Aktiviti tidak ditemui.' });
    db.prepare('DELETE FROM activities WHERE id = ?').run(req.params.id);
    for (const img of JSON.parse(row.images)) fs.rm(path.join(uploadDir, path.basename(img)), () => {});
    res.json({ ok: true });
  });

  // Semakan sumbangan: lulus / minta pembetulan / tolak
  admin.post('/submissions/:id/review', (req, res) => {
    const row = db.prepare('SELECT * FROM activities WHERE id = ? AND is_community = 1').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Sumbangan tidak ditemui.' });
    const action = req.body && req.body.action;
    const map = { approve: 'published', revise: 'revision', reject: 'rejected', reopen: 'pending' };
    if (!map[action]) return res.status(400).json({ error: 'Tindakan tidak sah.' });
    const extra = {};
    for (const f of ['objective', 'pbd']) if (typeof req.body[f] === 'string' && req.body[f].trim()) extra[f] = str(req.body[f]);
    const sets = ['status = ?', 'admin_note = ?', "updated_at = datetime('now')"];
    const vals = [map[action], str(req.body.note, 1000)];
    for (const [k, v] of Object.entries(extra)) { sets.push(k + ' = ?'); vals.push(v); }
    if (action === 'approve') { sets.push("created_at = datetime('now')"); }
    db.prepare(`UPDATE activities SET ${sets.join(', ')} WHERE id = ?`).run(...vals, row.id);
    res.json(rowToActivity(db.prepare('SELECT * FROM activities WHERE id = ?').get(row.id), { admin: true }));
  });

  admin.get('/content', (req, res) => {
    const out = {};
    for (const k of C.CONTENT_KEYS) out[k] = getContent(k);
    res.json(out);
  });

  admin.put('/content/:key', (req, res) => {
    if (!C.CONTENT_KEYS.includes(req.params.key)) return res.status(404).json({ error: 'Segmen tidak dikenali.' });
    const v = req.body;
    if (!v || typeof v !== 'object' || Array.isArray(v)) return res.status(400).json({ error: 'Kandungan tidak sah.' });
    if (req.params.key === 'form') {
      v.maxImages = Math.min(Math.max(parseInt(v.maxImages, 10) || 3, 0), 10);
      v.maxImageMB = Math.min(Math.max(parseInt(v.maxImageMB, 10) || 5, 1), 20);
    }
    db.prepare("INSERT INTO content (key, value, updated_at) VALUES (?, ?, datetime('now')) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at")
      .run(req.params.key, JSON.stringify(v));
    res.json(getContent(req.params.key));
  });

  admin.put('/models/:id', (req, res) => {
    const row = db.prepare('SELECT * FROM models WHERE id = ?').get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Model tidak ditemui.' });
    const b = req.body || {};
    const cur = JSON.parse(row.data);
    const next = {
      ...cur,
      name: str(b.name, 100) || cur.name,
      rec: Array.isArray(b.rec) ? b.rec.map((s) => str(s, 10)).filter((s) => /^\d\.\d+$/.test(s)) : cur.rec,
      pak: Array.isArray(b.pak) ? b.pak.filter((p) => Array.isArray(p) && p[0]).map((p) => [str(p[0], 80), str(p[1], 160)]) : cur.pak,
      fasa: Array.isArray(b.fasa) ? b.fasa.filter((f) => Array.isArray(f) && f[0]).map((f) => [str(f[0], 80), str(f[1], 400)]) : cur.fasa
    };
    db.prepare('UPDATE models SET data = ? WHERE id = ?').run(JSON.stringify(next), row.id);
    res.json(next);
  });

  admin.post('/dskp', (req, res) => {
    try {
      const { title, rows } = req.body || {};
      res.json(importDskp(db, rows, str(title, 150) || 'DSKP'));
    } catch (e) {
      res.status(400).json({ error: e.message });
    }
  });

  admin.delete('/dskp/:level', (req, res) => {
    db.prepare('DELETE FROM dskp WHERE level = ?').run(req.params.level);
    db.prepare('DELETE FROM dskp_sources WHERE level = ?').run(req.params.level);
    res.json({ ok: true });
  });

  api.use('/admin', admin);
  app.use('/api', api);
  app.use('/api', (req, res) => res.status(404).json({ error: 'Tidak ditemui.' }));

  app.use('/uploads', express.static(uploadDir, { fallthrough: false, maxAge: '7d' }));
  // Fail data Mod Demo hanya untuk hosting statik (Vercel); pelayan penuh tidak menggunakannya.
  app.get('/demo-data.js', (req, res) => res.type('application/javascript').send('/* mod pelayan penuh */'));
  app.get('/admin', (req, res) => res.sendFile(path.join(publicDir, 'admin.html')));
  app.use(express.static(publicDir, { extensions: ['html'] }));
  app.use((err, req, res, next) => {
    if (err.status === 404) return res.status(404).send('Tidak ditemui');
    console.error(err);
    res.status(500).json({ error: 'Ralat pelayan.' });
  });
  return app;
}

module.exports = { createApp };
