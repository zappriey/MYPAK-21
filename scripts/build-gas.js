// Jana apps-script/Code.gs = public/js/handler.js (logik API dikongsi) + apps-script/adapter.js (Google Sheets/Drive).
// Jalankan: npm run build:gas  — kemudian salin kandungan Code.gs ke editor Google Apps Script.
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..');

function buildGas() {
  const handler = fs.readFileSync(path.join(root, 'public', 'js', 'handler.js'), 'utf8')
    .replace(/^if \(typeof module !== 'undefined'.*$/m, '').trimEnd();
  const adapter = fs.readFileSync(path.join(root, 'apps-script', 'adapter.js'), 'utf8').trimEnd();
  return '// FAIL DIJANA — jangan edit terus. Sumber: public/js/handler.js + apps-script/adapter.js (npm run build:gas)\n\n' + handler + '\n\n' + adapter + '\n';
}

if (require.main === module) {
  const out = path.join(root, 'apps-script', 'Code.gs');
  fs.writeFileSync(out, buildGas());
  console.log('[build-gas] ' + path.relative(root, out) + ' dikemas kini');
}
module.exports = { buildGas };
