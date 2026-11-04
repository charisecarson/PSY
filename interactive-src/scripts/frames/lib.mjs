import {createRequire} from 'node:module';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {tmpdir} from 'node:os';
const require = createRequire(import.meta.url);
export const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
export const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
export const WORK = process.env.FRAMES_TMP || tmpdir();
const types = {html: 'text/html; charset=utf-8', css: 'text/css', woff2: 'font/woff2', mp3: 'audio/mpeg', png: 'image/png', js: 'text/javascript'};

// Одна точка входа для интерактива, темы и рабочих файлов: шрифты грузятся с того же источника, иначе браузер их блокирует (CORS) и подставляет запасные.
export async function serve(slug) {
    const roots = {i: ROOT + 'interactives/' + slug + '/', theme: ROOT + 'greendiz-psy/', work: WORK + '/'};
    const server = createServer(async (req, res) => {
        const [, key, ...rest] = decodeURIComponent(new URL(req.url, 'http://x').pathname).split('/');
        const rel = rest.join('/') || 'index.html';
        try {
            if (!roots[key] || rel.includes('..')) throw 0;
            const body = await readFile(roots[key] + rel);
            res.writeHead(200, {'content-type': types[rel.split('.').pop()] || 'application/octet-stream'});
            res.end(body);
        } catch { res.writeHead(404); res.end(); }
    }).listen(0, '127.0.0.1');
    await new Promise(r => server.once('listening', r));
    return {server, origin: 'http://127.0.0.1:' + server.address().port};
}

// Шрифты темы под именами, которые использует собранный интерактив.
export const interactiveFonts = o => {
    const cyr = 'U+0400-045F,U+0490-0491,U+04B0-04B1,U+2116';
    const lat = 'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2074,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD';
    const face = (family, w, file, range) => `@font-face{font-family:'${family}';font-weight:${w};src:url(${o}/theme/fonts/${file}.woff2);unicode-range:${range}}`;
    return [
        face('GDPSY Lora', '400 700', 'lora-normal-400-700-cyrillic', cyr), face('GDPSY Lora', '400 700', 'lora-normal-400-700-latin', lat),
        face('GDPSY Onest', '400 600', 'onest-normal-400-600-cyrillic', cyr), face('GDPSY Onest', '400 600', 'onest-normal-400-600-latin', lat)
    ].join('\n');
};

export async function openInteractive(browser, origin, {width, height, scale}) {
    const ctx = await browser.newContext({viewport: {width, height}, deviceScaleFactor: scale});
    const page = await ctx.newPage();
    page.on('pageerror', e => { throw e; });
    await page.clock.install();
    await page.goto(origin + '/i/index.html');
    await page.addStyleTag({content: interactiveFonts(origin)});
    await page.clock.pauseAt(new Date(Date.now() + 60000));
    await page.evaluate(() => document.fonts.ready);
    return page;
}

// PNG → WebP средствами самого Chromium, без внешних зависимостей.
export async function toWebp(browser, png, quality = .9) {
    const page = await browser.newPage();
    const b64 = await page.evaluate(async ([data, q]) => {
        const img = new Image();
        img.src = 'data:image/png;base64,' + data;
        await img.decode();
        const c = document.createElement('canvas');
        c.width = img.width; c.height = img.height;
        c.getContext('2d').drawImage(img, 0, 0);
        const blob = await new Promise(r => c.toBlob(r, 'image/webp', q));
        const buf = new Uint8Array(await blob.arrayBuffer());
        let s = ''; for (const b of buf) s += String.fromCharCode(b);
        return btoa(s);
    }, [png.toString('base64'), quality]);
    await page.close();
    return Buffer.from(b64, 'base64');
}
