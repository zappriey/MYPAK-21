// Jana apps-script/Code.gs = public/js/handler.js (logik API dikongsi) + apps-script/adapter.js (Google Sheets/Drive).
// Jalankan: npm run build:gas  — kemudian salin kandungan Code.gs ke editor Google Apps Script.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

function buildGas() {
  const handler = fs.readFileSync(path.join(root, 'public', 'js', 'handler.js'), 'utf8')
    .replace(/^if \(typeof module !== 'undefined'.*$/m, '').trimEnd();
  const read = (f) => fs.readFileSync(path.join(root, 'apps-script', f), 'utf8').trimEnd();
  // setup() diletakkan paling atas supaya ia menjadi fungsi lalai dalam senarai "Run" editor Apps Script.
  return '// FAIL DIJANA — jangan edit terus. Sumber: apps-script/setup.js + public/js/handler.js + apps-script/adapter.js (npm run build:gas)\n' +
    '// CARA GUNA: pilih fungsi "setup" dalam senarai lungsur di atas, kemudian tekan Run.\n\n' +
    read('setup.js') + '\n\n' + handler + '\n\n' + read('adapter.js') + '\n';
}

if (require.main === module) {
  const out = path.join(root, 'apps-script', 'Code.gs');
  fs.writeFileSync(out, buildGas());
  console.log('[build-gas] ' + path.relative(root, out) + ' dikemas kini');
}
module.exports = { buildGas };
