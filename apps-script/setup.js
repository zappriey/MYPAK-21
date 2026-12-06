// ---------- Persediaan (jalankan dari editor Apps Script) ----------

// Langkah 1: pilih fungsi "setup" dan tekan Run. Ia mencipta semua helaian, memasukkan data benih,
// mencipta folder gambar di Drive dan menjana kata laluan admin (lihat Execution log).
function setup() {
  var p = mpProps();
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  if (ss) p.setProperty('SPREADSHEET_ID', ss.getId());
  Object.keys(MP_TABLES).forEach(function (n) { mpSheet(MP_TABLES[n].sheet, MP_TABLES[n].cols); });

  if (mpReadRows('activities').length === 0) {
    var url = p.getProperty('SEED_URL') || MP_DEFAULT_SEED_URL;
    var seed = JSON.parse(UrlFetchApp.fetch(url).getContentText());
    var t = new Date().toISOString().replace('T', ' ').slice(0, 19);
    mpStore('activities', seed.activities.map(function (a) {
      var o = JSON.parse(JSON.stringify(a));
      o.level = o.level || ''; o.images = o.images || []; o.status = 'published'; o.adminNote = ''; o.createdAt = t; o.updatedAt = t;
      return o;
    }));
    mpStore('content', seed.content);
    mpStore('models', seed.models);
    mpStore('dskp', seed.dskp);
    mpStore('sources', seed.sources);
    mpStore('likes', []);
    console.log('Data benih dimasukkan: ' + seed.activities.length + ' aktiviti, ' + seed.models.length + ' model, ' + seed.dskp.length + ' SK DSKP.');
  } else {
    console.log('Helaian "Aktiviti" sudah ada data: data benih tidak dimasukkan semula.');
  }
  var def = ss && ss.getSheetByName('Sheet1');
  if (def && ss.getSheets().length > 1 && def.getLastRow() === 0) ss.deleteSheet(def);

  mpImageFolder();
  if (!p.getProperty('ADMIN_USERNAME')) p.setProperty('ADMIN_USERNAME', 'admin');
  if (!p.getProperty('ADMIN_HASH')) {
    var pw = mpRandomPassword();
    mpSetPassword(pw);
    console.log('AKAUN ADMIN → nama pengguna: ' + p.getProperty('ADMIN_USERNAME') + ' | kata laluan: ' + pw + '  (simpan dan tukar selepas log masuk)');
  } else {
    console.log('Kata laluan admin sudah ditetapkan. Jalankan resetAdminPassword() jika terlupa.');
  }
  console.log('Selesai. Seterusnya: Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone).');
}

// Jika terlupa kata laluan admin: jalankan fungsi ini dan lihat kata laluan baharu dalam Execution log.
function resetAdminPassword() {
  var pw = mpRandomPassword();
  mpSetPassword(pw);
  console.log('Kata laluan admin baharu: ' + pw);
}
