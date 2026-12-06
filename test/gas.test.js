// Uji backend Google Apps Script (apps-script/Code.gs) dengan perkhidmatan Google tiruan.
const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { buildGas } = require('../scripts/build-gas');

const root = path.join(__dirname, '..');
execFileSync(process.execPath, [path.join(root, 'scripts', 'build-demo.js')]);
const SEED = fs.readFileSync(path.join(root, 'public', 'seed.json'), 'utf8');

function makeSheet(name) {
  let grid = [];
  const sh = {
    name,
    grid: () => grid,
    getRange(r, c, nr = 1, nc = 1) {
      return {
        setValues(vals) {
          vals.forEach((row, i) => row.forEach((v, j) => {
            while (grid.length < r + i) grid.push([]);
            // Sheets: awalan ' memaksa teks dan tidak termasuk dalam nilai; tanpa awalan, "=..." menjadi formula
            grid[r - 1 + i][c - 1 + j] = typeof v === 'string' && v.startsWith("'") ? v.slice(1) : (typeof v === 'string' && v.startsWith('=') ? '#FORMULA' : v);
          }));
          return this;
        },
        clearContent() { for (let i = r - 1; i < r - 1 + nr && i < grid.length; i++) for (let j = c - 1; j < c - 1 + nc; j++) if (grid[i]) grid[i][j] = ''; return this; },
        setFontWeight() { return this; }
      };
    },
    getDataRange() {
      const w = Math.max(0, ...grid.map((r) => r.length));
      return { getValues: () => grid.map((r) => Array.from({ length: w }, (_, j) => (r[j] === undefined ? '' : r[j]))) };
    },
    getLastRow() { let n = 0; grid.forEach((r, i) => { if (r.some((v) => v !== '' && v !== undefined)) n = i + 1; }); return n; },
    getLastColumn() { return Math.max(0, ...grid.map((r) => r.length)); },
    setFrozenRows() {}
  };
  return sh;
}

function makeEnv() {
  const sheets = [makeSheet('Sheet1')];
  const ss = {
    getId: () => 'ss1',
    getSheetByName: (n) => sheets.find((s) => s.name === n) || null,
    insertSheet: (n) => { const s = makeSheet(n); sheets.push(s); return s; },
    getSheets: () => sheets,
    deleteSheet: (s) => sheets.splice(sheets.indexOf(s), 1)
  };
  const props = {}; const cache = {}; const files = []; const logs = [];
  const bytes = (buf) => [...buf].map((b) => (b > 127 ? b - 256 : b));
  const ctx = {
    console: { log: (m) => logs.push(String(m)), warn() {}, error() {} },
    SpreadsheetApp: { getActiveSpreadsheet: () => ss, openById: () => ss, flush() {} },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => (k in props ? props[k] : null), setProperty: (k, v) => { props[k] = String(v); }, setProperties: (o) => Object.assign(props, o) }) },
    CacheService: { getScriptCache: () => ({ get: (k) => (k in cache ? cache[k] : null), put: (k, v) => { cache[k] = v; }, remove: (k) => { delete cache[k]; } }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: {
      getUuid: () => crypto.randomUUID(),
      base64Encode: (b) => Buffer.from(b.map((x) => x & 255)).toString('base64'),
      base64Decode: (s) => bytes(Buffer.from(s, 'base64')),
      computeHmacSha256Signature: (v, k) => bytes(crypto.createHmac('sha256', k).update(v).digest()),
      computeDigest: (_, v) => bytes(crypto.createHash('sha256').update(v).digest()),
      DigestAlgorithm: { SHA_256: 'sha256' },
      formatDate: () => '20260101-000000',
      newBlob: (data, type, name) => ({ data, type, name })
    },
    DriveApp: {
      Access: { ANYONE_WITH_LINK: 'a' }, Permission: { VIEW: 'v' },
      createFolder: () => ({ getId: () => 'folder1', createFile: (blob) => { files.push(blob); return { getId: () => 'file' + files.length, setSharing() {} }; } }),
      getFolderById() { return this.createFolder(); }
    },
    UrlFetchApp: { fetch: () => ({ getContentText: () => SEED }) },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (s) => ({ setMimeType: () => ({ body: s }) }) },
    Session: { getScriptTimeZone: () => 'Asia/Kuala_Lumpur' }
  };
  vm.createContext(ctx);
  vm.runInContext(fs.readFileSync(path.join(root, 'apps-script', 'Code.gs'), 'utf8'), ctx);
  const call = (method, p, extra = {}) => JSON.parse(ctx.doPost({ postData: { contents: JSON.stringify({ method, path: p, query: extra.query || {}, body: extra.body || {}, token: extra.token || '', voter: extra.voter || 'v1' }) } }).body);
  return { ctx, ss, props, files, logs, call };
}

test('Code.gs selari dengan handler.js + adapter.js', () => {
  assert.strictEqual(fs.readFileSync(path.join(root, 'apps-script', 'Code.gs'), 'utf8'), buildGas(), 'Jalankan: npm run build:gas');
});

