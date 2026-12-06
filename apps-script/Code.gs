// FAIL DIJANA — jangan edit terus. Sumber: apps-script/setup.js + public/js/handler.js + apps-script/adapter.js (npm run build:gas)
// CARA GUNA: pilih fungsi "setup" dalam senarai lungsur di atas, kemudian tekan Run.

// ---------- Persediaan (jalankan dari editor Apps Script) ----------

// Langkah 1: pilih fungsi "setup" dan tekan Run. Ia mencipta semua helaian, memasukkan data benih,
// mencipta folder gambar di Drive dan menjana kata laluan admin (lihat Execution log).
function setup() {
  var p = mpProps();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) p.setProperty('SPREADSHEET_ID', ss.getId());
  Object.keys(MP_TABLES).forEach(function (n) { mpSheet(MP_TABLES[n].sheet, MP_TABLES[n].cols); });

  if (mpReadRows('activities').length === 0) {
    var url = p.getProperty('SEED_URL') || MP_DEFAULT_SEED_URL;
    var seed = JSON.parse(UrlFetchApp.fetch(url).getContentText());
    var t = new Date().toISOString().replace('T', ' ').slice(0, 19);
    mpStore('activities', seed.activities.map(function (a) {
      var o = JSON.parse(JSON.stringify(a));
      o.level = o.level || ''; o.images = o.images || []; o.status = 'published'; o.adminNote = ''; o.createdAt = t; o.updatedAt = t;
      return o;
    }));
    mpStore('content', seed.content);
    mpStore('models', seed.models);
    mpStore('dskp', seed.dskp);
    mpStore('sources', seed.sources);
    mpStore('likes', []);
    console.log('Data benih dimasukkan: ' + seed.activities.length + ' aktiviti, ' + seed.models.length + ' model, ' + seed.dskp.length + ' SK DSKP.');
  } else {
    console.log('Helaian "Aktiviti" sudah ada data: data benih tidak dimasukkan semula.');
  }
  var def = ss && ss.getSheetByName('Sheet1');
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);

  mpImageFolder();
  if (!p.getProperty('ADMIN_USERNAME')) p.setProperty('ADMIN_USERNAME', 'admin');
  if (!p.getProperty('ADMIN_HASH')) {
    var pw = mpRandomPassword();
    mpSetPassword(pw);
    console.log('AKAUN ADMIN → nama pengguna: ' + p.getProperty('ADMIN_USERNAME') + ' | kata laluan: ' + pw + '  (simpan dan tukar selepas log masuk)');
  } else {
    console.log('Kata laluan admin sudah ditetapkan. Jalankan resetAdminPassword() jika terlupa.');
  }
  console.log('Selesai. Seterusnya: Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).');
}

// Jika terlupa kata laluan admin: jalankan fungsi ini dan lihat kata laluan baharu dalam Execution log.
function resetAdminPassword() {
  var pw = mpRandomPassword();
  mpSetPassword(pw);
  console.log('Kata laluan admin baharu: ' + pw);
}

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

// ======================================================================
// MyPAK-21 — Backend Google Sheets (Google Apps Script)
// Bahagian di atas (MP_createHandler) disalin daripada public/js/handler.js.
// Bahagian ini menyimpan data dalam Google Sheets dan gambar dalam Google Drive.
// ======================================================================

var MP_DEFAULT_SEED_URL = 'https://mypak21.vercel.app/seed.json';
var MP_IMAGE_FOLDER = 'MyPAK-21 Gambar BBM';
var MP_TOKEN_TTL = 6 * 60 * 60; // saat (maksimum CacheService)
var MP_LIMITS = { login: [20, 900], submit: [20, 600], like: [300, 600] }; // [maks, tempoh saat]

function mpLines(v) { return String(v || '').split(/\n+/).map(function (s) { return s.trim(); }).filter(Boolean); }
function mpJson(v, d) { try { return v === '' || v == null ? d : JSON.parse(v); } catch (e) { return d; } }

