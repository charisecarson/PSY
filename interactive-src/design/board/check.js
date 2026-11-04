const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const fonts = path.resolve(__dirname, '../../../greendiz-psy/fonts') + '/';
const face = (family, file, range, weight) => `@font-face{font-family:${family};src:url(file://${fonts}${file});font-weight:${weight};unicode-range:${range}}`;
const CYR = 'U+0301,U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116';
const LAT = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
const css = [
  face('Onest', 'onest-normal-400-600-cyrillic.woff2', CYR, '400 600'), face('Onest', 'onest-normal-400-600-latin.woff2', LAT, '400 600'),
  face('Lora', 'lora-normal-400-700-cyrillic.woff2', CYR, '400 700'), face('Lora', 'lora-normal-400-700-latin.woff2', LAT, '400 700'),
].join('');
(async () => {
  const html = fs.readFileSync(path.join(__dirname, 'out/board.html'), 'utf8').replace(/<link[^>]*googleapis[^>]*>/g, '');
  const shots = process.argv.includes('--shots');
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1500, height: 900 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  await page.setContent(`<!doctype html><html lang="ru"><head><meta charset="utf-8"><style>${css}</style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await page.click('.ui-seg button:text-is("Десктоп")');
  for (const frame of ['Упражнение', 'Квиз', 'Практика', 'Холст', 'Старты', 'Компоненты']) {
    await page.click(`.ui-seg button:text-is("${frame}")`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(250);
    const rows = await page.evaluate(() => [...document.querySelectorAll('.ui-row')].map(r => r.querySelector('h2').textContent + ': ' + ([...r.querySelectorAll('.ui-warn')].map(w => w.textContent).join(',') || 'ok')));
    console.log(frame, rows.join(' | '));
    if (shots) await page.locator('#grid').screenshot({ path: path.join(__dirname, 'out', `shot-${frame}.png`) });
  }
  console.log(errors.join('\n') || 'no errors');
  await browser.close();
})();
