// Build frontend statik (cth. Vercel):
// - public/seed.json   : data benih (digunakan oleh setup() dalam Google Apps Script)
// - public/config.js   : URL backend Google Sheets daripada pemboleh ubah GAS_URL (jika ada)
// - public/demo-data.js: data Mod Demo (hanya apabila GAS_URL tiada)
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');
const activities = require('../data/seed/activities');
const models = require('../data/seed/models');
const content = require('../data/seed/content');
const raw = JSON.parse(fs.readFileSync(path.join(root, 'data', 'dskp-bm-t4-t5.json'), 'utf8'));

const dskp = raw.map((r) => ({ level: r.level || `Tingkatan ${r.ting}`, skill: r.skill, kod: r.kod, sk: r.sk, sp: r.sp }));
const levels = [...new Set(dskp.map((d) => d.level))];
const data = {
  version: Date.now(),
  activities,
  models,
  content,
  dskp,
  sources: levels.map((level) => ({ level, title: 'DSKP KSSM Bahasa Melayu Tingkatan 4 & 5', uploadedAt: new Date().toISOString().slice(0, 10) }))
};
const pub = (f) => path.join(root, 'public', f);
fs.writeFileSync(pub('seed.json'), JSON.stringify(data));

const gasUrl = (process.env.GAS_URL || '').trim();
if (gasUrl) {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(gasUrl)) {
    console.warn('[build] AMARAN: GAS_URL sepatutnya berbentuk https://script.google.com/macros/s/<ID>/exec');
  }
  fs.writeFileSync(pub('config.js'), '/* Dijana oleh scripts/build-demo.js */\nwindow.MP_CONFIG = ' + JSON.stringify({ gasUrl }) + ';\n');
  fs.writeFileSync(pub('demo-data.js'), '/* Backend Google Sheets aktif: Mod Demo dimatikan */\n');
  console.log('[build] Backend Google Sheets aktif: ' + gasUrl);
} else {
  fs.writeFileSync(pub('demo-data.js'), '/* Dijana oleh scripts/build-demo.js */\nwindow.MP_DEMO_DATA = ' + JSON.stringify(data) + ';\n');
  console.log('[build] Mod Demo (GAS_URL tidak ditetapkan)');
}
console.log(`[build] ${activities.length} aktiviti, ${models.length} model, ${dskp.length} SK DSKP`);
