(() => {
  const { esc, api, SKILLS, MODES, PHASES, skillBadge, toast, copy, withKenali } = window.MP;
  const TOUR = window.MP_TOUR;
  const $ = (s, r = document) => r.querySelector(s);
  const state = { ready: false, current: '', pendingTour: '', content: null, activities: [], skill: '', liked: new Set(JSON.parse(localStorage.getItem('mp_liked') || '[]')), modalAct: null };
  const TAB_ICONS = { kenali: 'fa-house text-emas-400', direktori: 'fa-layer-group text-emas-400', sumbangan: 'fa-users-rays text-zamrud-500', penjana: 'fa-wand-magic-sparkles text-emas-400' };

  // ---------------- Navigasi ----------------
  function renderNav() {
    const h = state.content.header;
    $('#h-name').textContent = h.name; $('#f-name').textContent = h.name;
    $('#h-badge').textContent = h.badge; $('#h-sub').textContent = h.subtitle;
    $('#f-text').textContent = (state.content.footer || {}).text || '';
    document.title = h.name + ' | Inovasi PAK-21 & PBP Bahasa Melayu';
    const n = state.content.stats.communityCount;
    document.querySelectorAll('[data-k-name]').forEach((el) => { el.textContent = h.name; });
    $('#nav').innerHTML = h.tabs.filter((t) => t.visible).map((t) => `
      <a href="#${esc(t.id)}" data-tab-link="${esc(t.id)}" class="nav-btn px-3 py-2.5 rounded-t-lg text-sm font-semibold transition flex items-center gap-2 xl:whitespace-nowrap text-blue-100 hover:text-white hover:bg-white/10">
        <i class="fa-solid ${TAB_ICONS[t.id] || 'fa-circle'}" aria-hidden="true"></i><span>${esc(t.label)}</span>
        ${t.id === 'sumbangan' ? `<span class="bg-emas-500 text-nilam-900 text-xs font-bold px-1.5 py-0.5 rounded-full">${n}</span>` : ''}
      </a>`).join('');
  }

  function showTab() {
    const tabs = state.content.header.tabs.filter((t) => t.visible).map((t) => t.id);
    let id = location.hash.slice(1);
    if (!tabs.includes(id)) {
      // Pelawat kali pertama dibawa ke Kenali MYPAK-21; pelawat yang kembali terus ke segmen kerja pertama.
      const work = tabs.filter((t) => t !== 'kenali');
      id = (TOUR.isFirstVisit() && tabs.includes('kenali')) ? 'kenali' : (work[0] || tabs[0] || 'direktori');
    }
    TOUR.markVisited();
    state.current = id;
    document.querySelectorAll('[data-tab]').forEach((s) => { s.hidden = s.dataset.tab !== id; });
    document.querySelectorAll('#nav [data-tab-link]').forEach((a) => {
      const on = a.dataset.tabLink === id;
      a.classList.toggle('tab-active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    $('#nav').classList.add('hidden'); $('#nav').classList.add('md:flex');
    $('#mobile-menu-btn').setAttribute('aria-expanded', 'false');
    afterShow();
  }

  // Panduan: mulakan panduan yang diminta, atau tawarkan kad sambutan kali pertama segmen dibuka.
  function afterShow() {
    if (!state.ready) return;
    const id = state.current;
    if (state.pendingTour === id) { state.pendingTour = ''; TOUR.start(id); }
    else if (id !== 'kenali') TOUR.offerWelcome(id);
  }
  function startTour(id) {
    if (state.current === id) return TOUR.start(id);
    state.pendingTour = id; location.hash = id;
  }
  const scrollToGuide = () => $('#panduan-segmen').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
  document.addEventListener('click', (e) => {
    if (e.target.closest('[data-help]')) {
      if (state.current === 'kenali' || !TOUR.GUIDES[state.current]) { if (state.current !== 'kenali') location.hash = 'kenali'; setTimeout(scrollToGuide, 50); }
      else TOUR.start(state.current);
      return;
    }
    const ts = e.target.closest('[data-tour-start]');
    if (ts) return startTour(ts.dataset.tourStart);
    const gp = e.target.closest('[data-kguide]');
    if (gp) { state.guide = gp.dataset.kguide; renderGuide(); }
  });

  // ---------------- Kenali MYPAK-21 ----------------
  function renderKenali() {
    $('#k-total').textContent = state.content.stats.totalActivities;
    $('#k-models').textContent = pj.models.length;
    const lv = pj.levels.map((l) => l.level);
    if (lv.length) $('#k-faq-levels').textContent = `Buat masa ini DSKP ${lv.join(', ')}. Tahap lain akan aktif selepas admin memuat naik DSKPnya.`;
    renderGuide();
  }
  function renderGuide() {
    const ids = Object.keys(TOUR.GUIDES);
    const cur = ids.includes(state.guide) ? state.guide : ids[0];
    $('#k-guide-pills').innerHTML = ids.map((id) => `<button type="button" class="pill" role="tab" data-kguide="${esc(id)}" aria-selected="${id === cur}" aria-pressed="${id === cur}">${esc(TOUR.GUIDES[id].name)}</button>`).join('');
    const g = TOUR.GUIDES[cur];
    const tabVisible = state.content.header.tabs.some((t) => t.id === cur && t.visible);
    const action = [
      tabVisible ? `<button type="button" data-tour-start="${esc(cur)}" class="btn btn-green"><i class="fa-solid fa-play" aria-hidden="true"></i> Mula Panduan Interaktif</button>` : '',
      `<a href="/panduan/panduan-${esc(cur)}.pdf" target="_blank" rel="noopener" class="btn btn-ghost"><i class="fa-regular fa-file-pdf text-rose-700" aria-hidden="true"></i> Panduan Bertulis (PDF)</a>`
    ].join('');
    $('#k-guide-body').innerHTML = `
      <p class="text-sm text-slate-600 mb-4">${esc(g.intro)}</p>
      <ol class="grid grid-cols-1 md:grid-cols-2 gap-3">${g.steps.map((s, i) => `
        <li class="flex gap-3 p-4 rounded-xl border border-slate-200 bg-slate-50"><span class="flex-shrink-0 w-8 h-8 rounded-full bg-zamrud-700 text-white font-extrabold flex items-center justify-center">${i + 1}</span>
        <span><span class="block font-bold text-nilam-900">${esc(s.title)}</span><span class="block text-sm text-slate-600 leading-relaxed mt-0.5">${esc(s.body)}</span></span></li>`).join('')}</ol>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mt-3">
        <div class="p-4 rounded-xl bg-emas-50 border border-emas-100"><p class="text-sm font-bold text-amber-800">Tip</p><p class="text-sm text-slate-700 mt-0.5">${esc(g.tip)}</p></div>
        <div class="p-4 rounded-xl bg-nilam-50 border border-nilam-100"><p class="text-sm font-bold text-nilam-700">Jika tersekat</p><p class="text-sm text-slate-700 mt-0.5">${esc(g.stuck)}</p></div>
      </div>
      <div class="mt-4 flex flex-wrap gap-2">${action}</div>`;
  }

  $('#mobile-menu-btn').addEventListener('click', (e) => {
    const nav = $('#nav'); const open = nav.classList.toggle('hidden') === false;
    e.currentTarget.setAttribute('aria-expanded', String(open));
  });
  window.addEventListener('hashchange', () => { window.scrollTo({ top: 0 }); showTab(); });

  // ---------------- Direktori ----------------
  function renderHero() {
    const h = state.content.hero;
    $('#hero-badge').innerHTML = `<i class="fa-solid fa-wand-sparkles" aria-hidden="true"></i> ${esc(h.badge)}`;
    $('#hero-title').textContent = h.title;
    $('#hero-intro').textContent = h.intro;
    const tones = ['bg-slate-50 border-slate-200 text-nilam-900', 'bg-nilam-50 border-nilam-100 text-nilam-700', 'bg-emas-50 border-emas-100 text-amber-700', 'bg-zamrud-50 border-zamrud-100 text-zamrud-700'];
    $('#hero-stats').innerHTML = h.stats.map((s, i) => `
      <div class="p-4 rounded-xl border ${tones[i % 4]}"><div class="text-xs font-semibold opacity-80">${esc(s.label)}</div>
      <div class="font-display text-lg sm:text-xl font-extrabold mt-1">${esc(s.value === 'auto' ? state.content.stats.totalActivities + ' Aktiviti' : s.value)}</div></div>`).join('');
  }

  function renderSkillPills() {
    $('#skill-pills').innerHTML = ['', ...SKILLS].map((s) => `<button class="pill" data-skill="${esc(s)}" aria-pressed="${state.skill === s}">${s ? esc(s) : 'Semua Kemahiran'}</button>`).join('');
  }
  $('#skill-pills').addEventListener('click', (e) => {
    const b = e.target.closest('[data-skill]'); if (!b) return;
    state.skill = b.dataset.skill; renderSkillPills(); loadActivities();
  });

  let searchTimer;
  ['#filter-mode', '#filter-phase'].forEach((s) => $(s).addEventListener('change', loadActivities));
  $('#filter-search').addEventListener('input', () => { clearTimeout(searchTimer); searchTimer = setTimeout(loadActivities, 250); });
  const reset = () => { state.skill = ''; $('#filter-mode').value = ''; $('#filter-phase').value = ''; $('#filter-search').value = ''; renderSkillPills(); loadActivities(); };
  $('#reset-filters').addEventListener('click', reset); $('#empty-reset').addEventListener('click', reset);

  async function loadActivities() {
    const p = new URLSearchParams();
    if (state.skill) p.set('skill', state.skill);
    if ($('#filter-mode').value) p.set('mode', $('#filter-mode').value);
    if ($('#filter-phase').value) p.set('phase', $('#filter-phase').value);
    if ($('#filter-search').value.trim()) p.set('q', $('#filter-search').value.trim());
    try {
      state.activities = await api('/api/activities?' + p);
      renderGrid();
    } catch (e) { toast(e.message, 'err'); }
  }

  // Kad sumbangan komuniti dibezakan dengan latar hijau muda, jalur hijau di atas, nama guru dan butang hijau.
  const card = (a) => `
    <article class="card-hover ${a.isCommunity ? 'bg-zamrud-50 border border-zamrud-100 border-t-4 border-t-zamrud-600' : 'bg-white border border-slate-200'} rounded-2xl p-5 flex flex-col gap-3">
      <div class="flex items-center justify-between gap-2">
        <span class="text-xs font-bold px-2.5 py-1 rounded-md ${skillBadge(a.skill)}">${esc(a.skill)}</span>
        ${a.isCommunity ? '<span class="text-[11px] font-bold text-white bg-zamrud-700 px-2.5 py-1 rounded-full"><i class="fa-solid fa-users" aria-hidden="true"></i> Sumbangan Guru</span>'
          : `<span class="text-xs font-semibold text-slate-500"><i class="fa-regular fa-clock" aria-hidden="true"></i> ${esc(a.duration)}</span>`}
      </div>
      <h3 class="font-display text-lg font-bold text-nilam-900 leading-snug">${esc(a.title)}</h3>
      ${a.isCommunity ? `<p class="text-xs font-semibold text-zamrud-700 -mt-1"><i class="fa-solid fa-chalkboard-user" aria-hidden="true"></i> Oleh ${esc(a.author)}${a.school ? ' · ' + esc(a.school) : ''}</p>` : ''}
      <p class="text-sm text-slate-600 leading-relaxed flex-grow line-clamp-3">${esc(a.summary)}</p>
      <div class="flex flex-wrap gap-1.5 pt-3 border-t ${a.isCommunity ? 'border-zamrud-100' : 'border-slate-100'}">
        <span class="text-xs ${a.isCommunity ? 'bg-white' : 'bg-slate-100'} text-slate-700 px-2 py-0.5 rounded-md">${esc(a.mode)}</span>
        <span class="text-xs font-semibold bg-emas-50 text-amber-700 px-2 py-0.5 rounded-md">${esc(a.phase)}</span>
        ${a.level ? `<span class="text-xs bg-nilam-50 text-nilam-700 px-2 py-0.5 rounded-md">${esc(a.level)}</span>` : ''}
      </div>
      <div class="flex gap-2">
        <button class="btn ${a.isCommunity ? 'btn-green' : 'btn-primary'} flex-grow" data-open="${esc(a.id)}"><i class="fa-solid fa-book-open" aria-hidden="true"></i> Lihat Panduan RPH</button>
        <button class="btn btn-ghost" data-like="${esc(a.id)}" aria-label="Suka aktiviti ini" aria-pressed="${state.liked.has(a.id)}"><i class="fa-${state.liked.has(a.id) ? 'solid' : 'regular'} fa-heart text-rose-600" aria-hidden="true"></i> <span>${a.likes}</span></button>
      </div>
    </article>`;

  function renderGrid() {
    $('#result-count').textContent = state.activities.length;
    $('#activities-grid').innerHTML = state.activities.map(card).join('');
    $('#empty-state').hidden = state.activities.length > 0;
  }

  document.addEventListener('click', async (e) => {
    const open = e.target.closest('[data-open]');
    if (open) return openModal(open.dataset.open);
    const like = e.target.closest('[data-like]');
    if (like && !state.liked.has(like.dataset.like)) {
      try {
        const r = await api(`/api/activities/${encodeURIComponent(like.dataset.like)}/like`, { method: 'POST' });
        state.liked.add(like.dataset.like); localStorage.setItem('mp_liked', JSON.stringify([...state.liked]));
        document.querySelectorAll(`[data-like="${CSS.escape(like.dataset.like)}"]`).forEach((b) => { b.querySelector('span').textContent = r.likes; b.querySelector('i').className = 'fa-solid fa-heart text-rose-600'; b.setAttribute('aria-pressed', 'true'); });
      } catch (err) { toast(err.message, 'err'); }
    }
  });

  // ---------------- Modal ----------------
  let lastFocus;
  async function openModal(id) {
    let a = state.activities.find((x) => x.id === id) || state.community?.find((x) => x.id === id);
    if (!a) a = await api('/api/activities/' + encodeURIComponent(id));
    state.modalAct = a; lastFocus = document.activeElement;
    $('#modal-badges').innerHTML = [`<span class="text-xs font-bold px-2.5 py-1 rounded-md ${skillBadge(a.skill)}">${esc(a.skill)}</span>`,
      `<span class="text-xs font-semibold px-2.5 py-1 rounded-md bg-white/15">${esc(a.mode)}</span>`,
      `<span class="text-xs font-semibold px-2.5 py-1 rounded-md bg-emas-500/20 text-emas-400"><i class="fa-regular fa-clock" aria-hidden="true"></i> ${esc(a.duration)}</span>`].join('');
    $('#modal-title').textContent = a.title;
    $('#modal-author').textContent = 'Sumber: ' + a.author + (a.school ? ' • ' + a.school : '');
    const block = (title, body, tone) => body ? `<div class="rounded-xl p-4 ${tone}"><h3 class="text-sm font-bold mb-1">${title}</h3><p class="text-sm leading-relaxed text-slate-800">${esc(body)}</p></div>` : '';
    $('#modal-body').innerHTML = `
      ${block('Contoh Objektif Pembelajaran (Sedia RPH)', a.objective, 'bg-nilam-50 border border-nilam-100 text-nilam-700')}
      <div class="grid sm:grid-cols-2 gap-4">${block('Bahan Bantu Mengajar (BBM)', a.bbm, 'border border-slate-200 text-amber-700')}${block('Fasa & Susun Atur Kelas', a.layout || a.phase, 'border border-slate-200 text-zamrud-700')}</div>
      ${a.images && a.images.length ? `<div class="flex flex-wrap gap-2">${a.images.map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img src="${esc(u)}" alt="Gambar contoh BBM" class="w-28 h-28 object-cover rounded-lg border border-slate-200"></a>`).join('')}</div>` : ''}
      <div><h3 class="text-sm font-bold text-nilam-900 mb-2">Langkah Pelaksanaan (Guru & Murid)</h3>
        <ol class="space-y-2">${a.steps.map((s, i) => `<li class="flex gap-3 text-sm leading-relaxed text-slate-700"><span class="flex-shrink-0 w-6 h-6 rounded-full bg-nilam-800 text-white text-xs font-bold flex items-center justify-center">${i + 1}</span>${esc(s)}</li>`).join('')}</ol></div>
      ${block('Tip Kawalan Disiplin & Pengurusan Bilik Darjah', a.control, 'bg-emas-50 border border-emas-100 text-amber-700')}
      ${block('Cadangan Pentaksiran Bilik Darjah (PBD)', a.pbd, 'bg-zamrud-50 border border-zamrud-100 text-zamrud-700')}`;
    $('#activity-modal').hidden = false; document.body.style.overflow = 'hidden';
    $('#activity-modal [data-close]').focus();
  }
  function closeModal() { $('#activity-modal').hidden = true; document.body.style.overflow = ''; if (lastFocus) lastFocus.focus(); }
  $('#activity-modal').addEventListener('click', (e) => { if (e.target.id === 'activity-modal' || e.target.closest('[data-close]')) closeModal(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !$('#activity-modal').hidden) closeModal(); });
  $('#modal-copy').addEventListener('click', async () => {
    const a = state.modalAct; if (!a) return;
    const text = [`AKTIVITI PAK-21: ${a.title}`, `Kemahiran: ${a.skill} | Mod: ${a.mode} | Masa: ${a.duration}`, '', `OBJEKTIF: ${a.objective}`, `BBM: ${a.bbm}`, `FASA & SUSUN ATUR: ${a.layout || a.phase}`, '', 'LANGKAH PELAKSANAAN:', ...a.steps.map((s, i) => `  ${i + 1}. ${s}`), '', `KAWALAN KELAS: ${a.control}`, `PBD: ${a.pbd}`].join('\n');
    if (await copy(text)) toast('Panduan aktiviti disalin. Sedia ditampal ke RPH anda.');
  });

  // ---------------- Sumbangan ----------------
  const LEVELS = { rendah: ['Tahun 1', 'Tahun 2', 'Tahun 3', 'Tahun 4', 'Tahun 5', 'Tahun 6'], menengah: ['Tingkatan 1', 'Tingkatan 2', 'Tingkatan 3', 'Tingkatan 4', 'Tingkatan 5'] };
  const opts = (arr) => arr.map((v) => `<option>${esc(v)}</option>`).join('');
  let peringkat = 'rendah'; let files = [];
  function setPeringkat(p) {
    peringkat = p;
    document.querySelectorAll('.seg-level').forEach((b) => {
      const on = b.dataset.peringkat === p; b.setAttribute('aria-pressed', on);
      b.className = 'seg-level min-h-[38px] rounded-lg text-sm font-semibold ' + (on ? 'bg-nilam-800 text-white' : 'text-slate-700');
    });
    $('#c-level-lbl').textContent = p === 'rendah' ? 'Tahun' : 'Tingkatan';
    $('#c-level').innerHTML = opts(LEVELS[p]);
  }
  document.querySelectorAll('.seg-level').forEach((b) => b.addEventListener('click', () => setPeringkat(b.dataset.peringkat)));

  function renderPreviews() {
    $('#img-previews').innerHTML = files.map((f, i) => `<div class="relative w-24 h-24 rounded-lg overflow-hidden border border-slate-200"><img src="${f.url}" alt="Pratonton gambar BBM ${i + 1}" class="w-full h-full object-cover"><button type="button" data-rmimg="${i}" aria-label="Buang gambar" class="absolute top-1 right-1 w-7 h-7 rounded-full bg-slate-900/75 text-white text-xs"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button></div>`).join('');
  }
  $('#c-images').addEventListener('change', (e) => {
    const cfg = state.content.form;
    for (const f of e.target.files) {
      if (files.length >= cfg.maxImages) { toast(`Maksimum ${cfg.maxImages} gambar sahaja.`, 'err'); break; }
      if (!/^image\/(jpeg|png|webp)$/.test(f.type)) { toast('Hanya gambar JPG, PNG atau WEBP.', 'err'); continue; }
      if (f.size > cfg.maxImageMB * 1024 * 1024) { toast(`${f.name} melebihi ${cfg.maxImageMB} MB.`, 'err'); continue; }
      files.push({ file: f, url: URL.createObjectURL(f) });
    }
    e.target.value = ''; renderPreviews();
  });
  $('#img-previews').addEventListener('click', (e) => {
    const b = e.target.closest('[data-rmimg]'); if (!b) return;
    URL.revokeObjectURL(files[+b.dataset.rmimg].url); files.splice(+b.dataset.rmimg, 1); renderPreviews();
  });

  $('#contribution-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const form = e.currentTarget; const err = $('#form-error'); err.hidden = true;
    const req = ['c-title', 'c-bbm', 'c-steps', 'c-control'].filter((id) => !$('#' + id).value.trim());
    if (req.length) { err.textContent = 'Sila lengkapkan semua medan bertanda *.'; err.hidden = false; $('#' + req[0]).focus(); return; }
    const fd = new FormData(form);
    files.forEach((f) => fd.append('images', f.file));
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      const data = await api('/api/submissions', { method: 'POST', body: fd });
      toast(data.message || 'Sumbangan dihantar untuk semakan.');
      form.reset(); files.forEach((f) => URL.revokeObjectURL(f.url)); files = []; renderPreviews(); setPeringkat('rendah'); fillFormSelects();
    } catch (ex) { err.textContent = ex.message; err.hidden = false; }
    finally { btn.disabled = false; }
  });

  function fillFormSelects() {
    $('#c-skill').innerHTML = opts(SKILLS); $('#c-mode').innerHTML = opts(MODES); $('#c-phase').innerHTML = opts(['Langkah Perkembangan', 'Set Induksi', 'Pengukuhan / Penutup']);
    $('#c-duration').value = '15 - 20 Minit';
  }

  async function loadCommunity() {
    const skill = $('#community-skill-filter').value;
    state.community = await api('/api/activities?community=1' + (skill ? '&skill=' + encodeURIComponent(skill) : ''));
    $('#community-feed').innerHTML = state.community.length ? state.community.map((a) => `
      <article class="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5">
        <div class="flex items-center justify-between gap-3">
          <div class="flex items-center gap-2.5"><span class="w-10 h-10 rounded-full bg-nilam-800 text-white font-bold flex items-center justify-center">${esc((a.author.replace(/^Cikgu\s+/i, '')[0] || 'G').toUpperCase())}</span>
          <div><p class="text-sm font-bold text-nilam-900">${esc(a.author)}</p><p class="text-xs text-slate-500">${esc([a.school, a.level].filter(Boolean).join(' • '))}</p></div></div>
          <span class="text-xs font-bold px-2.5 py-1 rounded-md ${skillBadge(a.skill)}">${esc(a.skill)}</span>
        </div>
        <h3 class="font-display font-bold text-nilam-900">${esc(a.title)}</h3>
        <p class="text-sm text-slate-600 leading-relaxed">${esc(a.summary)}</p>
        <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
          <div class="flex gap-1.5"><span class="text-xs bg-slate-100 px-2 py-0.5 rounded-md">${esc(a.mode)}</span><span class="text-xs bg-slate-100 px-2 py-0.5 rounded-md">${esc(a.duration)}</span></div>
          <div class="flex gap-2"><button class="btn btn-ghost !min-h-[40px]" data-like="${esc(a.id)}" aria-label="Suka" aria-pressed="${state.liked.has(a.id)}"><i class="fa-${state.liked.has(a.id) ? 'solid' : 'regular'} fa-heart text-rose-600" aria-hidden="true"></i> <span>${a.likes}</span></button>
          <button class="btn !min-h-[40px] bg-nilam-50 text-nilam-700" data-open="${esc(a.id)}">Lihat Panduan</button></div>
        </div>
      </article>`).join('') : '<p class="text-sm text-slate-500 bg-white border border-slate-200 rounded-2xl p-6 text-center">Belum ada perkongsian bagi kemahiran ini.</p>';
  }
  $('#community-skill-filter').addEventListener('change', loadCommunity);

  // ---------------- Penjana RPH Pintar ----------------
  const pj = { models: [], levels: [], level: '', skill: 'Menulis', model: 'konstruktivisme', sel: new Set(), pak: '', dskp: [] };
  const ALL_LEVELS = [...LEVELS.rendah, ...LEVELS.menengah];
  const SKILL_OF = { 1: 'Mendengar & Bertutur', 2: 'Membaca', 3: 'Menulis', 4: 'Seni Bahasa', 5: 'Tatabahasa' };
  const curModel = () => pj.models.find((m) => m.id === pj.model) || pj.models[0];
  const recSkills = (m) => [...new Set(m.rec.map((r) => SKILL_OF[r[0]]))];

  async function loadDskp() {
    pj.dskp = pj.level ? await api(`/api/dskp?level=${encodeURIComponent(pj.level)}`) : [];
    pj.sel = new Set([...pj.sel].filter((k) => pj.dskp.some((s) => s.sp.some((p) => p.kod === k))));
    renderPenjana();
  }

  function renderPenjana() {
    const m = curModel(); if (!m) return;
    const has = new Set(pj.levels.map((l) => l.level));
    $('#pj-levels').innerHTML = ALL_LEVELS.map((l) => `<button class="pill" data-pjlevel="${esc(l)}" aria-pressed="${pj.level === l}" ${has.has(l) ? '' : 'disabled title="DSKP belum dimuat naik"'}>${esc(l)}</button>`).join('');
    $('#pj-level-note').textContent = has.size ? `DSKP tersedia: ${[...has].join(', ')}. Tahap lain akan aktif selepas admin memuat naik DSKP.` : 'Belum ada DSKP dimuat naik.';
    const rs = recSkills(m);
    $('#pj-skills').innerHTML = SKILLS.map((s) => `<button class="pill" data-pjskill="${esc(s)}" aria-pressed="${pj.skill === s}">${esc(s)}${rs.includes(s) ? ' <span class="text-[10px] font-extrabold text-zamrud-600">★</span>' : ''}</button>`).join('');
    $('#pj-models').innerHTML = pj.models.map((x) => `
      <button class="text-left p-3.5 rounded-xl ${x.id === pj.model ? 'border-2 border-nilam-800 bg-nilam-50' : 'border border-slate-200 bg-white hover:border-slate-300'}" data-pjmodel="${esc(x.id)}" aria-pressed="${x.id === pj.model}">
        <span class="flex justify-between gap-2"><span class="text-sm font-bold text-nilam-900">${esc(x.name)}</span><span class="text-[11px] font-bold text-slate-500">${x.fasa.length} fasa</span></span>
        <span class="block text-xs text-slate-600 mt-1 leading-relaxed">${esc(x.fasa.map((f) => f[0]).join(' → '))}</span>
        <span class="block text-[11px] font-semibold text-zamrud-700 mt-1">Sesuai: ${esc(recSkills(x).join(', '))}</span>
      </button>`).join('');
    const list = pj.dskp.filter((s) => s.skill === pj.skill);
    const anyRec = list.some((s) => m.rec.includes(s.kod));
    $('#pj-norec').hidden = anyRec || !list.length;
    $('#pj-norec').textContent = `Tiada SK disyorkan untuk ${m.name} dalam kemahiran ini. Model ini lebih sesuai untuk: ${rs.join(', ')}.`;
    $('#pj-sel-info').textContent = `${pj.level || '—'} · ${pj.skill} · ${pj.sel.size} SP dipilih`;
    $('#pj-sks').innerHTML = list.length ? list.map((s) => {
      const rec = m.rec.includes(s.kod);
      return `<div class="p-3.5 rounded-xl ${rec ? 'border border-emerald-200 bg-emerald-50/60' : 'border border-slate-200 bg-slate-50'}">
        <div class="flex justify-between gap-2"><p class="text-[13px] leading-relaxed text-nilam-900"><strong>SK ${esc(s.kod)}</strong> ${esc(s.sk)}</p>${rec ? '<span class="flex-shrink-0 h-fit text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">★ Disyorkan</span>' : ''}</div>
        <div class="mt-2 space-y-1.5">${s.sp.map((p) => { const on = pj.sel.has(p.kod); return `
          <label class="flex gap-2.5 items-start p-2 rounded-lg bg-white border ${on ? 'border-nilam-800' : 'border-slate-200'} cursor-pointer">
            <input type="checkbox" class="mt-1 w-4 h-4 accent-nilam-800" data-pjsp="${esc(p.kod)}" ${on ? 'checked' : ''}>
            <span class="text-[13px] leading-relaxed text-slate-700"><strong class="text-nilam-900">${esc(p.kod)}</strong> ${esc(p.teks)}</span></label>`; }).join('')}</div></div>`;
    }).join('') : '<p class="text-sm text-slate-500">Pilih tahap yang mempunyai DSKP untuk melihat senarai SK dan SP.</p>';
    if (!m.pak.some((p) => p[0] === pj.pak)) pj.pak = (m.pak[0] || [''])[0];
    $('#pj-paks').innerHTML = m.pak.map((p) => `<button class="text-left p-3 rounded-xl min-h-[44px] ${p[0] === pj.pak ? 'border-2 border-emas-600 bg-emas-50' : 'border border-slate-200 bg-white'}" data-pjpak="${esc(p[0])}" aria-pressed="${p[0] === pj.pak}"><span class="block text-sm font-bold text-nilam-900">${esc(p[0])}</span><span class="block text-xs text-slate-500">${esc(p[1])}</span></button>`).join('');
    renderOutput();
  }

  function chosenSp() {
    const out = [];
    for (const s of pj.dskp) for (const p of s.sp) if (pj.sel.has(p.kod)) out.push({ kod: p.kod, teks: p.teks, sk: { kod: s.kod, sk: s.sk } });
    return out.sort((a, b) => a.kod.localeCompare(b.kod, undefined, { numeric: true }));
  }
  function rphText() {
    const chosen = chosenSp(); if (!chosen.length) return '';
    return window.RPH.build({ level: pj.level, bil: $('#pj-bil').value, masa: $('#pj-masa').value, topic: $('#pj-topic').value || 'Tajuk Pembelajaran', skill: pj.skill }, curModel(), chosen, pj.pak);
  }
  function renderOutput() {
    const t = rphText();
    $('#pj-output').textContent = t || 'Tandakan sekurang-kurangnya satu SP untuk menjana RPH.';
  }

  $('#tab-penjana').addEventListener('click', (e) => {
    const t = e.target;
    const lv = t.closest('[data-pjlevel]'); if (lv && !lv.disabled) { pj.level = lv.dataset.pjlevel; pj.sel.clear(); return loadDskp(); }
    const sk = t.closest('[data-pjskill]'); if (sk) { pj.skill = sk.dataset.pjskill; return renderPenjana(); }
    const md = t.closest('[data-pjmodel]'); if (md) { pj.model = md.dataset.pjmodel; return renderPenjana(); }
    const pk = t.closest('[data-pjpak]'); if (pk) { pj.pak = pk.dataset.pjpak; return renderPenjana(); }
  });
  $('#pj-sks').addEventListener('change', (e) => {
    const c = e.target.closest('[data-pjsp]'); if (!c) return;
    if (c.checked) pj.sel.add(c.dataset.pjsp); else pj.sel.delete(c.dataset.pjsp);
    renderPenjana();
  });
  $('#pj-pick-rec').addEventListener('click', () => {
    const m = curModel(); let n = 0;
    pj.dskp.filter((s) => s.skill === pj.skill && m.rec.includes(s.kod)).forEach((s) => s.sp.forEach((p) => { if (!pj.sel.has(p.kod)) n++; pj.sel.add(p.kod); }));
    renderPenjana(); toast(n ? `${n} SP disyorkan telah dipilih.` : 'Tiada SP disyorkan dalam kemahiran ini.', n ? 'ok' : 'err');
  });
  $('#pj-clear').addEventListener('click', () => { pj.sel.clear(); renderPenjana(); });
  ['#pj-topic', '#pj-masa', '#pj-bil'].forEach((s) => $(s).addEventListener('input', renderOutput));
  $('#pj-copy').addEventListener('click', async () => {
    const t = rphText(); if (!t) return toast('Pilih sekurang-kurangnya satu SP dahulu.', 'err');
    if (await copy(t)) toast('Draf RPH berjaya disalin! Sedia ditampal ke dokumen anda.');
  });
  $('#pj-download').addEventListener('click', () => {
    const t = rphText(); if (!t) return toast('Pilih sekurang-kurangnya satu SP dahulu.', 'err');
    const html = `<html><head><meta charset="utf-8"></head><body><pre style="font-family:Calibri,Arial;font-size:11pt;white-space:pre-wrap">${esc(t)}</pre></body></html>`;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + html], { type: 'application/msword' }));
    a.download = `RPH-${pj.level.replace(/\s+/g, '')}-${(pj.skill).replace(/\W+/g, '')}.doc`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });

  function renderCabaran() {
    const p = state.content.penjana;
    $('#pj-foot').textContent = p.footnote || '';
    if (!$('#pj-topic').value) $('#pj-topic').value = p.defaultTopic || '';
    const tones = ['bg-nilam-800', 'bg-zamrud-700', 'bg-emas-600', 'bg-purple-700'];
    $('#cabaran').innerHTML = (p.cabaran || []).map((c, i) => `<div class="border border-slate-200 rounded-2xl p-5 bg-slate-50"><div class="flex items-center gap-2.5 mb-2"><span class="w-8 h-8 rounded-lg ${tones[i % 4]} text-white font-extrabold flex items-center justify-center">${i + 1}</span><h3 class="font-bold text-nilam-900">${esc(c.title)}</h3></div><p class="text-sm text-slate-600 leading-relaxed">${esc(c.body)}</p></div>`).join('');
  }

  // ---------------- Mula ----------------
  async function init() {
    try {
      state.content = await api('/api/content');
      state.content.header.tabs = withKenali(state.content.header.tabs);
      const [models, levels] = await Promise.all([api('/api/models'), api('/api/dskp/levels')]);
      pj.models = models; pj.levels = levels;
      if (!models.some((m) => m.id === pj.model) && models[0]) pj.model = models[0].id;
      pj.level = (levels[0] || {}).level || '';
      renderNav(); renderHero(); renderSkillPills(); fillFormSelects(); setPeringkat('rendah'); renderCabaran();
      const f = state.content.form;
      $('#form-title').textContent = f.title; $('#form-sub').textContent = f.subtitle;
      $('#img-hint').textContent = `JPG, PNG atau WEBP, maksimum ${f.maxImages} gambar (${f.maxImageMB} MB setiap satu)`;
      $('#community-skill-filter').innerHTML += opts(SKILLS);
      showTab();
      await Promise.all([loadActivities(), loadCommunity(), loadDskp()]);
      renderKenali();
      state.ready = true; afterShow();
    } catch (e) { toast('Gagal memuatkan portal: ' + e.message, 'err'); }
  }
  init();
})();
