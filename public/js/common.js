// Utiliti dikongsi antara portal dan admin
window.MP = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const CFG = window.MP_CONFIG || {};
  const TOKEN_KEY = 'mp_gas_token';

  function splitUrl(url) {
    const [path, qs = ''] = String(url).split('?');
    const query = {};
    new URLSearchParams(qs).forEach((v, k) => { query[k] = v; });
    return { path, query };
  }

  function readDataUrl(file) {
    return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = rej; r.readAsDataURL(file); });
  }

  // Kecilkan gambar (maks. 1600px, JPEG) sebelum dihantar ke Google Sheets / Mod Demo.
  async function compressImage(file, max = 1600) {
    try {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type) || typeof createImageBitmap !== 'function') throw new Error('skip');
      const bmp = await createImageBitmap(file);
      const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const out = c.toDataURL('image/jpeg', 0.85);
      if (!out.startsWith('data:image/jpeg')) throw new Error('skip');
      return { name: file.name.replace(/\.\w+$/, '') + '.jpg', data: out };
    } catch (e) {
      return { name: file.name, data: await readDataUrl(file) };
    }
  }

  async function formToObject(fd) {
    const o = { images: [] };
    for (const [k, v] of fd.entries()) {
      if (k === 'images') { if (v && v.size) o.images.push(await compressImage(v)); }
      else o[k] = v;
    }
    return o;
  }

  function voterId() {
    let v = localStorage.getItem('mp_voter');
    if (!v) { v = 'v' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('mp_voter', v); }
    return v;
  }

  async function api(url, opts = {}) {
    const method = (opts.method || (opts.json !== undefined ? 'POST' : 'GET')).toUpperCase();
    const fail = (status, message) => { const e = new Error(message); e.status = status; return e; };

    // Backend Google Sheets (Google Apps Script) atau Mod Demo: hantar objek JSON biasa.
    if (CFG.gasUrl || window.MP_DEMO) {
      const { path, query } = splitUrl(url);
      let body = opts.json;
      if (body === undefined && opts.body instanceof FormData) body = await formToObject(opts.body);
      else if (body === undefined && typeof opts.body === 'string') body = JSON.parse(opts.body);
      if (!CFG.gasUrl) {
        try { return window.MP_DEMO.handle(method, path, query, body); }
        catch (e) { if (!e.status) e.status = 500; throw e; }
      }
      let res;
      try {
        res = await fetch(CFG.gasUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // elak preflight CORS Apps Script
          body: JSON.stringify({ method, path, query, body: body || {}, token: localStorage.getItem(TOKEN_KEY) || '', voter: voterId() })
        });
      } catch (e) { throw fail(0, 'Tidak dapat menghubungi pelayan Google. Semak sambungan internet anda.'); }
      const out = await res.json().catch(() => null);
      if (!out) throw fail(502, 'Jawapan pelayan Google tidak sah. Pastikan Web App Apps Script dikerahkan untuk "Sesiapa sahaja".');
      if (!out.ok) {
        if (out.status === 401 && path !== '/api/admin/login') localStorage.removeItem(TOKEN_KEY);
        throw fail(out.status || 500, out.error || 'Ralat pelayan.');
      }
      if (path === '/api/admin/login' && out.data && out.data.token) localStorage.setItem(TOKEN_KEY, out.data.token);
      if (path === '/api/admin/logout') localStorage.removeItem(TOKEN_KEY);
      return out.data;
    }

    // Pelayan penuh (Express).
    const o = { credentials: 'same-origin', ...opts, method };
    if (o.json !== undefined) {
      o.headers = { 'Content-Type': 'application/json', ...(o.headers || {}) };
      o.body = JSON.stringify(o.json);
      delete o.json;
    }
    const res = await fetch(url, o);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw fail(res.status, data.error || 'Ralat ' + res.status);
    return data;
  }

  const SKILLS = ['Mendengar & Bertutur', 'Membaca', 'Menulis', 'Seni Bahasa', 'Tatabahasa'];
  const MODES = ['Bukan Digital (Kos Rendah)', 'Digital Interaktif', 'Main Peranan / Kinestetik'];
  const PHASES = ['Set Induksi', 'Langkah Perkembangan', 'Pengukuhan / Penutup'];
  // Satu warna bagi setiap kemahiran: lencana, kad aktiviti dan titik pada pil penapis.
  const SKILL_BADGE = {
    'Mendengar & Bertutur': 'bg-blue-100 text-blue-800',
    'Membaca': 'bg-purple-100 text-purple-800',
    'Menulis': 'bg-amber-100 text-amber-800',
    'Seni Bahasa': 'bg-rose-100 text-rose-800',
    'Tatabahasa': 'bg-emerald-100 text-emerald-800'
  };
  const SKILL_CARD = {
    'Mendengar & Bertutur': 'bg-blue-50 border border-blue-200 border-t-4 border-t-blue-500',
    'Membaca': 'bg-purple-50 border border-purple-200 border-t-4 border-t-purple-500',
    'Menulis': 'bg-amber-50 border border-amber-200 border-t-4 border-t-amber-500',
    'Seni Bahasa': 'bg-rose-50 border border-rose-200 border-t-4 border-t-rose-500',
    'Tatabahasa': 'bg-emerald-50 border border-emerald-200 border-t-4 border-t-emerald-500'
  };
  const SKILL_DOT = { 'Mendengar & Bertutur': 'bg-blue-500', 'Membaca': 'bg-purple-500', 'Menulis': 'bg-amber-500', 'Seni Bahasa': 'bg-rose-500', 'Tatabahasa': 'bg-emerald-500' };
  const skillCard = (s) => SKILL_CARD[s] || 'bg-white border border-slate-200';
  const skillDot = (s) => SKILL_DOT[s] || 'bg-slate-400';
  const skillBadge = (s) => SKILL_BADGE[s] || 'bg-slate-100 text-slate-700';

  function toast(msg, type = 'ok') {
    let box = document.getElementById('toast-container');
    if (!box) { box = document.createElement('div'); box.id = 'toast-container'; box.className = 'fixed bottom-5 right-5 z-[60] flex flex-col gap-2'; document.body.appendChild(box); }
    const t = document.createElement('div');
    t.setAttribute('role', 'status');
    t.className = 'px-4 py-3 rounded-xl shadow-lg text-sm font-semibold text-white max-w-sm ' + (type === 'err' ? 'bg-rose-600' : 'bg-zamrud-700');
    t.textContent = msg;
    box.appendChild(t);
    setTimeout(() => t.remove(), 4200);
  }

  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select();
      const ok = document.execCommand('copy'); ta.remove(); return ok;
    }
  }

  // Tab "Kenali MYPAK-21" sentiasa wujud sebagai tab pertama, walaupun kandungan tersimpan (Google Sheets/SQLite) dicipta sebelum tab ini ditambah.
  const KENALI_TAB = { id: 'kenali', label: 'Halaman Utama', visible: true };
  function withKenali(tabs) {
    const list = Array.isArray(tabs) ? tabs.slice() : [];
    return list.some((t) => t.id === 'kenali') ? list : [{ ...KENALI_TAB }, ...list];
  }

  return { esc, api, SKILLS, MODES, PHASES, skillBadge, skillCard, skillDot, toast, copy, withKenali };
})();