// Definisi helaian: nama, lajur, tukar objek -> baris dan baris -> objek
var MP_TABLES = {
  activities: {
    sheet: 'Aktiviti',
    cols: ['id', 'title', 'skill', 'mode', 'phase', 'duration', 'summary', 'objective', 'bbm', 'layout', 'steps', 'control', 'pbd', 'author', 'school', 'level', 'isCommunity', 'likes', 'images', 'status', 'adminNote', 'createdAt', 'updatedAt'],
    enc: function (a) {
      var o = {}; MP_TABLES.activities.cols.forEach(function (c) { o[c] = a[c] == null ? '' : a[c]; });
      o.steps = (a.steps || []).join('\n'); o.images = (a.images || []).join('\n');
      o.isCommunity = !!a.isCommunity; o.likes = +a.likes || 0; return o;
    },
    dec: function (o) {
      o.steps = mpLines(o.steps); o.images = mpLines(o.images);
      o.isCommunity = o.isCommunity === true || String(o.isCommunity).toUpperCase() === 'TRUE';
      o.likes = +o.likes || 0; o.status = o.status || 'published'; return o;
    }
  },
  content: {
    sheet: 'Kandungan', cols: ['key', 'value'],
    enc: null, dec: null // dikendalikan khas (objek, bukan senarai)
  },
  models: {
    sheet: 'Model', cols: ['id', 'name', 'data'],
    enc: function (m) { var r = JSON.parse(JSON.stringify(m)); delete r.id; delete r.name; return { id: m.id, name: m.name, data: JSON.stringify(r) }; },
    dec: function (o) { var m = mpJson(o.data, {}); m.id = o.id; m.name = o.name; return m; }
  },
  dskp: {
    sheet: 'DSKP', cols: ['level', 'skill', 'kod', 'sk', 'sp'],
    enc: function (d) { return { level: d.level, skill: d.skill, kod: d.kod, sk: d.sk, sp: JSON.stringify(d.sp || []) }; },
    dec: function (o) { o.sp = mpJson(o.sp, []); return o; }
  },
  sources: {
    sheet: 'SumberDSKP', cols: ['level', 'title', 'uploadedAt'],
    enc: function (s) { return s; }, dec: function (o) { return o; }
  },
  likes: {
    sheet: 'Suka', cols: ['id', 'voter', 'at'],
    enc: function (l) { return l; }, dec: function (o) { return o; }
  }
};

function mpProps() { return PropertiesService.getScriptProperties(); }

function mpSpreadsheet() {
  var id = mpProps().getProperty('SPREADSHEET_ID');
  return id ? SpreadsheetApp.openById(id) : SpreadsheetApp.getActiveSpreadsheet();
}

function mpSheet(name, cols) {
  var ss = mpSpreadsheet();
  var sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}

function mpReadRows(name) {
  var t = MP_TABLES[name];
  var sh = mpSheet(t.sheet, t.cols);
  var vals = sh.getDataRange().getValues();
  if (vals.length < 2) return [];
  var head = vals[0].map(String);
  return vals.slice(1).filter(function (r) { return r.some(function (v) { return v !== '' && v !== null; }); }).map(function (r) {
    var o = {};
    head.forEach(function (h, i) {
      var v = r[i];
      if (v instanceof Date) v = Utilities.formatDate(v, Session.getScriptTimeZone(), 'yyyy-MM-dd HH:mm:ss');
      o[h] = typeof v === 'boolean' || typeof v === 'number' ? v : String(v == null ? '' : v);
    });
    return o;
  });
}

function mpCell(v) {
  if (typeof v === 'boolean' || typeof v === 'number') return v;
  var s = String(v == null ? '' : v);
  if (s.length > 49000) { var e = new Error('Kandungan terlalu panjang untuk satu sel Google Sheets.'); e.status = 413; throw e; }
  return s === '' ? '' : "'" + s; // awalan ' : sentiasa teks (elak formula, tarikh atau nombor automatik)
}

function mpWriteRows(name, objs) {
  var t = MP_TABLES[name];
  var sh = mpSheet(t.sheet, t.cols);
  var rows = objs.map(function (o) { return t.cols.map(function (c) { return mpCell(o[c]); }); });
  var last = sh.getLastRow();
  if (last > 1) sh.getRange(2, 1, last - 1, Math.max(sh.getLastColumn(), t.cols.length)).clearContent();
  sh.getRange(1, 1, 1, t.cols.length).setValues([t.cols]);
  if (rows.length) sh.getRange(2, 1, rows.length, t.cols.length).setValues(rows);
}

function mpLoad(name) {
  if (name === 'content') {
    var c = {};
    mpReadRows('content').forEach(function (r) { if (r.key) c[r.key] = mpJson(r.value, {}); });
    return c;
  }
  return mpReadRows(name).map(MP_TABLES[name].dec);
}

function mpStore(name, value) {
  if (name === 'content') {
    mpWriteRows('content', Object.keys(value).map(function (k) { return { key: k, value: JSON.stringify(value[k]) }; }));
    return;
  }
  mpWriteRows(name, value.map(MP_TABLES[name].enc));
}

// Pangkalan data malas: helaian hanya dibaca apabila diperlukan, dan hanya yang berubah ditulis semula.
function mpLazyDb() {
  var cache = {};
  var db = {};
  Object.keys(MP_TABLES).forEach(function (name) {
    Object.defineProperty(db, name, {
      enumerable: true,
      get: function () { if (!(name in cache)) cache[name] = mpLoad(name); return cache[name]; },
      set: function (v) { cache[name] = v; }
    });
  });
  return { db: db, save: function (name) { mpStore(name, db[name]); } };
}

