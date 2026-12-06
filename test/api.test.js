const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { openDb, seed } = require('../src/db');
const { createApp } = require('../src/app');

let server, base, cookie = '';
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8ffff3f0005fe02fea7d6a59d0000000049454e44ae426082', 'hex');

test.before(async () => {
  const db = openDb(':memory:');
  seed(db, { dskpFile: path.join(__dirname, '..', 'data', 'dskp-bm-t4-t5.json'), adminUser: 'admin', adminPassword: 'rahsia123', log: () => {} });
  const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mypak-up-'));
  server = createApp({ db, uploadDir }).listen(0);
  await new Promise((r) => server.once('listening', r));
  base = `http://127.0.0.1:${server.address().port}`;
});
test.after(() => server.close());

const j = async (url, opts = {}) => {
  const o = { ...opts, headers: { ...(opts.headers || {}), cookie } };
  if (opts.json !== undefined) { o.method = o.method || 'POST'; o.headers['Content-Type'] = 'application/json'; o.body = JSON.stringify(opts.json); delete o.json; }
  const r = await fetch(base + url, o);
  return { status: r.status, body: await r.json().catch(() => null), headers: r.headers };
};

test('kandungan & aktiviti awam', async () => {
  const c = await j('/api/content');
  assert.equal(c.body.stats.totalActivities, 23);
  assert.equal(c.body.header.tabs.length, 3);
  const all = await j('/api/activities');
  assert.equal(all.body.length, 23);
  const tb = await j('/api/activities?skill=' + encodeURIComponent('Tatabahasa'));
  assert.ok(tb.body.length > 0 && tb.body.every((a) => a.skill === 'Tatabahasa'));
  const q = await j('/api/activities?q=peribahasa');
  assert.ok(q.body.some((a) => /Peribahasa/i.test(a.title)));
});

test('suka hanya sekali bagi setiap pengundi', async () => {
  const a = await j('/api/activities/act-1/like', { method: 'POST' });
  const b = await j('/api/activities/act-1/like', { method: 'POST' });
  assert.equal(a.body.likes, 43);
  assert.equal(b.body.likes, 43);
});

test('DSKP & model', async () => {
  const lv = await j('/api/dskp/levels');
  assert.deepEqual(lv.body.map((l) => l.level), ['Tingkatan 4', 'Tingkatan 5']);
  const d = await j('/api/dskp?level=' + encodeURIComponent('Tingkatan 4') + '&skill=Menulis');
  assert.equal(d.body[0].kod, '3.1');
  assert.ok(d.body.find((s) => s.kod === '3.4').sp.length === 5);
  const m = await j('/api/models');
  assert.equal(m.body.length, 7);
});

test('sumbangan dengan gambar → semakan admin → diterbitkan', async () => {
  const bad = new FormData(); bad.append('title', 'X');
  assert.equal((await fetch(base + '/api/submissions', { method: 'POST', body: bad })).status, 400);

  const fd = new FormData();
  Object.entries({ title: 'Roda Impian Peribahasa', skill: 'Seni Bahasa', mode: 'Bukan Digital (Kos Rendah)', phase: 'Pengukuhan / Penutup', level: 'Tingkatan 2', bbm: 'Roda kertas', steps: 'Putar roda.\nBina ayat.', control: 'Satu giliran setiap kumpulan', author: 'Cikgu Aiman' }).forEach(([k, v]) => fd.append(k, v));
  fd.append('images', new Blob([PNG], { type: 'image/png' }), 'bbm.png');
  const r = await fetch(base + '/api/submissions', { method: 'POST', body: fd });
  const sub = await r.json();
  assert.equal(r.status, 201);
  assert.equal(sub.status, 'pending');

  assert.equal((await j('/api/activities')).body.length, 23, 'belum dipaparkan sebelum lulus');
  assert.equal((await j('/api/admin/submissions')).status, 401);

  assert.equal((await j('/api/admin/login', { json: { username: 'admin', password: 'salah' } })).status, 401);
  const login = await j('/api/admin/login', { json: { username: 'admin', password: 'rahsia123' } });
  assert.equal(login.status, 200);
  cookie = login.headers.get('set-cookie').split(';')[0];

  const list = await j('/api/admin/submissions?status=pending');
  const item = list.body.find((x) => x.id === sub.id);
  assert.ok(item && item.images.length === 1 && item.steps.length === 2);
  const img = await fetch(base + item.images[0]);
  assert.equal(img.status, 200);

  const ok = await j(`/api/admin/submissions/${sub.id}/review`, { json: { action: 'approve', pbd: 'TP3–TP5', note: 'Bagus' } });
  assert.equal(ok.body.status, 'published');
  assert.equal(ok.body.pbd, 'TP3–TP5');
  assert.equal((await j('/api/activities')).body.length, 24);
});

test('admin sunting kandungan, aktiviti, model & DSKP', async () => {
  const h = (await j('/api/admin/content')).body.header;
  h.tabs[2].visible = false; h.name = 'MYPAK-21';
  assert.equal((await j('/api/admin/content/header', { method: 'PUT', json: h })).status, 200);
  const c = await j('/api/content');
  assert.equal(c.body.header.name, 'MYPAK-21');
  assert.equal(c.body.header.tabs[2].visible, false);

  const created = await j('/api/admin/activities', { json: { title: 'Aktiviti Ujian', skill: 'Membaca', mode: 'Digital Interaktif', phase: 'Set Induksi', steps: ['a', 'b'] } });
  assert.equal(created.status, 201);
  const upd = await j('/api/admin/activities/' + created.body.id, { method: 'PATCH', json: { title: 'Aktiviti Ujian 2' } });
  assert.equal(upd.body.title, 'Aktiviti Ujian 2');
  assert.equal((await j('/api/admin/activities/' + created.body.id, { method: 'PATCH', json: { skill: 'Sains' } })).status, 400);
  assert.equal((await j('/api/admin/activities/' + created.body.id, { method: 'DELETE' })).status, 200);

  const m = await j('/api/admin/models/kwlh', { method: 'PUT', json: { rec: ['2.2', 'bukan'], pak: [['Exit Ticket', 'Rumusan']] } });
  assert.deepEqual(m.body.rec, ['2.2']);

  const imp = await j('/api/admin/dskp', { json: { title: 'DSKP T1', rows: [{ level: 'Tingkatan 1', skill: 'Membaca', kod: '2.1', sk: 'Membaca secara mekanis', sp: [{ kod: '2.1.1', teks: 'Membaca dengan sebutan betul.' }] }] } });
  assert.deepEqual(imp.body, { levels: ['Tingkatan 1'], sk: 1, sp: 1 });
  assert.equal((await j('/api/dskp/levels')).body.length, 3);
  assert.equal((await j('/api/admin/dskp', { json: { rows: [] } })).status, 400);
});
