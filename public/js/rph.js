// Penjana teks RPH mengikut Format RPH KSSM (Bengkel Format dan Model RPH)
window.RPH = (() => {
  const lc = (t) => t.charAt(0).toLowerCase() + t.slice(1).replace(/\.$/, '');

  function objektif(sp) {
    return lc(sp.teks) + ' berdasarkan bahan rangsangan yang diberikan, sekurang-kurangnya 3 daripada 5 item dengan betul.';
  }

  // info: { level, bil, masa, tarikh, topic, skill }, model: {name, fasa}, chosen: [{kod, teks, sk:{kod, sk}}], pak: nama aktiviti
  function build(info, model, chosen, pak) {
    const skUsed = [];
    chosen.forEach((c) => { if (!skUsed.find((x) => x.kod === c.sk.kod)) skUsed.push(c.sk); });
    const L = [];
    L.push('RANCANGAN PENGAJARAN HARIAN (RPH) BAHASA MELAYU KSSM');
    L.push('====================================================');
    L.push('A. MAKLUMAT UMUM');
    L.push('Kelas / Tahap  : ' + info.level + (info.bil ? ' (' + info.bil + ')' : ''));
    L.push('Tarikh / Masa  : ' + (info.tarikh || '____________') + ' / ' + (info.masa || '____'));
    L.push('Tema / Tajuk   : ' + info.topic);
    L.push('');
    L.push('B. MAKLUMAT KHUSUS (PdP)');
    L.push('1. Fokus Kemahiran : ' + info.skill);
    L.push('2. Standard Kandungan :');
    skUsed.forEach((k) => L.push('   ' + k.kod + ' ' + k.sk));
    L.push('   Standard Pembelajaran :');
    chosen.forEach((c) => L.push('   ' + c.kod + ' ' + c.teks));
    L.push('3. Objektif : Pada akhir PdP, murid dapat:');
    chosen.forEach((c, i) => L.push('   (' + String.fromCharCode(97 + i) + ') ' + objektif(c)));
    L.push('4. Elemen Merentas Kurikulum : Nilai murni, kreativiti dan inovasi, KBAT.');
    L.push('5. Pentaksiran : Pemerhatian guru, penilaian rakan sebaya dan lembaran kerja (PBD).');
    L.push('6. BBM : Bahan rangsangan, kertas sebak, pen penanda, slaid.');
    L.push('7. Pengetahuan Sedia Ada : Murid pernah ____________ (nyatakan secara spesifik).');
    L.push('8. Aktiviti PAK-21 : ' + pak);
    L.push('9. Model Pengajaran : ' + model.name);
    L.push('10. Kemahiran Insaniah : Kemahiran komunikasi; kerja berpasukan.');
    L.push('');
    L.push('C. RANGKA PELAKSANAAN PdP');
    L.push('Induksi Set (5 minit)');
    L.push('   Guru menarik perhatian murid dengan rangsangan berkaitan "' + info.topic + '".');
    const pakAt = Math.min(2, model.fasa.length - 1);
    model.fasa.forEach((f, i) => {
      L.push('Fasa ' + (i + 1) + ': ' + f[0]);
      L.push('   ' + f[1] + (i === pakAt ? ' Aktiviti ' + pak + ' dilaksanakan.' : ''));
    });
    L.push('Penilaian (PBD)');
    L.push('   Guru menilai pencapaian SP ' + chosen.map((c) => c.kod).join(', ') + ' (TP1–TP6) melalui penilaian kendiri, rakan sebaya dan guru.');
    L.push('Penutup');
    L.push('   Kognitif: murid merumus isi pelajaran. Sosial: penerapan nilai murni.');
    L.push('');
    L.push('D. REFLEKSI');
    L.push('   Kekuatan: ________');
    L.push('   Kelemahan: ________');
    L.push('   Cadangan penambahbaikan: ________');
    return L.join('\n');
  }

  return { build, objektif };
})();