// ---------- Keselamatan admin ----------
function mpHash(password, salt) {
  return Utilities.base64Encode(Utilities.computeHmacSha256Signature(String(password), String(salt)));
}

function mpSetPassword(password) {
  var salt = Utilities.getUuid();
  mpProps().setProperties({ ADMIN_SALT: salt, ADMIN_HASH: mpHash(password, salt) });
}

function mpCheckPassword(password) {
  var p = mpProps();
  var salt = p.getProperty('ADMIN_SALT'), hash = p.getProperty('ADMIN_HASH');
  if (!salt || !hash) return false;
  var h = mpHash(password, salt);
  if (h.length !== hash.length) return false;
  var diff = 0;
  for (var i = 0; i < h.length; i++) diff |= h.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

function mpRandomPassword() {
  var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789';
  var bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, Utilities.getUuid() + Date.now());
  var s = '';
  for (var i = 0; i < 12; i++) s += chars.charAt((bytes[i] + 256) % chars.length);
  return s;
}

function mpLimit(kind) {
  var cfg = MP_LIMITS[kind];
  if (!cfg) return true;
  var cache = CacheService.getScriptCache();
  var key = 'lim_' + kind + '_' + Math.floor(Date.now() / 1000 / cfg[1]);
  var n = +(cache.get(key) || 0) + 1;
  cache.put(key, String(n), cfg[1]);
  return n <= cfg[0];
}

function mpAuth(token) {
  var cache = CacheService.getScriptCache();
  var err = function (s, m) { var e = new Error(m); e.status = s; return e; };
  return {
    login: function (u, p) {
      var user = mpProps().getProperty('ADMIN_USERNAME') || 'admin';
      if (u !== user || !mpCheckPassword(p)) throw err(401, 'Nama pengguna atau kata laluan salah.');
      var t = Utilities.getUuid() + Utilities.getUuid();
      cache.put('tok_' + t, user, MP_TOKEN_TTL);
      return { username: user, token: t };
    },
    logout: function () { if (token) cache.remove('tok_' + token); },
    me: function () { return token ? cache.get('tok_' + token) : null; },
    changePassword: function (cur, next) {
      if (!mpCheckPassword(cur)) throw err(400, 'Kata laluan semasa salah.');
      mpSetPassword(next);
    }
  };
}

// ---------- Gambar (Google Drive) ----------
function mpImageFolder() {
  var p = mpProps();
  var id = p.getProperty('IMAGE_FOLDER_ID');
  if (id) { try { return DriveApp.getFolderById(id); } catch (e) { /* folder dipadam: cipta semula */ } }
  var f = DriveApp.createFolder(MP_IMAGE_FOLDER);
  p.setProperty('IMAGE_FOLDER_ID', f.getId());
  return f;
}

function mpStoreImage(img) {
  var b64 = img.data.slice(img.data.indexOf(',') + 1);
  var ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[img.type] || 'jpg';
  var name = Utilities.formatDate(new Date(), 'GMT', 'yyyyMMdd-HHmmss') + '-' + String(img.name).replace(/[^\w.-]+/g, '_').replace(/\.\w+$/, '') + '.' + ext;
  var file = mpImageFolder().createFile(Utilities.newBlob(Utilities.base64Decode(b64), img.type, name));
  try { file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); } catch (e) { console.warn('Tidak dapat kongsi gambar: ' + e); }
  return 'https://lh3.googleusercontent.com/d/' + file.getId();
}

// ---------- Titik masuk Web App ----------
function mpRespond(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function mpDispatch(req) {
  var method = String(req.method || 'GET').toUpperCase();
  var lock = null;
  if (method !== 'GET') { lock = LockService.getScriptLock(); lock.waitLock(30000); }
  try {
    var store = mpLazyDb();
    var handle = MP_createHandler({
      db: store.db,
      save: store.save,
      auth: mpAuth(String(req.token || '')),
      storeImage: mpStoreImage,
      voter: String(req.voter || ''),
      limit: mpLimit
    });
    var data = handle(method, String(req.path || ''), req.query || {}, req.body || {});
    if (lock) SpreadsheetApp.flush();
    return { ok: true, data: data };
  } finally {
    if (lock) lock.releaseLock();
  }
}

function doPost(e) {
  try {
    var req = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    return mpRespond(mpDispatch(req));
  } catch (err) {
    if (!err.status) console.error(err && err.stack || err);
    return mpRespond({ ok: false, status: err.status || 500, error: err.status ? err.message : 'Ralat pelayan: ' + err.message });
  }
}

function doGet() {
  var ready = !!mpProps().getProperty('ADMIN_HASH');
  return mpRespond({ ok: true, data: { name: 'MyPAK-21 API (Google Sheets)', ready: ready } });
}
