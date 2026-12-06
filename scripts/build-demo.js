// Jana public/demo-data.js daripada data benih supaya frontend boleh dihoskan secara statik (cth. Vercel) dalam Mod Demo.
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
const out = path.join(root, 'public', 'demo-data.js');
fs.writeFileSync(out, '/* Dijana oleh scripts/build-demo.js */\nwindow.MP_DEMO_DATA = ' + JSON.stringify(data) + ';\n');
console.log(`[build-demo] ${path.relative(root, out)}: ${activities.length} aktiviti, ${models.length} model, ${dskp.length} SK DSKP`);
