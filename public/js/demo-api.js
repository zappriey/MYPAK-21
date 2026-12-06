// Mod Demo (contohnya di Vercel tanpa backend): meniru API /api/* dalam pelayar menggunakan logik dikongsi (handler.js).
// Data benih dimuatkan daripada /demo-data.js dan semua perubahan disimpan dalam localStorage pelayar ini sahaja.
// Mod ini dimatikan secara automatik apabila backend Google Sheets ditetapkan (config.js → gasUrl).
(() => {
  const SEED = window.MP_DEMO_DATA;
  if (!SEED || !SEED.activities || (window.MP_CONFIG && window.MP_CONFIG.gasUrl)) return;
  const KEY = 'mp_demo_v2';
  const DEMO_USER = 'admin';
  const DEMO_PASS = 'demo1234';
  const now = () => new Date().toISOString().replace('T', ' ').slice(0, 19);
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const err = (status, message) => Object.assign(new Error(message), { status });

  function fresh() {
    const t = now();
    return {
      v: SEED.version,
      activities: SEED.activities.map((a) => ({ level: '', images: [], ...a, status: 'published', adminNote: '', createdAt: t, updatedAt: t })),
      content: clone(SEED.content), models: clone(SEED.models), dskp: clone(SEED.dskp),
      sources: clone(SEED.sources), likes: [], session: false
    };
  }
  let db;
  try { db = JSON.parse(localStorage.getItem(KEY)); } catch (e) { db = null; }
  if (!db || db.v !== SEED.version) db = fresh();
  const save = () => {
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { throw err(507, 'Storan pelayar penuh. Buang beberapa gambar atau set semula data demo.'); }
  };

  const handle = window.MP_createHandler({
    db,
    save,
    voter: 'pelayar-ini',
    storeImage: (img) => img.data,
    auth: {
      login(u, p) {
        if (u !== DEMO_USER || p !== DEMO_PASS) throw err(401, `Nama pengguna atau kata laluan salah. (Demo: ${DEMO_USER} / ${DEMO_PASS})`);
        db.session = true; save(); return { username: DEMO_USER };
      },
      logout() { db.session = false; save(); },
      me: () => (db.session ? DEMO_USER + ' (demo)' : null),
      changePassword() { throw err(400, 'Tukar kata laluan tidak tersedia dalam mod demo.'); }
    }
  });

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
