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
