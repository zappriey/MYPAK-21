// Logik API dikongsi: digunakan oleh Mod Demo (pelayar) DAN backend Google Apps Script (apps-script/Code.gs dijana daripada fail ini).
// Fail ini mesti kekal segerak (tiada async/fetch/URL/FileReader) supaya boleh berjalan dalam Apps Script.
//
// env = {
//   db: { activities, content, models, dskp, sources, likes },   // jadual data (boleh dibaca/ditulis semula)
//   save(table),                                                  // simpan jadual yang berubah
//   auth: { login(u, p) -> {username, token?}, logout(), me() -> username|null, changePassword(cur, next) },
//   storeImage({ name, type, data }) -> url,                      // data = dataURL base64
//   voter: 'id pengundi',                                         // untuk had satu suka seorang
//   limit(kind) -> boolean                                        // pilihan: had kadar (true = dibenarkan)
// }
function MP_createHandler(env) {
  if (!env || !env.db) throw new Error('Fungsi dalaman. Dalam editor Apps Script, pilih fungsi "setup" dalam senarai lungsur dan tekan Run.');
  var SKILLS = ['Mendengar & Bertutur', 'Membaca', 'Menulis', 'Seni Bahasa', 'Tatabahasa'];
  var MODES = ['Bukan Digital (Kos Rendah)', 'Digital Interaktif', 'Main Peranan / Kinestetik'];
  var PHASES = ['Set Induksi', 'Langkah Perkembangan', 'Pengukuhan / Penutup'];
  var STATUSES = ['published', 'pending', 'revision', 'rejected'];
  var ACT = ['title', 'skill', 'mode', 'phase', 'duration', 'summary', 'objective', 'bbm', 'layout', 'control', 'pbd', 'author', 'school', 'level'];
  var db = env.db;

  function now() { return new Date().toISOString().replace('T', ' ').slice(0, 19); }
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function err(status, message) { var e = new Error(message); e.status = status; return e; }
  function str(v, max) { return typeof v === 'string' ? v.trim().slice(0, max || 2000) : ''; }
  function rid(prefix) { return prefix + Math.random().toString(36).slice(2, 10); }
  function pub(a) { var o = clone(a); delete o.status; delete o.adminNote; delete o.updatedAt; return o; }
  function cmpKod(a, b) {
    var x = String(a.kod).split('.'), y = String(b.kod).split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var d = (+x[i] || 0) - (+y[i] || 0); if (d) return d; }
    return 0;
  }
  function published() { return db.activities.filter(function (a) { return a.status === 'published'; }); }
  function requireAdmin() { if (!env.auth.me()) throw err(401, 'Sila log masuk sebagai admin.'); }
  function limit(kind, msg) { if (env.limit && !env.limit(kind)) throw err(429, msg); }

  function applyActivity(a, b) {
    ACT.forEach(function (f) { if (b[f] !== undefined) a[f] = str(b[f], 3000); });
    if (Array.isArray(b.steps)) a.steps = b.steps.map(function (s) { return str(s, 500); }).filter(Boolean);
    if (!a.title) throw err(400, 'Tajuk diperlukan.');
    if (SKILLS.indexOf(a.skill) < 0) throw err(400, 'Kemahiran tidak sah.');
    a.updatedAt = now();
  }

  function submit(body) {
    body = body || {};
    function g(k) { return str(body[k], 3000); }
    var missing = [];
    if (!g('title')) missing.push('Tajuk Aktiviti');
    if (!g('bbm')) missing.push('BBM');
    if (!g('steps')) missing.push('Langkah Pelaksanaan');
    if (!g('control')) missing.push('Tip Kawalan Kelas');
    if (missing.length) throw err(400, 'Sila lengkapkan: ' + missing.join(', ') + '.');
    var cfg = db.content.form || {};
    var maxImages = cfg.maxImages == null ? 3 : cfg.maxImages, maxMB = cfg.maxImageMB || 5;
    var files = (Array.isArray(body.images) ? body.images : []).filter(function (f) { return f && f.data; });
    if (files.length > maxImages) throw err(400, 'Maksimum ' + maxImages + ' gambar sahaja.');
    files.forEach(function (f) {
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(f.data)) throw err(400, 'Hanya gambar JPG, PNG atau WEBP dibenarkan.');
      if ((f.data.length - f.data.indexOf(',')) * 0.75 > maxMB * 1024 * 1024) throw err(400, 'Saiz gambar melebihi ' + maxMB + ' MB.');
    });
    limit('submit', 'Terlalu banyak penghantaran. Sila cuba sebentar lagi.');
    var images = files.map(function (f) { return env.storeImage({ name: str(f.name, 120) || 'gambar', type: f.data.slice(5, f.data.indexOf(';')), data: f.data }); });
    var steps = g('steps').split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean).slice(0, 12);
    var t = now();
    db.activities.push({
      id: rid('sub-'), title: g('title'), skill: SKILLS.indexOf(g('skill')) >= 0 ? g('skill') : SKILLS[0], mode: g('mode'), phase: g('phase') || 'Langkah Perkembangan',
      duration: g('duration') || '15 - 20 Minit', summary: steps.join(' ').slice(0, 220), objective: '', bbm: g('bbm'), layout: '', steps: steps, control: g('control'), pbd: '',
      author: g('author') || 'Guru (tanpa nama)', school: g('school'), level: g('level'), isCommunity: true, likes: 0, images: images,
      status: 'pending', adminNote: '', createdAt: t, updatedAt: t
    });
    env.save('activities');
    return { status: 'pending', message: cfg.successMessage || 'Terima kasih! Sumbangan anda akan disemak oleh admin.' };
  }

  function importDskp(body) {
    var rows = body.rows;
    if (!Array.isArray(rows) || !rows.length) throw err(400, 'Data DSKP kosong atau tidak sah.');
    var levels = {}, sp = 0;
    var norm = rows.map(function (r) {
      var level = r.level || (r.ting ? 'Tingkatan ' + r.ting : '');
      if (!level || !r.skill || !r.kod || !r.sk || !Array.isArray(r.sp)) throw err(400, 'Baris DSKP tidak lengkap.');
      levels[level] = true; sp += r.sp.length;
      return { level: level, skill: r.skill, kod: String(r.kod), sk: r.sk, sp: r.sp.map(function (s) { return { kod: String(s.kod), teks: s.teks }; }) };
    });
    var lv = Object.keys(levels);
    db.dskp = db.dskp.filter(function (d) { return !levels[d.level]; }).concat(norm);
    db.sources = db.sources.filter(function (s) { return !levels[s.level]; }).concat(lv.map(function (l) { return { level: l, title: str(body.title, 150) || 'DSKP', uploadedAt: now() }; }));
    env.save('dskp'); env.save('sources');
    return { levels: lv, sk: norm.length, sp: sp };
  }

  // method: 'GET' | 'POST' | ...; path: '/api/...' atau '/...'; query: objek; body: objek JSON
  return function handle(method, path, query, body) {
    method = String(method || 'GET').toUpperCase();
    var p = String(path || '').replace(/^\/api/, '');
    var q = query || {};
    body = body || {};
    var seg = p.split('/').filter(Boolean).map(decodeURIComponent);

    // ---------- awam ----------
    if (method === 'GET' && p === '/content') {
      var pubs = published();
      var c = clone(db.content);
      c.stats = { totalActivities: pubs.length, communityCount: pubs.filter(function (a) { return a.isCommunity; }).length };
      return c;
    }
    if (method === 'GET' && p === '/activities') {
      var list = published();
      if (SKILLS.indexOf(q.skill) >= 0) list = list.filter(function (a) { return a.skill === q.skill; });
      if (MODES.indexOf(q.mode) >= 0) list = list.filter(function (a) { return a.mode === q.mode; });
      if (PHASES.indexOf(q.phase) >= 0) list = list.filter(function (a) { return a.phase === q.phase; });
      if (q.community === '1') list = list.filter(function (a) { return a.isCommunity; });
      var s = String(q.q || '').toLowerCase().trim();
      if (s) list = list.filter(function (a) { return [a.title, a.summary, a.skill, a.bbm].some(function (x) { return String(x || '').toLowerCase().indexOf(s) >= 0; }); });
      return list.sort(function (a, b) { return (b.isCommunity - a.isCommunity) || String(b.createdAt).localeCompare(String(a.createdAt)); }).map(pub);
    }
    if (seg[0] === 'activities' && seg[1] && !seg[2] && method === 'GET') {
      var a1 = published().filter(function (x) { return x.id === seg[1]; })[0];
      if (!a1) throw err(404, 'Aktiviti tidak ditemui.');
      return pub(a1);
    }
    if (seg[0] === 'activities' && seg[2] === 'like' && method === 'POST') {
      var a2 = published().filter(function (x) { return x.id === seg[1]; })[0];
      if (!a2) throw err(404, 'Aktiviti tidak ditemui.');
      var voter = String(env.voter || '').slice(0, 80);
      if (!voter) throw err(400, 'Pengundi tidak dikenali.');
      var already = db.likes.some(function (l) { return l.id === a2.id && l.voter === voter; });
      if (!already) {
        limit('like', 'Terlalu banyak suka. Sila cuba sebentar lagi.');
        db.likes.push({ id: a2.id, voter: voter, at: now() });
        a2.likes = (+a2.likes || 0) + 1;
        env.save('likes'); env.save('activities');
      }
      return { likes: a2.likes, liked: true };
    }
    if (method === 'POST' && p === '/submissions') return submit(body);
    if (method === 'GET' && p === '/models') return clone(db.models);
    if (method === 'GET' && p === '/dskp/levels') {
      return db.sources.map(function (s) {
        var o = clone(s); o.sk = db.dskp.filter(function (d) { return d.level === s.level; }).length; return o;
      }).sort(function (a, b) { return a.level.localeCompare(b.level); });
    }
    if (method === 'GET' && p === '/dskp') {
      return db.dskp.filter(function (d) { return d.level === q.level && (SKILLS.indexOf(q.skill) < 0 || d.skill === q.skill); }).sort(cmpKod).map(clone);
    }

    // ---------- admin ----------
    if (p === '/admin/login' && method === 'POST') {
      limit('login', 'Terlalu banyak cubaan log masuk. Cuba lagi selepas 15 minit.');
      return env.auth.login(str(body.username, 100), typeof body.password === 'string' ? body.password : '');
    }
    if (p === '/admin/logout') { env.auth.logout(); return { ok: true }; }
    if (p === '/admin/me') { requireAdmin(); return { username: env.auth.me() }; }
    if (seg[0] === 'admin') requireAdmin();

    if (p === '/admin/password' && method === 'POST') {
      if (typeof body.next !== 'string' || body.next.length < 8) throw err(400, 'Kata laluan baharu mesti sekurang-kurangnya 8 aksara.');
      env.auth.changePassword(typeof body.current === 'string' ? body.current : '', body.next);
      return { ok: true };
    }
    if (p === '/admin/summary') {
      var cnt = { published: 0, pending: 0, revision: 0, rejected: 0 };
      db.activities.forEach(function (a) { if (a.isCommunity && cnt[a.status] !== undefined) cnt[a.status] += 1; });
      return { submissions: cnt, activities: published().length };
    }
    if (p === '/admin/submissions' && method === 'GET') {
      var st = STATUSES.indexOf(q.status) >= 0 ? q.status : 'pending';
      return db.activities.filter(function (a) { return a.isCommunity && a.status === st; })
        .sort(function (a, b) { return String(b.createdAt).localeCompare(String(a.createdAt)); }).map(clone);
    }
    if (seg[1] === 'submissions' && seg[3] === 'review' && method === 'POST') {
      var sub = db.activities.filter(function (x) { return x.id === seg[2] && x.isCommunity; })[0];
      if (!sub) throw err(404, 'Sumbangan tidak ditemui.');
      var map = { approve: 'published', revise: 'revision', reject: 'rejected', reopen: 'pending' };
      if (!map[body.action]) throw err(400, 'Tindakan tidak sah.');
      sub.status = map[body.action]; sub.adminNote = str(body.note, 1000); sub.updatedAt = now();
      if (body.action === 'approve') sub.createdAt = now();
      ['objective', 'pbd'].forEach(function (f) { if (str(body[f])) sub[f] = str(body[f]); });
      env.save('activities');
      return clone(sub);
    }
    if (p === '/admin/activities' && method === 'GET') return published().map(clone);
    if (p === '/admin/activities' && method === 'POST') {
      var na = { id: rid('act-'), steps: [], likes: 0, images: [], isCommunity: false, status: 'published', adminNote: '', createdAt: now(), author: 'Pangkalan Data Teras Pedagogi-BM 21', school: '', level: '' };
      applyActivity(na, body); db.activities.push(na); env.save('activities');
      return clone(na);
    }
    if (seg[1] === 'activities' && seg[2]) {
      var idx = -1;
      db.activities.forEach(function (x, i) { if (x.id === seg[2]) idx = i; });
      if (idx < 0) throw err(404, 'Aktiviti tidak ditemui.');
      if (method === 'DELETE') { db.activities.splice(idx, 1); env.save('activities'); return { ok: true }; }
      if (method === 'PATCH') {
        var ed = clone(db.activities[idx]); applyActivity(ed, body); db.activities[idx] = ed; env.save('activities');
        return clone(ed);
      }
    }
    if (p === '/admin/content' && method === 'GET') return clone(db.content);
    if (seg[1] === 'content' && seg[2] && method === 'PUT') {
      if (!Object.prototype.hasOwnProperty.call(db.content, seg[2])) throw err(404, 'Segmen tidak dikenali.');
      var v = clone(body);
      if (seg[2] === 'form') {
        v.maxImages = Math.min(Math.max(parseInt(v.maxImages, 10) || 0, 0), 10);
        v.maxImageMB = Math.min(Math.max(parseInt(v.maxImageMB, 10) || 5, 1), 20);
      }
      db.content[seg[2]] = v; env.save('content');
      return clone(v);
    }
    if (seg[1] === 'models' && seg[2] && method === 'PUT') {
      var m = db.models.filter(function (x) { return x.id === seg[2]; })[0];
      if (!m) throw err(404, 'Model tidak ditemui.');
      if (str(body.name)) m.name = str(body.name, 100);
      if (Array.isArray(body.rec)) m.rec = body.rec.filter(function (s) { return /^\d\.\d+$/.test(s); });
      if (Array.isArray(body.pak)) m.pak = body.pak.filter(function (x) { return x && x[0]; });
      if (Array.isArray(body.fasa)) m.fasa = body.fasa.filter(function (x) { return x && x[0]; });
      env.save('models');
      return clone(m);
    }
    if (p === '/admin/dskp' && method === 'POST') return importDskp(body);
    if (seg[1] === 'dskp' && seg[2] && method === 'DELETE') {
      db.dskp = db.dskp.filter(function (d) { return d.level !== seg[2]; });
      db.sources = db.sources.filter(function (s) { return s.level !== seg[2]; });
      env.save('dskp'); env.save('sources');
      return { ok: true };
    }
    throw err(404, 'Tidak ditemui.');
  };
}
if (typeof module !== 'undefined' && module.exports) module.exports = { MP_createHandler: MP_createHandler };
