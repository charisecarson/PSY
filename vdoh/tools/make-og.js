const fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm');
const { chromium } = require('playwright');
const root = path.resolve(__dirname, '..');
const ctx = { window: {}, console }; vm.createContext(ctx);
vm.runInContext(fs.readFileSync(path.join(root, 'js/data.js'), 'utf8') + '\nthis.P=PRACTICES;this.G=GLYPH;this.D=DO;', ctx);
const [id, out] = [process.argv[2], process.argv[3]];
const p = ctx.P.find(x => x.id === id) || ctx.P.find(x => x.slug === id);
if (!p) throw new Error('practice not found: ' + id);
const kind = (ctx.D.find(([k]) => k === p.kind) || [])[1] || '';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const font = (family, weight, file, style = 'normal') => `@font-face{font-family:'${family}';font-weight:${weight};font-style:${style};src:url(file://${path.join(root, 'fonts', file)}) format('woff2')}`;
const glyph = ctx.G[p.id].replace(/class="dot"/g, 'class="dot" fill="#fff" stroke="none"');
const html = `<!doctype html><meta charset="utf-8"><style>
${font('Lora', 500, 'lora-cyrillic-500-normal.woff2')}${font('Lora', 500, 'lora-latin-500-normal.woff2')}${font('Onest', 500, 'onest-cyrillic-500-normal.woff2')}${font('Onest', 500, 'onest-latin-500-normal.woff2')}${font('Caveat', 500, 'caveat-cyrillic-500-normal.woff2')}${font('Caveat', 500, 'caveat-latin-500-normal.woff2')}
*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#F4EFE6;position:relative;overflow:hidden;font-family:Onest}
.right{position:absolute;right:0;top:0;width:470px;height:630px;background:#2B44D6;display:grid;place-items:center}
.right svg{width:286px;height:286px;fill:none;stroke:#fff;stroke-width:1.2;stroke-linecap:round;stroke-linejoin:round;margin-top:2px}
.logo{position:absolute;left:75px;top:66px;display:flex;align-items:center;gap:16px;font:500 36px Lora;color:#1B1B1B}
.mark{width:40px;height:40px;border:2px dashed #1B1B1B;border-radius:50%;display:grid;place-items:center}.mark i{width:18px;height:18px;border-radius:50%;background:#2B44D6}
.t{position:absolute;left:72px;right:530px;bottom:60px}
.k{font:500 38px Caveat;color:#2B44D6;margin-bottom:6px}
h1{font:500 84px/1.05 Lora;color:#1B1B1B;letter-spacing:-.01em}
p{font:500 25px/1.45 Onest;color:#5E5950;margin-top:20px}
</style><div class="logo"><span class="mark"><i></i></span>Вдох</div>
<div class="t"><div class="k">${esc(kind)}</div><h1>${esc(p.title)}</h1><p>${esc(p.desc)}</p></div>
<div class="right"><svg viewBox="0 0 56 56">${glyph}</svg></div>`;
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 1200, height: 630 } });
  const file = path.join(os.tmpdir(), 'vdoh-og-' + p.id + '.html'); fs.writeFileSync(file, html); await pg.goto('file://' + file); await pg.evaluate(() => document.fonts.ready); await pg.waitForTimeout(300);
  await pg.screenshot({ path: out }); await b.close();
})();
