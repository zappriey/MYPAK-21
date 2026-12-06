// Mod Demo (contohnya di Vercel tanpa pelayan): meniru API /api/* sepenuhnya dalam pelayar.
// Data benih dimuatkan daripada /demo-data.js dan semua perubahan disimpan dalam localStorage pelayar ini sahaja.
(() => {
  const SEED = window.MP_DEMO_DATA;
  if (!SEED) return;
  const KEY = 'mp_demo_v1';
  const DEMO_USER = 'admin';
  const DEMO_PASS = 'demo1234';
  const SKILLS = ['Mendengar & Bertutur', 'Membaca', 'Menulis', 'Seni Bahasa', 'Tatabahasa'];
  const MODES = ['Bukan Digital (Kos Rendah)', 'Digital Interaktif', 'Main Peranan / Kinestetik'];
  const PHASES = ['Set Induksi', 'Langkah Perkembangan', 'Pengukuhan / Penutup'];
  const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
  const clone = (o) => JSON.parse(JSON.stringify(o));

  function fresh() {
    const t = now();
    return {
      v: SEED.version,
      activities: SEED.activities.map((a) => ({ level: '', images: [], ...a, status: 'published', adminNote: '', createdAt: t, updatedAt: t })),
      content: clone(SEED.content), models: clone(SEED.models), dskp: clone(SEED.dskp),
      sources: clone(SEED.sources), liked: {}, session: false
    };
  }
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
  if (!db || db.v !== SEED.version) db = fresh();
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { throw err(507, 'Storan pelayar penuh. Buang beberapa gambar atau set semula data demo.'); }
  };
  const err = (status, message) => Object.assign(new Error(message), { status });
  const pub = (a) => { const o = clone(a); delete o.status; delete o.adminNote; delete o.updatedAt; return o; };
  const str = (v, max = 2000) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
  const sortKod = (a, b) => a.kod.localeCompare(b.kod, undefined, { numeric: true });
  const readFile = (f) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(f); });

  function requireAdmin() { if (!db.session) throw err(401, 'Sila log masuk sebagai admin.'); }

  async function handle(method, url, body) {
    const u = new URL(url, location.origin);
    const p = u.pathname.replace(/^\/api/, '');
    const q = Object.fromEntries(u.searchParams);
    const seg = p.split('/').filter(Boolean).map(decodeURIComponent);
    const published = () => db.activities.filter((a) => a.status === 'published');

    // ---------- awam ----------
    if (method === 'GET' && p === '/content') {
      return { ...clone(db.content), stats: { totalActivities: published().length, communityCount: published().filter((a) => a.isCommunity).length } };
    }
    if (method === 'GET' && p === '/activities') {
      let list = published();
      if (SKILLS.includes(q.skill)) list = list.filter((a) => a.skill === q.skill);
      if (MODES.includes(q.mode)) list = list.filter((a) => a.mode === q.mode);
      if (PHASES.includes(q.phase)) list = list.filter((a) => a.phase === q.phase);
      if (q.community === '1') list = list.filter((a) => a.isCommunity);
      const s = (q.q || '').toLowerCase().trim();
      if (s) list = list.filter((a) => [a.title, a.summary, a.skill, a.bbm].some((x) => (x || '').toLowerCase().includes(s)));
      return list.sort((a, b) => (b.isCommunity - a.isCommunity) || b.createdAt.localeCompare(a.createdAt)).map(pub);
    }
    if (seg[0] === 'activities' && seg[1] && method === 'GET') {
      const a = published().find((x) => x.id === seg[1]); if (!a) throw err(404, 'Aktiviti tidak ditemui.'); return pub(a);
    }
    if (seg[0] === 'activities' && seg[2] === 'like' && method === 'POST') {
      const a = published().find((x) => x.id === seg[1]); if (!a) throw err(404, 'Aktiviti tidak ditemui.');
      if (!db.liked[a.id]) { db.liked[a.id] = true; a.likes += 1; save(); }
      return { likes: a.likes, liked: true };
    }
    if (method === 'POST' && p === '/submissions') {
      const g = (k) => str(body.get(k) || '', 3000);
      const missing = [];
      if (!g('title')) missing.push('Tajuk Aktiviti');
      if (!g('bbm')) missing.push('BBM');
      if (!g('steps')) missing.push('Langkah Pelaksanaan');
      if (!g('control')) missing.push('Tip Kawalan Kelas');
      if (missing.length) throw err(400, 'Sila lengkapkan: ' + missing.join(', ') + '.');
      const cfg = db.content.form;
      const files = body.getAll('images').filter((f) => f && f.size);
      if (files.length > cfg.maxImages) throw err(400, `Maksimum ${cfg.maxImages} gambar sahaja.`);
      const images = [];
      for (const f of files) {
        if (f.size > cfg.maxImageMB * 1024 * 1024) throw err(400, `Saiz gambar melebihi ${cfg.maxImageMB} MB.`);
        images.push(await readFile(f));
      }
      const steps = g('steps').split(/\n+/).map((s) => s.trim()).filter(Boolean).slice(0, 12);
      const t = now();
      db.activities.push({ id: 'sub-' + Math.random().toString(36).slice(2, 10), title: g('title'), skill: g('skill'), mode: g('mode'), phase: g('phase') || 'Langkah Perkembangan',
        duration: g('duration') || '15 - 20 Minit', summary: steps.join(' ').slice(0, 220), objective: '', bbm: g('bbm'), layout: '', steps, control: g('control'), pbd: '',
        author: g('author') || 'Guru (tanpa nama)', school: g('school'), level: g('level'), isCommunity: true, likes: 0, images, status: 'pending', adminNote: '', createdAt: t, updatedAt: t });
      save();
      return { status: 'pending', message: cfg.successMessage };
    }
    if (method === 'GET' && p === '/models') return clone(db.models);
    if (method === 'GET' && p === '/dskp/levels') return db.sources.map((s) => ({ ...s, sk: db.dskp.filter((d) => d.level === s.level).length })).sort((a, b) => a.level.localeCompare(b.level));
    if (method === 'GET' && p === '/dskp') {
      return db.dskp.filter((d) => d.level === q.level && (!SKILLS.includes(q.skill) || d.skill === q.skill)).sort(sortKod).map(clone);
    }

    // ---------- admin ----------
    if (p === '/admin/login' && method === 'POST') {
      if (body.username !== DEMO_USER || body.password !== DEMO_PASS) throw err(401, `Nama pengguna atau kata laluan salah. (Demo: ${DEMO_USER} / ${DEMO_PASS})`);
      db.session = true; save(); return { username: DEMO_USER };
    }
    if (p === '/admin/logout') { db.session = false; save(); return { ok: true }; }
    if (p === '/admin/me') { requireAdmin(); return { username: DEMO_USER + ' (demo)' }; }
    if (seg[0] === 'admin') requireAdmin();

    if (p === '/admin/password') throw err(400, 'Tukar kata laluan tidak tersedia dalam mod demo.');
    if (p === '/admin/summary') {
      const c = { published: 0, pending: 0, revision: 0, rejected: 0 };
      db.activities.filter((a) => a.isCommunity).forEach((a) => { c[a.status] += 1; });
      return { submissions: c, activities: published().length };
    }
    if (p === '/admin/submissions' && method === 'GET') {
      const st = ['published', 'pending', 'revision', 'rejected'].includes(q.status) ? q.status : 'pending';
      return db.activities.filter((a) => a.isCommunity && a.status === st).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).map(clone);
    }
    if (seg[1] === 'submissions' && seg[3] === 'review') {
      const a = db.activities.find((x) => x.id === seg[2] && x.isCommunity); if (!a) throw err(404, 'Sumbangan tidak ditemui.');
      const map = { approve: 'published', revise: 'revision', reject: 'rejected', reopen: 'pending' };
      if (!map[body.action]) throw err(400, 'Tindakan tidak sah.');
      a.status = map[body.action]; a.adminNote = str(body.note, 1000); a.updatedAt = now();
      if (body.action === 'approve') a.createdAt = now();
      ['objective', 'pbd'].forEach((f) => { if (str(body[f])) a[f] = str(body[f]); });
      save(); return clone(a);
    }
    if (p === '/admin/activities' && method === 'GET') return published().map(clone);
    const ACT = ['title', 'skill', 'mode', 'phase', 'duration', 'summary', 'objective', 'bbm', 'layout', 'control', 'pbd', 'author', 'school', 'level'];
    const apply = (a, b) => {
      for (const f of ACT) if (b[f] !== undefined) a[f] = str(b[f], 3000);
      if (Array.isArray(b.steps)) a.steps = b.steps.map((s) => str(s, 500)).filter(Boolean);
      if (!a.title) throw err(400, 'Tajuk diperlukan.');
      if (!SKILLS.includes(a.skill)) throw err(400, 'Kemahiran tidak sah.');
      a.updatedAt = now();
    };
    if (p === '/admin/activities' && method === 'POST') {
      const a = { id: 'act-' + Math.random().toString(36).slice(2, 10), steps: [], likes: 0, images: [], isCommunity: false, status: 'published', adminNote: '', createdAt: now(), author: 'Pangkalan Data Teras Pedagogi-BM 21', school: '', level: '' };
      apply(a, body); db.activities.push(a); save(); return clone(a);
    }
    if (seg[1] === 'activities' && seg[2]) {
      const i = db.activities.findIndex((x) => x.id === seg[2]); if (i < 0) throw err(404, 'Aktiviti tidak ditemui.');
      if (method === 'DELETE') { db.activities.splice(i, 1); save(); return { ok: true }; }
      if (method === 'PATCH') { const a = clone(db.activities[i]); apply(a, body); db.activities[i] = a; save(); return clone(a); }
    }
    if (p === '/admin/content' && method === 'GET') return clone(db.content);
    if (seg[1] === 'content' && seg[2] && method === 'PUT') {
      if (!(seg[2] in db.content)) throw err(404, 'Segmen tidak dikenali.');
      const v = clone(body);
      if (seg[2] === 'form') { v.maxImages = Math.min(Math.max(parseInt(v.maxImages, 10) || 3, 0), 10); v.maxImageMB = Math.min(Math.max(parseInt(v.maxImageMB, 10) || 5, 1), 20); }
      db.content[seg[2]] = v; save(); return clone(v);
    }
    if (seg[1] === 'models' && seg[2] && method === 'PUT') {
      const m = db.models.find((x) => x.id === seg[2]); if (!m) throw err(404, 'Model tidak ditemui.');
      if (str(body.name)) m.name = str(body.name, 100);
      if (Array.isArray(body.rec)) m.rec = body.rec.filter((s) => /^\d\.\d+$/.test(s));
      if (Array.isArray(body.pak)) m.pak = body.pak.filter((x) => x[0]);
      if (Array.isArray(body.fasa)) m.fasa = body.fasa.filter((x) => x[0]);
      save(); return clone(m);
    }
    if (p === '/admin/dskp' && method === 'POST') {
      const rows = body.rows;
      if (!Array.isArray(rows) || !rows.length) throw err(400, 'Data DSKP kosong atau tidak sah.');
      const levels = new Set(); let sp = 0;
      const norm = rows.map((r) => {
        const level = r.level || (r.ting ? 'Tingkatan ' + r.ting : '');
        if (!level || !r.skill || !r.kod || !r.sk || !Array.isArray(r.sp)) throw err(400, 'Baris DSKP tidak lengkap.');
        levels.add(level); sp += r.sp.length;
        return { level, skill: r.skill, kod: String(r.kod), sk: r.sk, sp: r.sp.map((s) => ({ kod: String(s.kod), teks: s.teks })) };
      });
      db.dskp = db.dskp.filter((d) => !levels.has(d.level)).concat(norm);
      db.sources = db.sources.filter((s) => !levels.has(s.level)).concat([...levels].map((l) => ({ level: l, title: str(body.title, 150) || 'DSKP', uploadedAt: now() })));
      save(); return { levels: [...levels], sk: norm.length, sp };
    }
    if (seg[1] === 'dskp' && seg[2] && method === 'DELETE') {
      db.dskp = db.dskp.filter((d) => d.level !== seg[2]); db.sources = db.sources.filter((s) => s.level !== seg[2]); save(); return { ok: true };
    }
    throw err(404, 'Tidak ditemui.');
  }

  window.MP_DEMO = {
    handle,
    credentials: { username: DEMO_USER, password: DEMO_PASS },
    reset() { localStorage.removeItem(KEY); location.reload(); }
  };

  document.addEventListener('DOMContentLoaded', () => {
    const bar = document.createElement('div');
    bar.className = 'bg-emas-100 text-amber-900 text-xs sm:text-sm px-4 py-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-center';
    bar.innerHTML = '<span><strong>Mod Demo:</strong> data contoh disimpan dalam pelayar ini sahaja dan tidak dikongsi dengan pengguna lain.</span>';
    const btn = document.createElement('button');
    btn.className = 'underline font-semibold'; btn.textContent = 'Set semula data demo';
    btn.addEventListener('click', () => window.MP_DEMO.reset());
    bar.appendChild(btn);
    document.body.prepend(bar);
    const hint = document.getElementById('demo-login-hint');
    if (hint) { hint.hidden = false; hint.textContent = `Akaun demo: ${DEMO_USER} / ${DEMO_PASS}`; }
  });
})();
