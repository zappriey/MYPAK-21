// Kandungan segmen yang boleh disunting melalui Papan Pemuka Admin.
module.exports = {
  header: {
    name: 'MYPAK-21',
    badge: 'Inovasi PdP',
    subtitle: 'Direktori PAK-21 & Permainan Bahasa Melayu DSKP',
    tabs: [
      { id: 'kenali', label: 'Kenali MYPAK-21', visible: true },
      { id: 'direktori', label: 'Direktori Aktiviti PAK-21', visible: true },
      { id: 'sumbangan', label: 'Sumbangan & Perkongsian Guru', visible: true },
      { id: 'penjana', label: 'Penjana RPH & Panduan PBD', visible: true }
    ]
  },
  hero: {
    badge: 'Solusi Kebuntuan Pedagogi Guru Baharu',
    title: 'Pangkalan Data Aktiviti PAK-21 & Permainan Bahasa Melayu',
    intro: 'Tapis cadangan aktiviti pembelajaran berpusatkan murid yang telah dipetakan terus dengan 5 Kemahiran Bahasa DSKP, lengkap dengan langkah pelaksanaan RPH, pilihan BBM kos rendah, serta tip kawalan kelas yang efektif.',
    stats: [
      { label: 'Jumlah Aktiviti', value: 'auto' },
      { label: 'Pemetaan Kurikulum', value: '5 Kemahiran DSKP' },
      { label: 'Mesra Bajet Sekolah', value: 'Kos Rendah & Digital' },
      { label: 'Sedia Digunakan', value: '1-Klik Salin RPH' }
    ]
  },
  form: {
    title: 'Kongsi Idea PAK-21 Anda',
    subtitle: 'Bantu rakan guru baharu dengan aktiviti kreatif anda',
    maxImages: 3,
    maxImageMB: 5,
    successMessage: 'Terima kasih! Sumbangan anda akan disemak oleh admin sebelum diterbitkan.'
  },
  penjana: {
    defaultTopic: 'Kelestarian Alam Sekitar',
    footnote: '*Draf ini dijana selaras dengan elemen 4K1N (Komunikasi, Kolaboratif, Pemikiran Kritis, Kreativiti & Nilai Murni) KPM.',
    cabaran: [
      { title: 'Mengatasi Kekangan Masa Persediaan', body: 'Gunakan struktur aktiviti berulang yang fleksibel seperti Think-Pair-Share atau Round Table yang hanya memerlukan 10–15 minit tanpa perlu membina bahan baharu setiap hari. Gunakan pemasa visual (timer) di papan putih untuk mengawal tempoh perbincangan kumpulan.' },
      { title: 'Kawalan Kelas Bising & Murid Pasif', body: 'Tetapkan peranan jelas dalam kumpulan (Ketua, Pencatat, Penjaga Masa, Pembentang) dan gunakan Talking Chips supaya setiap ahli wajib bersuara dan tiada murid mendominasi atau bersembang kosong. Gunakan isyarat senyap (contoh: tepukan berirama) sebelum memberi arahan.' },
      { title: 'Alternatif BBM Kos Sifar / Rendah', body: 'PAK-21 tidak semestinya memerlukan gajet mahal atau cetakan berwarna. Manfaatkan papan putih mini berlamina (boleh guna semula dengan pen marker), kertas A4 kitar semula, atau nota lekat (sticky notes) untuk aktiviti Gallery Walk dan Showdown.' },
      { title: 'Mempelbagaikan Variasi Kaedah', body: 'Elakkan kebergantungan kepada pembentangan kumpulan semata-mata. Gabungkan aktiviti pergerakan (Bus Stop), permainan kad bahasa (Fan-N-Pick), dan simulasi watak (Hot Seat) mengikut kesesuaian kemahiran bahasa agar murid sentiasa teruja.' }
    ]
  },
  footer: {
    text: 'Direka khas untuk menyokong guru Bahasa Melayu & guru baharu dalam pelaksanaan PAK-21.'
  }
};
