// Panduan pengguna pertama: kad sambutan + panduan langkah demi langkah bagi setiap segmen.
window.MP_TOUR = (() => {
  const GUIDES = {
    direktori: {
      name: 'Direktori Aktiviti PAK-21',
      intro: 'Cari aktiviti PAK-21 yang dipetakan kepada kemahiran DSKP dan salin panduan RPHnya.',
      tip: 'Tekan ikon hati untuk menanda aktiviti yang anda suka. Aktiviti berlabel Komuniti ialah sumbangan rakan guru.',
      stuck: 'Tiada aktiviti dipaparkan? Tekan Set Semula Penapis untuk melihat semua aktiviti semula.',
      steps: [
        { sel: '#skill-pills', title: 'Pilih kemahiran bahasa', body: 'Tekan pil kemahiran DSKP seperti Membaca atau Tatabahasa. Senarai aktiviti ditapis serta-merta.' },
        { sel: '[data-tour="filters"]', title: 'Kecilkan pilihan', body: 'Pilih Mod & Kos Bahan dan Fasa PdP, atau taip kata kunci seperti peribahasa.' },
        { sel: '#activities-grid > article', title: 'Buka panduan aktiviti', body: 'Tekan Lihat Panduan RPH pada kad untuk melihat objektif, BBM, langkah dan cadangan PBD.' },
        { sel: '#activities-grid [data-open]', title: 'Salin ke RPH anda', body: 'Dalam panduan aktiviti, tekan Salin ke RPH dan tampal terus ke templat RPH sekolah anda.' }
      ]
    },
    sumbangan: {
      name: 'Sumbangan & Perkongsian Guru',
      intro: 'Kongsi aktiviti PAK-21 anda sendiri. Setiap sumbangan disemak admin sebelum dipaparkan di Direktori.',
      tip: 'Lihat Perkongsian Komuniti di sebelah borang untuk contoh sumbangan yang jelas dan lengkap.',
      stuck: 'Borang tidak dihantar? Semak medan bertanda * kerana medan itu wajib diisi.',
      steps: [
        { sel: '[data-tour="s-guru"]', title: 'Isi nama dan sekolah', body: 'Kedua-duanya pilihan. Biarkan kosong jika anda mahu berkongsi tanpa nama.' },
        { sel: '[data-tour="s-aktiviti"]', title: 'Terangkan aktiviti', body: 'Tulis tajuk, pilih Sekolah Rendah atau Menengah, tahun atau tingkatan, kemahiran DSKP dan mod.' },
        { sel: '[data-tour="s-bbm"]', title: 'Tambah BBM, gambar dan langkah', body: 'Senaraikan BBM, muat naik hingga 3 gambar contoh, dan tulis satu langkah bagi setiap baris.' },
        { sel: '#contribution-form [type=submit]', title: 'Hantar untuk semakan', body: 'Selepas admin meluluskan, aktiviti anda muncul di Direktori dengan label Komuniti.' }
      ]
    },
    penjana: {
      name: 'Penjana RPH Pintar',
      intro: 'Susun draf RPH format KSSM daripada model pengajaran, SK dan SP DSKP, serta aktiviti PAK-21 pilihan anda.',
      tip: 'Tekan Pilih SP Disyorkan untuk menanda semua SP yang sesuai dengan model pengajaran pilihan anda sekali gus.',
      stuck: 'Butang tingkatan kelabu bermaksud DSKP tahap itu belum dimuat naik. Buat masa ini Tingkatan 4 dan 5 tersedia.',
      steps: [
        { sel: '[data-tour="p-kelas"]', title: 'Isi maklumat kelas', body: 'Pilih tingkatan dan kemahiran fokus, kemudian isi tajuk, masa dan bilangan murid.' },
        { sel: '[data-tour="p-model"]', title: 'Pilih model pengajaran', body: 'Pilih satu daripada model pengajaran. Tanda ★ menunjukkan kemahiran yang paling sesuai dengan model itu.' },
        { sel: '[data-tour="p-sksp"]', title: 'Tandakan SK dan SP', body: 'Tandakan SP yang mahu diajar. SK berlabel Disyorkan sepadan dengan model pilihan anda.' },
        { sel: '[data-tour="p-pak"]', title: 'Pilih aktiviti dan salin RPH', body: 'Pilih aktiviti PAK-21, semak pratonton RPH, kemudian tekan Salin RPH atau Muat Turun .doc.' }
      ]
    },
    admin: {
      name: 'Panel Admin',
      intro: 'Untuk pentadbir portal sahaja. Di sini sumbangan guru disemak dan kandungan setiap segmen dikemas kini.',
      tip: 'Semak sumbangan baharu sekurang-kurangnya seminggu sekali supaya guru tidak menunggu lama.',
      stuck: 'Terlupa kata laluan? Hubungi pentadbir utama portal untuk menetapkan semula akaun anda.',
      steps: [
        { title: 'Log masuk', body: 'Tekan Log Masuk Admin di footer dan masukkan nama pengguna serta kata laluan admin.' },
        { title: 'Semak sumbangan baharu', body: 'Buka setiap sumbangan, sunting jika perlu, kemudian luluskan, minta pembetulan atau tolak.' },
        { title: 'Sunting kandungan segmen', body: 'Ubah teks pengepala, hero, borang, penjana dan footer tanpa menyentuh kod.' },
        { title: 'Urus DSKP dan model', body: 'Import DSKP baharu untuk mengaktifkan tahap lain, dan kemas kini model pengajaran.' }
      ]
    }
  };

  const store = {
    get: (k) => { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { /* storan disekat */ } }
  };
  const seenKey = (id) => 'mp_tour_' + id;
  const esc = (s) => window.MP.esc(s);

  let tour = null; // { id, i, target, lastFocus }
  const box = () => document.getElementById('tour-box');

  function clearTarget() {
    if (tour && tour.target) tour.target.classList.remove('tour-target');
  }

  function render() {
    const g = GUIDES[tour.id]; const st = g.steps[tour.i]; const last = tour.i === g.steps.length - 1;
    clearTarget();
    const el = st.sel ? [...document.querySelectorAll(st.sel)].find((n) => n.offsetParent !== null) : null;
    tour.target = el || null;
    if (el) {
      el.classList.add('tour-target');
      const r = el.getBoundingClientRect();
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (r.top < 90 || r.bottom > window.innerHeight - 260) {
        window.scrollTo({ top: Math.max(0, window.scrollY + r.top - 110), behavior: reduce ? 'auto' : 'smooth' });
      }
    }
    const b = box();
    b.innerHTML = `
      <p class="text-[11px] font-bold uppercase tracking-wider text-emas-400">${esc(g.name)} · Langkah ${tour.i + 1} dari ${g.steps.length}</p>
      <h2 id="tour-title" class="font-display font-extrabold text-lg mt-1">${esc(st.title)}</h2>
      <p class="text-sm text-blue-100 leading-relaxed mt-1">${esc(st.body)}</p>
      <div class="flex items-center gap-2 mt-4">
        <button type="button" data-tour-act="skip" class="min-h-[44px] px-2 text-sm font-semibold text-slate-300 hover:text-white mr-auto">Langkau</button>
        <button type="button" data-tour-act="back" class="btn !min-h-[44px] border border-white/30 text-white text-sm" ${tour.i === 0 ? 'disabled' : ''}>Kembali</button>
        <button type="button" data-tour-act="next" class="btn !min-h-[44px] bg-emas-400 text-nilam-900 text-sm">${last ? 'Selesai' : 'Seterusnya'}</button>
      </div>`;
    b.hidden = false;
    b.querySelector('[data-tour-act="next"]').focus({ preventScroll: true });
  }

  function end() {
    if (!tour) return;
    clearTarget(); store.set(seenKey(tour.id), '1');
    box().hidden = true;
    const f = tour.lastFocus; tour = null;
    if (f && document.contains(f)) f.focus({ preventScroll: true });
  }

  function hideWelcome() { const w = document.getElementById('tour-welcome'); if (w) w.hidden = true; }

  function start(id) {
    if (!GUIDES[id] || !GUIDES[id].steps[0].sel) return;
    hideWelcome();
    if (tour) end();
    tour = { id, i: 0, target: null, lastFocus: document.activeElement };
    render();
  }

  function offerWelcome(id) {
    hideWelcome();
    if (tour || !GUIDES[id] || !GUIDES[id].steps[0].sel || store.get(seenKey(id))) return;
    const w = document.getElementById('tour-welcome');
    w.querySelector('[data-welcome-name]').textContent = GUIDES[id].name;
    w.dataset.tab = id;
    w.hidden = false;
  }

  document.addEventListener('click', (e) => {
    const act = e.target.closest('[data-tour-act]');
    if (act && tour) {
      const g = GUIDES[tour.id];
      if (act.dataset.tourAct === 'next') { if (tour.i < g.steps.length - 1) { tour.i++; render(); } else end(); }
      else if (act.dataset.tourAct === 'back') { if (tour.i > 0) { tour.i--; render(); } }
      else end();
      return;
    }
    const w = e.target.closest('[data-welcome]');
    if (w) {
      const card = document.getElementById('tour-welcome'); const id = card.dataset.tab;
      if (w.dataset.welcome === 'start') start(id);
      else { store.set(seenKey(id), '1'); hideWelcome(); }
    }
  });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && tour) end(); });
  window.addEventListener('hashchange', () => { if (tour) end(); hideWelcome(); });

  return { GUIDES, start, offerWelcome, end, isFirstVisit: () => !store.get('mp_seen_kenali'), markVisited: () => store.set('mp_seen_kenali', '1') };
})();
