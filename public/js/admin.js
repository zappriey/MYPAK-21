(() => {
  const { esc, api, SKILLS, MODES, PHASES, skillBadge, toast } = window.MP;
  const $ = (s, r = document) => r.querySelector(s);
  const view = () => $('#view');
  const opts = (arr, cur) => arr.map((v) => `<option ${v === cur ? 'selected' : ''}>${esc(v)}</option>`).join('');
  const field = (id, label, value = '', attrs = '') => `<div><label class="lbl" for="${id}">${label}</label><input id="${id}" class="field" value="${esc(value)}" ${attrs}></div>`;
  const area = (id, label, value = '', rows = 3) => `<div><label class="lbl" for="${id}">${label}</label><textarea id="${id}" rows="${rows}" class="field">${esc(value)}</textarea></div>`;
  const STATUS = { pending: ['Menunggu', 'bg-amber-50 text-amber-800'], published: ['Diluluskan', 'bg-emerald-50 text-emerald-800'], revision: ['Perlu Pembetulan', 'bg-blue-50 text-blue-800'], rejected: ['Ditolak', 'bg-rose-50 text-rose-800'] };
  const TITLES = { semakan: 'Semakan Kongsi Idea PAK-21', header: 'Navigasi', hero: 'Statistik', aktiviti: 'Direktori Aktiviti', form: 'Borang Sumbangan Guru', penjana: 'Penjana RPH, DSKP & Model Pengajaran', footer: 'Footer', akaun: 'Tukar Kata Laluan' };
  let content = {};
  let current = 'semakan';

  // ---------- Log masuk ----------
  async function boot() {
    try {
      const me = await api('/api/admin/me');
      $('#who').textContent = me.username;
      $('#login-view').hidden = true; $('#app-view').hidden = false;
      content = await api('/api/admin/content');
      go(location.hash.slice(1) || 'semakan');
    } catch (e) {
      $('#app-view').hidden = true; $('#login-view').hidden = false; $('#l-user').focus();
    }
  }
  $('#login-form').addEventListener('submit', async (e) => {
    e.preventDefault(); $('#login-error').hidden = true;
    try { await api('/api/admin/login', { json: { username: $('#l-user').value, password: $('#l-pass').value } }); $('#l-pass').value = ''; boot(); }
    catch (err) { $('#login-error').textContent = err.message; $('#login-error').hidden = false; }
  });
  $('#logout').addEventListener('click', async () => { await api('/api/admin/logout', { method: 'POST' }); boot(); });

  async function guard(fn) {
    try { return await fn(); } catch (e) { if (e.status === 401) return boot(); toast(e.message, 'err'); }
  }

  // ---------- Navigasi ----------
  document.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => go(b.dataset.view)));
  function go(v) {
    if (!TITLES[v]) v = 'semakan';
    current = v; history.replaceState(null, '', '#' + v);
    document.querySelectorAll('[data-view]').forEach((b) => (b.dataset.view === v ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current')));
    $('#crumb').textContent = v === 'semakan' ? 'Semakan' : v === 'akaun' ? 'Akaun' : 'Edit Kandungan';
    $('#page-title').textContent = TITLES[v];
    $('#page-actions').innerHTML = '';
    view().innerHTML = '<p class="text-sm text-slate-500">Memuatkan…</p>';
    guard(VIEWS[v]);
    refreshBadge();
  }
  async function refreshBadge() {
    const s = await api('/api/admin/summary').catch(() => null);
    if (s) $('#pending-badge').textContent = s.submissions.pending;
  }
  function saveButton(handler, label = 'Simpan & Terbitkan') {
    $('#page-actions').innerHTML = `<a href="/" target="_blank" class="btn btn-ghost">Pratonton</a><button id="save" class="btn btn-green">${label}</button>`;
    $('#save').addEventListener('click', () => guard(async () => { await handler(); toast('Perubahan disimpan dan diterbitkan ke portal.'); }));
  }
  async function putContent(key, value) { content[key] = await api('/api/admin/content/' + key, { method: 'PUT', json: value }); }

  // ---------- Semakan ----------
  const sem = { status: 'pending', items: [], sel: null };
  async function semakan() {
    const s = await api('/api/admin/summary');
    sem.items = await api('/api/admin/submissions?status=' + sem.status);
    if (!sem.items.find((i) => i.id === sem.sel)) sem.sel = (sem.items[0] || {}).id || null;
    const c = s.submissions;
    const tile = (label, n, tone) => `<div class="card"><p class="text-xs font-semibold ${tone}">${label}</p><p class="font-display text-2xl font-extrabold text-nilam-900">${n}</p></div>`;
    view().innerHTML = `
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">${tile('Menunggu Semakan', c.pending, 'text-amber-700')}${tile('Diluluskan', c.published, 'text-emerald-700')}${tile('Perlu Pembetulan', c.revision, 'text-blue-700')}${tile('Ditolak', c.rejected, 'text-rose-700')}</div>
      <div class="grid grid-cols-1 xl:grid-cols-[380px_minmax(0,1fr)] gap-5 items-start">
        <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div class="flex gap-1 p-2 bg-slate-50 border-b border-slate-200" role="tablist">${Object.entries(STATUS).map(([k, v]) => `<button data-st="${k}" class="flex-1 min-h-[36px] rounded-lg text-xs font-bold ${k === sem.status ? 'bg-nilam-800 text-white' : 'text-slate-600'}" aria-pressed="${k === sem.status}">${v[0]}</button>`).join('')}</div>
          <div>${sem.items.length ? sem.items.map((i) => `
            <button data-sel="${esc(i.id)}" class="w-full text-left p-4 border-b border-slate-100 flex flex-col gap-1.5 ${i.id === sem.sel ? 'bg-nilam-50 shadow-[inset_3px_0_0_#1e3a8a]' : 'bg-white hover:bg-slate-50'}">
              <span class="flex justify-between gap-2"><span class="text-xs font-bold px-2 py-0.5 rounded-md ${skillBadge(i.skill)}">${esc(i.skill)}</span><span class="text-[11px] text-slate-500">${esc(i.createdAt.slice(0, 10))}</span></span>
              <span class="font-display font-bold text-nilam-900">${esc(i.title)}</span>
              <span class="text-xs text-slate-500">${esc(i.author)} · ${esc(i.level || '-')}</span>
            </button>`).join('') : '<p class="p-8 text-center text-sm text-slate-500">Tiada sumbangan dalam kategori ini.</p>'}</div>
        </section>
        <section id="detail"></section>
      </div>`;
    view().querySelectorAll('[data-st]').forEach((b) => b.addEventListener('click', () => { sem.status = b.dataset.st; sem.sel = null; guard(semakan); }));
    view().querySelectorAll('[data-sel]').forEach((b) => b.addEventListener('click', () => { sem.sel = b.dataset.sel; guard(semakan); }));
    renderDetail();
  }
  function renderDetail() {
    const i = sem.items.find((x) => x.id === sem.sel);
    const box = $('#detail');
    if (!i) { box.innerHTML = ''; return; }
    box.className = 'bg-white border border-slate-200 rounded-2xl overflow-hidden';
    box.innerHTML = `
      <div class="p-5 border-b border-slate-200 flex justify-between gap-3">
        <div><div class="flex flex-wrap gap-1.5 mb-2"><span class="text-xs font-bold px-2.5 py-1 rounded-md ${skillBadge(i.skill)}">${esc(i.skill)}</span><span class="text-xs px-2.5 py-1 rounded-md bg-slate-100">${esc(i.mode)}</span><span class="text-xs px-2.5 py-1 rounded-md bg-emas-50 text-amber-800">${esc(i.phase)} · ${esc(i.duration)}</span><span class="text-xs px-2.5 py-1 rounded-md bg-nilam-50 text-nilam-700">${esc(i.level)}</span></div>
          <h2 class="font-display text-xl font-extrabold text-nilam-900">${esc(i.title)}</h2><p class="text-sm text-slate-500">Dihantar oleh ${esc(i.author)}${i.school ? ' · ' + esc(i.school) : ''} · ${esc(i.createdAt)}</p></div>
        <span class="h-fit text-[11px] font-bold px-2.5 py-1 rounded-full ${STATUS[i.status][1]}">${STATUS[i.status][0]}</span>
      </div>
      <div class="p-5 space-y-4">
        ${field('r-title', 'Tajuk', i.title)}
        ${field('r-bbm', 'Bahan Bantu Mengajar (BBM)', i.bbm)}
        ${i.images.length ? `<div class="flex flex-wrap gap-2">${i.images.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Gambar BBM" class="w-24 h-24 object-cover rounded-lg border"></a>`).join('')}</div>` : '<p class="text-xs text-slate-500">Tiada gambar BBM dimuat naik.</p>'}
        ${area('r-steps', 'Langkah Pelaksanaan (satu baris satu langkah)', i.steps.join('\n'), 4)}
        ${field('r-control', 'Tip Kawalan Disiplin & Kelas', i.control)}
        ${area('r-summary', 'Ringkasan kad', i.summary, 2)}
        <div class="grid sm:grid-cols-2 gap-3 p-4 rounded-xl bg-slate-50 border border-slate-200">${area('r-objective', 'Objektif Pembelajaran (diisi admin)', i.objective, 2)}${area('r-pbd', 'Cadangan PBD (diisi admin)', i.pbd, 2)}</div>
        ${area('r-note', 'Catatan kepada guru (pilihan)', i.adminNote, 2)}
      </div>
      <div class="p-4 border-t border-slate-200 bg-slate-50 flex flex-wrap justify-between gap-2">
        <button data-act="save" class="btn btn-ghost">Simpan Suntingan</button>
        <div class="flex flex-wrap gap-2">
          ${i.status !== 'rejected' ? '<button data-act="reject" class="btn bg-rose-50 text-rose-700 border border-rose-200">Tolak</button>' : ''}
          ${i.status !== 'revision' ? '<button data-act="revise" class="btn bg-blue-50 text-blue-800 border border-blue-200">Minta Pembetulan</button>' : ''}
          ${i.status !== 'published' ? '<button data-act="approve" class="btn btn-green">Luluskan &amp; Terbitkan</button>' : '<button data-act="reopen" class="btn btn-ghost">Tarik Balik ke Menunggu</button>'}
        </div>
      </div>`;
    const edits = () => ({ title: $('#r-title').value, bbm: $('#r-bbm').value, control: $('#r-control').value, summary: $('#r-summary').value, objective: $('#r-objective').value, pbd: $('#r-pbd').value, steps: $('#r-steps').value.split('\n').map((s) => s.trim()).filter(Boolean) });
    box.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => guard(async () => {
      await api('/api/admin/activities/' + encodeURIComponent(i.id), { method: 'PATCH', json: edits() });
      if (b.dataset.act === 'save') { toast('Suntingan disimpan.'); return semakan(); }
      await api(`/api/admin/submissions/${encodeURIComponent(i.id)}/review`, { json: { action: b.dataset.act, note: $('#r-note').value } });
      toast({ approve: 'Sumbangan diluluskan dan kini dipaparkan di portal.', revise: 'Ditanda perlu pembetulan.', reject: 'Sumbangan ditolak.', reopen: 'Dikembalikan ke senarai menunggu.' }[b.dataset.act]);
      await semakan(); refreshBadge();
    })));
  }

  // ---------- Pengepala ----------
  function header() {
    const h = { ...content.header, tabs: window.MP.withKenali(content.header.tabs) };
    view().innerHTML = `<div class="card space-y-4">
      <div class="grid md:grid-cols-3 gap-3">${field('h-name', 'Nama Portal', h.name)}${field('h-badge', 'Lencana', h.badge)}${field('h-sub', 'Subtajuk', h.subtitle)}</div>
      <h2 class="font-bold text-nilam-900 pt-2">Tab Navigasi</h2>
      ${h.tabs.map((t, i) => `<div class="flex flex-wrap items-center gap-3 p-3 border border-slate-200 rounded-xl"><input class="field flex-1 min-w-[200px]" data-tab-label="${i}" value="${esc(t.label)}" aria-label="Label tab ${i + 1}">
        <label class="flex items-center gap-2 text-sm font-semibold"><input type="checkbox" data-tab-vis="${i}" ${t.visible ? 'checked' : ''} class="w-4 h-4"> Dipaparkan</label></div>`).join('')}
    </div>`;
    saveButton(() => putContent('header', { ...h, name: $('#h-name').value, badge: $('#h-badge').value, subtitle: $('#h-sub').value,
      tabs: h.tabs.map((t, i) => ({ ...t, label: $(`[data-tab-label="${i}"]`).value, visible: $(`[data-tab-vis="${i}"]`).checked })) }));
  }

  // ---------- Hero ----------
  function hero() {
    const h = content.hero;
    view().innerHTML = `<div class="card space-y-4">
      ${field('he-badge', 'Teks lencana', h.badge)}${field('he-title', 'Tajuk utama', h.title)}${area('he-intro', 'Perenggan pengenalan', h.intro, 3)}
      <h2 class="font-bold text-nilam-900 pt-2">Jubin Statistik</h2>
      <div class="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">${h.stats.map((s, i) => `<div class="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2">
        <input class="field" data-st-label="${i}" value="${esc(s.label)}" aria-label="Label statistik ${i + 1}"><input class="field font-bold" data-st-value="${i}" value="${esc(s.value)}" aria-label="Nilai statistik ${i + 1}"></div>`).join('')}</div>
      <p class="text-xs text-slate-500">Tulis <code>auto</code> sebagai nilai untuk memaparkan jumlah aktiviti yang diterbitkan secara automatik.</p>
    </div>`;
    saveButton(() => putContent('hero', { badge: $('#he-badge').value, title: $('#he-title').value, intro: $('#he-intro').value,
      stats: h.stats.map((s, i) => ({ label: $(`[data-st-label="${i}"]`).value, value: $(`[data-st-value="${i}"]`).value })) }));
  }

  // ---------- Aktiviti ----------
  const act = { list: [], sel: null, q: '' };
  async function aktiviti() {
    act.list = await api('/api/admin/activities');
    renderAktiviti();
  }
  function renderAktiviti() {
    const q = act.q.toLowerCase();
    const shown = act.list.filter((a) => !q || a.title.toLowerCase().includes(q) || a.skill.toLowerCase().includes(q));
    const a = act.sel === 'new' ? { title: '', skill: SKILLS[0], mode: MODES[0], phase: PHASES[0], duration: '15 Minit', summary: '', objective: '', bbm: '', layout: '', steps: [], control: '', pbd: '', author: '', school: '', level: '' } : act.list.find((x) => x.id === act.sel);
    view().innerHTML = `<div class="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_440px] gap-5 items-start">
      <section class="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div class="flex flex-wrap justify-between gap-2 p-3 border-b border-slate-200"><input id="a-q" class="field !w-64" placeholder="Cari aktiviti..." value="${esc(act.q)}" aria-label="Cari aktiviti"><button id="a-new" class="btn btn-primary">+ Tambah Aktiviti</button></div>
        <div class="overflow-x-auto"><table class="w-full text-sm"><thead class="bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500"><tr><th class="text-left p-3">Aktiviti</th><th class="text-left p-3">Kemahiran</th><th class="text-left p-3">Sumber</th><th class="text-right p-3">Suka</th></tr></thead>
        <tbody>${shown.map((x) => `<tr class="border-t border-slate-100 cursor-pointer ${x.id === act.sel ? 'bg-nilam-50' : 'hover:bg-slate-50'}" data-asel="${esc(x.id)}"><td class="p-3 font-semibold text-nilam-900"><button class="text-left" data-asel="${esc(x.id)}">${esc(x.title)}</button></td><td class="p-3">${esc(x.skill)}</td><td class="p-3">${x.isCommunity ? 'Komuniti' : 'Teras'}</td><td class="p-3 text-right">${x.likes}</td></tr>`).join('')}</tbody></table></div>
        <p class="p-3 text-xs text-slate-500 border-t border-slate-200">${shown.length} daripada ${act.list.length} aktiviti diterbitkan</p>
      </section>
      <section class="card space-y-3">${a ? `
        <div class="flex justify-between items-center"><h2 class="font-bold text-nilam-900">${act.sel === 'new' ? 'Aktiviti Baharu' : 'Edit Aktiviti'}</h2>${act.sel !== 'new' ? '<button id="a-del" class="btn !min-h-[36px] text-xs bg-rose-50 text-rose-700 border border-rose-200">Padam</button>' : ''}</div>
        ${field('e-title', 'Tajuk', a.title)}
        <div class="grid grid-cols-2 gap-3">
          <div><label class="lbl" for="e-skill">Kemahiran</label><select id="e-skill" class="field">${opts(SKILLS, a.skill)}</select></div>
          ${field('e-duration', 'Anggaran Masa', a.duration)}
          <div><label class="lbl" for="e-mode">Mod</label><select id="e-mode" class="field">${opts(MODES, a.mode)}</select></div>
          <div><label class="lbl" for="e-phase">Fasa PdP</label><select id="e-phase" class="field">${opts(PHASES, a.phase)}</select></div>
        </div>
        ${area('e-summary', 'Ringkasan', a.summary, 2)}${area('e-objective', 'Objektif Pembelajaran', a.objective, 2)}${field('e-bbm', 'BBM', a.bbm)}${field('e-layout', 'Fasa & Susun Atur Kelas', a.layout)}
        ${area('e-steps', 'Langkah Pelaksanaan (satu baris satu langkah)', a.steps.join('\n'), 5)}${field('e-control', 'Tip Kawalan Kelas', a.control)}${field('e-pbd', 'Cadangan PBD', a.pbd)}
        <div class="grid grid-cols-2 gap-3">${field('e-author', 'Sumber / Penulis', a.author)}${field('e-school', 'Sekolah', a.school)}</div>
        <button id="a-save" class="btn btn-green w-full">Simpan Aktiviti</button>` : '<p class="text-sm text-slate-500">Pilih aktiviti dalam senarai untuk menyunting, atau tambah aktiviti baharu.</p>'}</section></div>`;
    $('#a-q').addEventListener('input', (e) => { act.q = e.target.value; const pos = e.target.selectionStart; renderAktiviti(); $('#a-q').focus(); $('#a-q').setSelectionRange(pos, pos); });
    $('#a-new').addEventListener('click', () => { act.sel = 'new'; renderAktiviti(); });
    view().querySelectorAll('[data-asel]').forEach((r) => r.addEventListener('click', (e) => { e.stopPropagation(); act.sel = r.dataset.asel; renderAktiviti(); }));
    if (!a) return;
    $('#a-save').addEventListener('click', () => guard(async () => {
      const body = { title: $('#e-title').value, skill: $('#e-skill').value, mode: $('#e-mode').value, phase: $('#e-phase').value, duration: $('#e-duration').value, summary: $('#e-summary').value, objective: $('#e-objective').value,
        bbm: $('#e-bbm').value, layout: $('#e-layout').value, steps: $('#e-steps').value.split('\n').map((s) => s.trim()).filter(Boolean), control: $('#e-control').value, pbd: $('#e-pbd').value, author: $('#e-author').value, school: $('#e-school').value };
      const saved = act.sel === 'new' ? await api('/api/admin/activities', { json: body }) : await api('/api/admin/activities/' + encodeURIComponent(act.sel), { method: 'PATCH', json: body });
      act.sel = saved.id; toast('Aktiviti disimpan.'); await aktiviti();
    }));
    const del = $('#a-del');
    if (del) del.addEventListener('click', () => {
      if (del.dataset.confirm) return guard(async () => { await api('/api/admin/activities/' + encodeURIComponent(act.sel), { method: 'DELETE' }); act.sel = null; toast('Aktiviti dipadam.'); await aktiviti(); });
      del.dataset.confirm = '1'; del.textContent = 'Klik sekali lagi untuk padam';
    });
  }

  // ---------- Borang ----------
  function form() {
    const f = content.form;
    view().innerHTML = `<div class="card space-y-4">
      <div class="grid md:grid-cols-2 gap-3">${field('f-title', 'Tajuk borang', f.title)}${field('f-sub', 'Subtajuk', f.subtitle)}</div>
      <div class="grid md:grid-cols-2 gap-3">${field('f-max', 'Had gambar BBM', f.maxImages, 'type="number" min="0" max="10"')}${field('f-mb', 'Saiz maksimum setiap gambar (MB)', f.maxImageMB, 'type="number" min="1" max="20"')}</div>
      ${field('f-msg', 'Mesej selepas hantar', f.successMessage)}
    </div>`;
    saveButton(() => putContent('form', { ...f, title: $('#f-title').value, subtitle: $('#f-sub').value, maxImages: $('#f-max').value, maxImageMB: $('#f-mb').value, successMessage: $('#f-msg').value }));
  }

  // ---------- Footer ----------
  function footer() {
    view().innerHTML = `<div class="card">${field('ft-text', 'Teks footer', (content.footer || {}).text || '')}</div>`;
    saveButton(() => putContent('footer', { text: $('#ft-text').value }));
  }

  // ---------- Penjana, DSKP & Model ----------
  async function penjana() {
    const p = content.penjana;
    const [levels, models] = await Promise.all([api('/api/dskp/levels'), api('/api/models')]);
    view().innerHTML = `<div class="space-y-5">
      <section class="card space-y-3">
        <h2 class="font-bold text-nilam-900">Sumber DSKP (senarai SK &amp; SP)</h2>
        ${levels.map((l) => `<div class="flex flex-wrap items-center gap-3 p-3 rounded-xl border border-emerald-200 bg-emerald-50/60"><span class="w-10 h-10 rounded-lg bg-zamrud-700 text-white text-[11px] font-extrabold flex items-center justify-center">DSKP</span>
          <div class="flex-grow"><p class="text-sm font-bold text-nilam-900">${esc(l.level)} · ${esc(l.title)}</p><p class="text-xs text-zamrud-700">${l.sk} Standard Kandungan · dikemas kini ${esc(l.uploadedAt)}</p></div>
          <button data-deldskp="${esc(l.level)}" class="btn btn-ghost !min-h-[36px] text-xs">Buang</button></div>`).join('') || '<p class="text-sm text-slate-500">Belum ada DSKP.</p>'}
        <div class="p-4 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 space-y-2">
          <p class="text-sm font-semibold text-slate-700">Import DSKP baharu (fail JSON)</p>
          <p class="text-xs text-slate-500">Jana fail JSON daripada PDF DSKP menggunakan <code>scripts/extract_dskp.py</code> (lihat README). Format: <code>[{"level":"Tingkatan 1","skill":"Membaca","kod":"2.1","sk":"…","sp":[{"kod":"2.1.1","teks":"…"}]}]</code>. Data sedia ada bagi tahap yang sama akan digantikan.</p>
          <div class="flex flex-wrap gap-2 items-center"><input id="d-title" class="field !w-72" placeholder="Nama sumber, cth: DSKP BM Tingkatan 1"><input id="d-file" type="file" accept="application/json,.json" class="text-sm"><button id="d-import" class="btn btn-primary !min-h-[38px] text-xs">Import</button></div>
        </div>
      </section>
      <section class="card space-y-3">
        <h2 class="font-bold text-nilam-900">7 Model Pengajaran &amp; Padanan</h2>
        <p class="text-xs text-slate-500">SK disyorkan: kod Standard Kandungan dipisahkan dengan koma (cth: 3.4, 3.5). PAK-21: satu baris setiap aktiviti, format <code>Nama | sebab</code>. Fasa: satu baris setiap fasa, format <code>Nama fasa | huraian</code>.</p>
        <div class="grid lg:grid-cols-2 gap-3">${models.map((m) => `<div class="p-4 rounded-xl border border-slate-200 space-y-2" data-model="${esc(m.id)}">
          <input class="field font-bold" data-m="name" value="${esc(m.name)}" aria-label="Nama model">
          <label class="lbl !mb-0">SK disyorkan<input class="field mt-1" data-m="rec" value="${esc(m.rec.join(', '))}"></label>
          <label class="lbl !mb-0">Aktiviti PAK-21<textarea class="field mt-1" rows="4" data-m="pak">${esc(m.pak.map((x) => x.join(' | ')).join('\n'))}</textarea></label>
          <label class="lbl !mb-0">Fasa<textarea class="field mt-1" rows="4" data-m="fasa">${esc(m.fasa.map((x) => x.join(' | ')).join('\n'))}</textarea></label>
          <button class="btn btn-ghost !min-h-[38px] text-xs" data-msave>Simpan Model</button></div>`).join('')}</div>
      </section>
      <section class="card space-y-4">
        <h2 class="font-bold text-nilam-900">Teks Penjana &amp; 4 Cabaran</h2>
        <div class="grid md:grid-cols-2 gap-3">${field('p-topic', 'Tajuk lalai penjana', p.defaultTopic)}${field('p-foot', 'Nota kaki', p.footnote)}</div>
        <div class="grid md:grid-cols-2 gap-3">${p.cabaran.map((c, i) => `<div class="p-3 rounded-xl border border-slate-200 bg-slate-50 space-y-2"><input class="field font-semibold" data-cb-t="${i}" value="${esc(c.title)}" aria-label="Tajuk cabaran ${i + 1}"><textarea class="field" rows="4" data-cb-b="${i}" aria-label="Huraian cabaran ${i + 1}">${esc(c.body)}</textarea></div>`).join('')}</div>
        <button id="p-save" class="btn btn-green">Simpan Teks Penjana</button>
      </section></div>`;
    view().querySelectorAll('[data-deldskp]').forEach((b) => b.addEventListener('click', () => {
      if (!b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Klik lagi untuk buang'; return; }
      guard(async () => { await api('/api/admin/dskp/' + encodeURIComponent(b.dataset.deldskp), { method: 'DELETE' }); toast('DSKP dibuang.'); penjana(); });
    }));
    $('#d-import').addEventListener('click', () => guard(async () => {
      const f = $('#d-file').files[0]; if (!f) return toast('Pilih fail JSON dahulu.', 'err');
      let rows; try { rows = JSON.parse(await f.text()); } catch (e) { return toast('Fail JSON tidak sah.', 'err'); }
      const r = await api('/api/admin/dskp', { json: { title: $('#d-title').value || f.name, rows } });
      toast(`DSKP diimport: ${r.levels.join(', ')} (${r.sk} SK, ${r.sp} SP).`); penjana();
    }));
    view().querySelectorAll('[data-msave]').forEach((b) => b.addEventListener('click', () => guard(async () => {
      const box = b.closest('[data-model]'); const g = (k) => box.querySelector(`[data-m="${k}"]`).value;
      const pairs = (t) => t.split('\n').map((l) => l.split('|').map((s) => s.trim())).filter((x) => x[0]).map((x) => [x[0], x.slice(1).join(' | ')]);
      await api('/api/admin/models/' + encodeURIComponent(box.dataset.model), { method: 'PUT', json: { name: g('name'), rec: g('rec').split(',').map((s) => s.trim()).filter(Boolean), pak: pairs(g('pak')), fasa: pairs(g('fasa')) } });
      toast('Model disimpan.');
    })));
    $('#p-save').addEventListener('click', () => guard(async () => {
      await putContent('penjana', { defaultTopic: $('#p-topic').value, footnote: $('#p-foot').value, cabaran: p.cabaran.map((c, i) => ({ title: $(`[data-cb-t="${i}"]`).value, body: $(`[data-cb-b="${i}"]`).value })) });
      toast('Teks penjana disimpan.');
    }));
  }

  // ---------- Akaun ----------
  function akaun() {
    view().innerHTML = `<form id="pw-form" class="card space-y-3 max-w-md">${field('pw-cur', 'Kata laluan semasa', '', 'type="password" autocomplete="current-password" required')}${field('pw-new', 'Kata laluan baharu (min. 8 aksara)', '', 'type="password" autocomplete="new-password" minlength="8" required')}<button class="btn btn-primary">Tukar Kata Laluan</button></form>`;
    $('#pw-form').addEventListener('submit', (e) => { e.preventDefault(); guard(async () => { await api('/api/admin/password', { json: { current: $('#pw-cur').value, next: $('#pw-new').value } }); toast('Kata laluan ditukar.'); e.target.reset(); }); });
  }

  const VIEWS = { semakan, header, hero, aktiviti, form, penjana, footer, akaun };
  boot();
})();