test('Google Sheets: setup, portal awam, sumbangan, semakan admin', () => {
  const g = makeEnv();
  g.ctx.setup();
  const pwLine = g.logs.find((l) => l.includes('kata laluan:'));
  assert.ok(pwLine, 'kata laluan admin dilog');
  const pw = pwLine.match(/kata laluan: (\S+)/)[1];
  assert.ok(g.ss.getSheetByName('Aktiviti') && g.ss.getSheetByName('DSKP') && !g.ss.getSheetByName('Sheet1'));
  assert.strictEqual(JSON.parse(g.ctx.doGet().body).data.ready, true);

  const content = g.call('GET', '/api/content');
  assert.ok(content.ok); assert.strictEqual(content.data.stats.totalActivities, 23);
  const acts = g.call('GET', '/api/activities', { query: { skill: 'Membaca' } }).data;
  assert.ok(acts.length > 0 && acts.every((a) => a.skill === 'Membaca' && Array.isArray(a.steps) && a.steps.length));
  assert.strictEqual(g.call('GET', '/api/models').data.length, 7);
  const levels = g.call('GET', '/api/dskp/levels').data;
  assert.deepStrictEqual(levels.map((l) => l.level), ['Tingkatan 4', 'Tingkatan 5']);
  const dskp = g.call('GET', '/api/dskp', { query: { level: 'Tingkatan 4' } }).data;
  assert.strictEqual(dskp.length, 25); assert.ok(dskp[0].sp.length > 0 && dskp[0].kod === '1.1');

  // suka: sekali bagi setiap pengundi
  const id = acts[0].id;
  const l1 = g.call('POST', `/api/activities/${id}/like`).data.likes;
  assert.strictEqual(g.call('POST', `/api/activities/${id}/like`).data.likes, l1);
  assert.strictEqual(g.call('POST', `/api/activities/${id}/like`, { voter: 'v2' }).data.likes, l1 + 1);

  // sumbangan dengan gambar dan cubaan suntikan formula
  const png = 'data:image/png;base64,' + Buffer.from('fakepng').toString('base64');
  const bad = g.call('POST', '/api/submissions', { body: { title: 'x' } });
  assert.strictEqual(bad.ok, false); assert.strictEqual(bad.status, 400);
  const sub = g.call('POST', '/api/submissions', { body: { title: '=IMPORTXML("http://x")', skill: 'Menulis', bbm: 'Kad', steps: 'Langkah 1\n- Langkah 2', control: 'Loceng', level: 'Tahun 3', images: [{ name: 'bbm.png', data: png }] } });
  assert.ok(sub.ok, JSON.stringify(sub)); assert.strictEqual(sub.data.status, 'pending');
  assert.strictEqual(g.files.length, 1);
  assert.strictEqual(g.call('GET', '/api/content').data.stats.totalActivities, 23, 'belum dipaparkan');

  // admin
  assert.strictEqual(g.call('GET', '/api/admin/summary').status, 401);
  assert.strictEqual(g.call('POST', '/api/admin/login', { body: { username: 'admin', password: 'salah' } }).status, 401);
  const login = g.call('POST', '/api/admin/login', { body: { username: 'admin', password: pw } });
  assert.ok(login.ok); const token = login.data.token;
  assert.strictEqual(g.call('GET', '/api/admin/me', { token }).data.username, 'admin');
  const pend = g.call('GET', '/api/admin/submissions', { token, query: { status: 'pending' } }).data;
  assert.strictEqual(pend.length, 1);
  assert.strictEqual(pend[0].title, '=IMPORTXML("http://x")', 'tajuk kekal teks, bukan formula');
  assert.deepStrictEqual(pend[0].steps, ['Langkah 1', '- Langkah 2']);
  assert.match(pend[0].images[0], /^https:\/\/lh3\.googleusercontent\.com\/d\/file1$/);
  assert.ok(g.call('POST', `/api/admin/submissions/${pend[0].id}/review`, { token, body: { action: 'approve', note: 'Bagus' } }).ok);
  assert.strictEqual(g.call('GET', '/api/content').data.stats.totalActivities, 24);
  assert.ok(g.call('GET', '/api/activities', { query: { community: '1' } }).data.some((a) => a.id === pend[0].id));

  // edit kandungan, model dan DSKP
  const hero = g.call('GET', '/api/admin/content', { token }).data.hero;
  assert.ok(g.call('PUT', '/api/admin/content/hero', { token, body: { ...hero, title: 'Tajuk Baharu' } }).ok);
  assert.strictEqual(g.call('GET', '/api/content').data.hero.title, 'Tajuk Baharu');
  const m = g.call('GET', '/api/models').data[0];
  assert.strictEqual(g.call('PUT', `/api/admin/models/${m.id}`, { token, body: { name: 'Model Ujian', rec: ['1.1'] } }).data.name, 'Model Ujian');
  assert.strictEqual(g.call('GET', '/api/models').data[0].name, 'Model Ujian');
  assert.ok(g.call('DELETE', '/api/admin/dskp/Tingkatan 5', { token }).ok);
  assert.strictEqual(g.call('GET', '/api/dskp/levels').data.length, 1);

  // tukar kata laluan dan log keluar
  assert.strictEqual(g.call('POST', '/api/admin/password', { token, body: { current: 'salah', next: 'baharu12345' } }).status, 400);
  assert.ok(g.call('POST', '/api/admin/password', { token, body: { current: pw, next: 'baharu12345' } }).ok);
  assert.ok(g.call('POST', '/api/admin/logout', { token }).ok);
  assert.strictEqual(g.call('GET', '/api/admin/me', { token }).status, 401);
  assert.ok(g.call('POST', '/api/admin/login', { body: { username: 'admin', password: 'baharu12345' } }).ok);

  // setup kali kedua tidak menulis semula data
  g.ctx.setup();
  assert.strictEqual(g.call('GET', '/api/content').data.hero.title, 'Tajuk Baharu');
});
