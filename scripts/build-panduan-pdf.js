// Jana panduan bertulis PDF bagi setiap segmen: public/panduan/panduan-<segmen>.pdf
// Teks langkah diambil daripada public/js/tour.js, dan tangkapan skrin diambil daripada portal sebenar (Mod Demo).
//
// Jalankan selepas mengubah panduan atau antara muka (memerlukan Playwright + Chromium, bukan sebahagian daripada build Vercel):
//   node scripts/build-demo.js && node scripts/build-panduan-pdf.js
// Pilihan: PANDUAN_ASSET_DIR=<folder> berisi tailwind.css dan css/ + webfonts/ Font Awesome jika CDN tidak boleh dicapai.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const pub = path.join(root, 'public');
const outDir = path.join(pub, 'panduan');
const assetDir = process.env.PANDUAN_ASSET_DIR || '';
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml' };

// Teks panduan: dikongsi dengan panduan interaktif dalam portal.
function loadGuides() {
  const src = fs.readFileSync(path.join(pub, 'js', 'tour.js'), 'utf8');
  const win = { MP: { esc: (s) => s } };
  const doc = { addEventListener() {} };
  const fn = new Function('window', 'document', 'localStorage', src + '\nreturn window.MP_TOUR;');
  return fn({ ...win, addEventListener() {}, matchMedia: () => ({ matches: false }) }, doc, null).GUIDES;
}

function serve() {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p === '/') p = '/index.html';
    const f = path.join(pub, path.normalize(p));
    if (!f.startsWith(pub) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(0, '127.0.0.1', () => r(srv)));
}

