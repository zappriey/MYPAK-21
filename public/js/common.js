// Utiliti dikongsi antara portal dan admin
window.MP = (() => {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  async function api(url, opts = {}) {
    const o = { credentials: 'same-origin', ...opts };
    if (o.json !== undefined) {
      o.method = o.method || 'POST';
      o.headers = { 'Content-Type': 'application/json', ...(o.headers || {}) };
      o.body = JSON.stringify(o.json);
      delete o.json;
    }
    if (window.MP_DEMO) {
      let body = o.body;
      if (typeof body === 'string') body = JSON.parse(body);
      try { return await window.MP_DEMO.handle((o.method || 'GET').toUpperCase(), url, body); }
      catch (e) { if (!e.status) e.status = 500; throw e; }
    }
    const res = await fetch(url, o);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) { const e = new Error(data.error || 'Ralat ' + res.status); e.status = res.status; throw e; }
    return data;
  }

  const SKILLS = ['Mendengar & Bertutur', 'Membaca', 'Menulis', 'Seni Bahasa', 'Tatabahasa'];
  const MODES = ['Bukan Digital (Kos Rendah)', 'Digital Interaktif', 'Main Peranan / Kinestetik'];
  const PHASES = ['Set Induksi', 'Langkah Perkembangan', 'Pengukuhan / Penutup'];
  const SKILL_BADGE = {
    'Mendengar & Bertutur': 'bg-blue-100 text-blue-800',
    'Membaca': 'bg-emerald-100 text-emerald-800',
    'Menulis': 'bg-amber-100 text-amber-800',
    'Seni Bahasa': 'bg-purple-100 text-purple-800',
    'Tatabahasa': 'bg-rose-100 text-rose-800'
  };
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

  return { esc, api, SKILLS, MODES, PHASES, skillBadge, toast, copy };
})();