async function useLocalAssets(ctx) {
  if (!assetDir) return;
  const tw = fs.readFileSync(path.join(assetDir, 'tailwind.css'), 'utf8');
  await ctx.route('https://cdn.tailwindcss.com/**', (r) => r.fulfill({ contentType: 'application/javascript', body: 'window.tailwind={};document.head.insertAdjacentHTML("beforeend",' + JSON.stringify('<style>' + tw + '</style>') + ');' }));
  await ctx.route('https://cdnjs.cloudflare.com/ajax/libs/font-awesome/**', (r) => {
    const rel = new URL(r.request().url()).pathname.replace(/^.*\/font-awesome\/[^/]+\//, '');
    const f = path.join(assetDir, rel);
    return fs.existsSync(f) ? r.fulfill({ path: f }) : r.fulfill({ status: 404 });
  });
}

// Tangkap kawasan yang diserlahkan bagi setiap langkah.
async function shoot(page, sel, extra) {
  if (extra) await extra(page);
  const el = sel === 'modal' ? page.locator('#activity-modal [role=dialog]') : page.locator('.tour-target').first();
  await el.scrollIntoViewIfNeeded();
  await page.waitForTimeout(350);
  const box = await el.boundingBox();
  const vp = page.viewportSize();
  const pad = 28;
  const x = Math.max(0, box.x - pad), y = Math.max(0, box.y - pad);
  const clip = { x, y, width: Math.min(vp.width - x, box.width + pad * 2), height: Math.min(vp.height - y, box.height + pad * 2, 760) };
  const buf = await page.screenshot({ clip, type: 'jpeg', quality: 82 });
  return 'data:image/jpeg;base64,' + buf.toString('base64');
}

const EXTRA = {
  // Langkah 4 Direktori: tunjukkan modal panduan dengan butang Salin ke RPH.
  'direktori-3': async (page) => { await page.evaluate(() => document.querySelector('#tour-box').hidden = true); await page.click('#activities-grid [data-open]'); await page.waitForTimeout(400); },
  // Penjana: tandakan SP disyorkan supaya pratonton mempunyai kandungan.
  'penjana-2': async (page) => { await page.evaluate(() => document.querySelector('#pj-pick-rec').click()); await page.waitForTimeout(300); }
};

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function docHtml(g, shots, date) {
  const steps = g.steps.map((s, i) => `
    <section class="step">
      <div class="head"><span class="n">${i + 1}</span><div><h2>${esc(s.title)}</h2><p>${esc(s.body)}</p></div></div>
      <img src="${shots[i]}" alt="Tangkapan skrin langkah ${i + 1}">
    </section>`).join('');
  return `<!doctype html><html lang="ms"><head><meta charset="utf-8"><title>Panduan ${esc(g.name)} | MYPAK-21</title>
  <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Plus+Jakarta+Sans:wght@700;800&display=swap" rel="stylesheet">
  <style>
    @page { size: A4; margin: 16mm 15mm 18mm; }
    body { font-family: Inter, sans-serif; color: #1e293b; margin: 0; font-size: 11pt; line-height: 1.5; }
    .brand { background: linear-gradient(90deg,#172554,#1e3a8a 60%,#047857); color: #fff; border-radius: 12px; padding: 16px 20px; display: flex; justify-content: space-between; align-items: center; }
    .brand b { font-family: 'Plus Jakarta Sans', sans-serif; font-size: 16pt; }
    .brand span { font-size: 9.5pt; color: #dbeafe; }
    h1 { font-family: 'Plus Jakarta Sans', sans-serif; color: #172554; font-size: 22pt; margin: 18px 0 4px; }
    .intro { color: #475569; margin: 0 0 14px; }
    .box { border-radius: 10px; padding: 10px 14px; margin: 0 0 10px; font-size: 10pt; }
    .tip { background: #fffbeb; border: 1px solid #fde68a; } .stuck { background: #eff6ff; border: 1px solid #bfdbfe; }
    .box b { display: block; }
    .step { break-inside: avoid; margin: 18px 0 0; }
    .head { display: flex; gap: 12px; align-items: flex-start; margin-bottom: 8px; }
    .n { flex-shrink: 0; width: 26px; height: 26px; border-radius: 50%; background: #047857; color: #fff; font-weight: 700; display: flex; align-items: center; justify-content: center; }
    .head h2 { margin: 0; font-size: 13pt; color: #172554; } .head p { margin: 2px 0 0; color: #334155; }
    .step img { display: block; max-width: 100%; max-height: 108mm; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; }
    .foot { margin-top: 20px; font-size: 9pt; color: #64748b; border-top: 1px solid #e2e8f0; padding-top: 8px; }
  </style></head><body>
  <div class="brand"><b>MYPAK-21</b><span>Panduan Pengguna Pertama</span></div>
  <h1>${esc(g.name)}</h1>
  <p class="intro">${esc(g.intro)}</p>
  <div class="box tip"><b>Tip</b>${esc(g.tip)}</div>
  <div class="box stuck"><b>Jika tersekat</b>${esc(g.stuck)}</div>
  ${steps}
  <p class="foot">Panduan interaktif yang sama boleh dibuka dalam portal dengan menekan butang ? di pengepala. Dikemas kini ${esc(date)}.</p>
  </body></html>`;
}

(async () => {
  const guides = loadGuides();
  const srv = await serve();
  const base = `http://127.0.0.1:${srv.address().port}/`;
  const browser = await chromium.launch();
  fs.mkdirSync(outDir, { recursive: true });
  const date = new Date().toLocaleDateString('ms-MY', { day: 'numeric', month: 'long', year: 'numeric' });
  try {
    for (const [id, g] of Object.entries(guides)) {
      const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1.5 });
      await useLocalAssets(ctx);
      await ctx.addInitScript(() => { try { localStorage.setItem('mp_seen_kenali', '1'); } catch (e) { /* */ } });
      const page = await ctx.newPage();
      await page.goto(base + '#' + id, { waitUntil: 'networkidle' });
      await page.waitForTimeout(600);
      await page.addStyleTag({ content: '#tour-welcome,#tour-box{visibility:hidden!important} header{position:static!important}' });
      await page.evaluate((t) => window.MP_TOUR.start(t), id);
      const shots = [];
      for (let i = 0; i < g.steps.length; i++) {
        const key = `${id}-${i}`;
        shots.push(await shoot(page, key === 'direktori-3' ? 'modal' : '.tour-target', EXTRA[key]));
        if (i < g.steps.length - 1) await page.evaluate(() => document.querySelector('[data-tour-act="next"]').click());
        await page.waitForTimeout(200);
      }
      await ctx.close();
      const pctx = await browser.newContext();
      const pdfPage = await pctx.newPage();
      await pdfPage.setContent(docHtml(g, shots, date), { waitUntil: 'networkidle' });
      const out = path.join(outDir, `panduan-${id}.pdf`);
      await pdfPage.pdf({ path: out, format: 'A4', printBackground: true, preferCSSPageSize: true });
      await pctx.close();
      console.log('[panduan] ' + path.relative(root, out) + ' (' + Math.round(fs.statSync(out).size / 1024) + ' KB)');
    }
  } finally {
    await browser.close(); srv.close();
  }
})().catch((e) => { console.error(e); process.exit(1); });
