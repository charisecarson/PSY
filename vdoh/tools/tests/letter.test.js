const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const body = h => h.document.querySelector('#sheetBody');
const chips = h => [...body(h).querySelectorAll('[data-chips] .hint-chip:not(.chip-off)')].map(b => b.textContent.trim());
const letters = h => JSON.parse(h.store.get('vdoh-letters') || '[]');
const animatable = h => {
  h.document.defaultView.Element.prototype.animate = function () { return {}; };
  h.document.defaultView.HTMLTextAreaElement.prototype.setSelectionRange = function () {};
};
const fresh = () => { const h = harness(); animatable(h); return h; };
const toWrite = (h, kind) => {
  h.startPractice('letter');
  h.click(`#sheetBody [data-k="${kind}"]`);
  h.click('#sheetBody [data-next]');
};
const toLine = (h, kind, text = 'One two three') => {
  toWrite(h, kind);
  h.input('#letterField', text);
  h.click('#sheetBody [data-next]');
};
const toFinish = (h, kind, text = 'One two three', line = '') => {
  toLine(h, kind, text);
  if (line) h.input('#lineField', line);
  h.click('#sheetBody [data-next]');
};
const heading = h => body(h).querySelector('h2').textContent.trim();

test('letter: three addressees, no “situation”; the name field only for a person and for someone gone', () => {
  const h = fresh();
  h.startPractice('letter');
  const options = [...body(h).querySelectorAll('[data-k]')].map(b => b.textContent.trim());
  assert.deepEqual(options, ['Человеку', 'Себе в прошлом', 'Тому, кого больше нет']);
  const name = body(h).querySelector('[data-name]');
  assert.ok(name.hasAttribute('hidden'));
  assert.equal(body(h).querySelector('[data-next]').textContent.trim(), 'Написать письмо');
  h.click('#sheetBody [data-k="0"]');
  assert.ok(!name.hasAttribute('hidden'));
  assert.equal(name.querySelector('label').textContent.trim(), 'Кому именно будешь писать?');
  h.click('#sheetBody [data-k="1"]');
  assert.ok(name.hasAttribute('hidden'));
  h.click('#sheetBody [data-k="2"]');
  assert.ok(!name.hasAttribute('hidden'));
});

test('letter: the name goes to the header only for a person or someone gone; for “себе в прошлом” it is ignored', () => {
  const h = fresh();
  h.startPractice('letter');
  h.click('#sheetBody [data-k="0"]');
  h.input('#toField', 'Anna');
  h.click('#sheetBody [data-k="1"]');
  h.click('#sheetBody [data-next]');
  assert.match(body(h).querySelector('.lp-to').textContent, /Кому: себе в прошлом/);
  const g = fresh();
  g.startPractice('letter');
  g.click('#sheetBody [data-k="2"]');
  g.input('#toField', 'Anna');
  g.click('#sheetBody [data-next]');
  assert.match(body(g).querySelector('.lp-to').textContent, /Кому: Anna/);
});

test('letter: three phrases for the chosen addressee, the next ones on request', () => {
  const h = fresh();
  toWrite(h, 2);
  const first = chips(h);
  assert.equal(first.length, 3);
  assert.ok(first.includes('Мне тебя не хватает, когда…'));
  h.click('#sheetBody [data-more-s]');
  const second = chips(h);
  assert.equal(second.length, 3);
  assert.equal(second.filter(x => first.includes(x)).length, 0);
  h.click('#sheetBody [data-s]');
  assert.match(body(h).querySelector('#letterField').value, /\S/);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('letter: the sheet has a header with addressee and date, and the privacy note sits right under it', () => {
  const a = fresh(); toWrite(a, 0);
  const b = fresh(); toWrite(b, 1);
  assert.notDeepEqual(chips(a), chips(b));
  const sheet = body(a).querySelector('.lp');
  assert.ok(sheet.querySelector('.lp-head .lp-date'));
  assert.match(sheet.querySelector('.lp-to').textContent, /Кому: человеку/);
  assert.match(sheet.nextElementSibling.textContent, /остаётся только на этом устройстве/);
  assert.ok(sheet.nextElementSibling.classList.contains('privacy'));
});

test('letter: erasing shows the standard cover and a specific lead, nothing is stored', () => {
  const h = fresh();
  toFinish(h, 0, 'Text');
  h.click('#sheetBody [data-erase]');
  assert.ok(body(h).querySelector('.cover-done'));
  assert.equal(heading(h), 'Готово');
  assert.match(body(h).querySelector('.sh-lead').textContent, /Письмо стёрто/);
  assert.deepEqual([...body(h).querySelectorAll('.rec-list .rec')].map(b => b.dataset.rec), ['voice', 'exhale']);
  assert.equal(body(h).querySelector('[data-more]'), null);
  assert.equal(h.store.get('vdoh-letters'), undefined);
});

test('letter: burning shows a quiet line first and then the final screen with the cover', () => {
  const h = fresh();
  toFinish(h, 1);
  h.click('#sheetBody [data-burn]');
  assert.equal(body(h).querySelector('[data-gone]').textContent, '');
  h.timed();
  assert.match(body(h).querySelector('[data-gone]').textContent, /Письмо сгорело/);
  h.timed();
  assert.equal(heading(h), 'Готово');
  assert.ok(body(h).querySelector('.cover-done'));
  assert.match(body(h).querySelector('.sh-lead').textContent, /сказано/);
  assert.equal(h.store.get('vdoh-letters'), undefined);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('letter: the P. S. burns and is erased together with the letter, nothing is stored', () => {
  const burn = fresh();
  toFinish(burn, 0, 'Secret words', '  Still angry  ');
  burn.click('#sheetBody [data-burn]');
  burn.timed(); burn.timed();
  assert.equal(heading(burn), 'Готово');
  assert.equal(burn.store.get('vdoh-letters'), undefined);
  assert.equal(burn.document.querySelector('#sheetBody .quote-line'), null);
  assert.equal(burn.document.querySelector('#sheetBody [data-mine-letters]'), null);

  const erase = fresh();
  toFinish(erase, 0, 'Secret words', 'Kept line');
  erase.click('#sheetBody [data-erase]');
  assert.equal(erase.store.get('vdoh-letters'), undefined);
  assert.doesNotMatch(body(erase).textContent, /Kept line/);
});

test('letter: saving stores the text together with the line; without a line there is no line field', () => {
  const withLine = fresh();
  toFinish(withLine, 0, 'Letter text', 'My line');
  withLine.click('#sheetBody [data-save]');
  assert.deepEqual(letters(withLine).map(x => [x.text, x.line]), [['Letter text', 'My line']]);
  assert.match(body(withLine).querySelector('.sh-lead').textContent, /сохранено/);

  const plain = fresh();
  toFinish(plain, 0, 'Letter text');
  plain.click('#sheetBody [data-save]');
  const [record] = letters(plain);
  assert.equal(record.text, 'Letter text');
  assert.equal('line' in record, false);
});

test('letter: the P. S. step explains itself, is optional, and the line appears on the sheet under the text', () => {
  const h = fresh();
  toLine(h, 0);
  assert.equal(heading(h), 'P. S. к письму');
  assert.match(body(h).textContent, /Как в конце настоящего письма/);
  assert.match(body(h).textContent, /Письмо сохранишь или сожжёшь, и строка пойдёт вместе с ним/);
  assert.equal(body(h).querySelector('label[for="lineField"]').textContent.trim(), 'Твой постскриптум — по желанию');
  h.click('#sheetBody [data-next]');
  assert.equal(heading(h), 'Что сделать с письмом?');
  assert.equal(body(h).querySelector('#lineField'), null);
  assert.equal(body(h).querySelector('.lp-ps'), null);

  const kept = fresh();
  toFinish(kept, 0, 'One two', 'Kept');
  assert.match(kept.document.querySelector('#sheetBody .lp-ps').textContent, /P\. S\. Kept/);
  kept.click('#sheetBody [data-burn]');
  assert.ok(kept.document.querySelector('#sheetBody [data-acts]').hasAttribute('hidden'));
  assert.ok(kept.document.querySelector('#sheetBody .lp-ps span'));
});

test('letter: going back from the choice returns to the line step and from there to the text', () => {
  const h = fresh();
  toFinish(h, 0, 'Keep this text', 'My line');
  h.history.back(); h.flush();
  assert.equal(heading(h), 'P. S. к письму');
  assert.equal(body(h).querySelector('#lineField').value, 'My line');
  h.click('#sheetBody [data-prev]');
  assert.equal(body(h).querySelector('#letterField').value, 'Keep this text');
});

test('letter: after burning, going back does not bring the text back', () => {
  const h = fresh();
  toFinish(h, 0, 'Secret words');
  h.click('#sheetBody [data-burn]');
  h.timed(); h.timed();
  assert.equal(heading(h), 'Готово');
  h.history.back(); h.flush();
  assert.doesNotMatch(body(h).textContent, /Secret/);
  assert.doesNotMatch(body(h).querySelector('textarea')?.value || '', /Secret/);
  h.history.back(); h.flush();
  assert.doesNotMatch(body(h).textContent, /Secret/);
  assert.doesNotMatch(body(h).querySelector('textarea')?.value || '', /Secret/);
  assert.equal(h.errors.length, 0, String(h.errors));
});

const mine = (list, path = '/moe/saved/letter/') => {
  const h = harness({ url: 'https://vdoh.test' + path, storage: { 'vdoh-letters': JSON.stringify(list) }, initial: true });
  animatable(h);
  return h;
};

test('letter in “Моё”: shown on a sheet; burning removes the letter', () => {
  const h = mine([{ to: 'Mom', text: 'Hello there', t: 1 }]);
  h.document.querySelector('#minePage [data-moe]').click(); h.flush();
  assert.ok(h.document.querySelector('#minePage .paper.lp'));
  h.click('[data-burn]');
  assert.ok(h.document.querySelector('#minePage .paper.burning'));
  h.timed();
  assert.deepEqual(JSON.parse(h.store.get('vdoh-letters')), []);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('letter in “Моё”: a saved letter shows its P. S. on the sheet and burns together with it', () => {
  const h = mine([{ to: 'Mom', text: 'Hello there', line: 'Keep me', t: 1 }]);
  h.document.querySelector('#minePage [data-moe]').click(); h.flush();
  assert.match(h.document.querySelector('#minePage .lp-ps').textContent, /P\. S\. Keep me/);
  h.click('[data-burn]');
  assert.ok(h.document.querySelector('#minePage .paper.burning'));
  h.timed();
  assert.deepEqual(JSON.parse(h.store.get('vdoh-letters')), []);
  assert.equal(h.errors.length, 0, String(h.errors));
});

test('letter: after saving, the link to “Моё” opens the list and deleting a letter returns to that list', async () => {
  const h = fresh();
  toFinish(h, 1, 'Saved text');
  h.click('#sheetBody [data-save]');
  h.click('#sheetBody [data-mine-letters]');
  assert.equal(h.context.location.pathname, '/moe/saved/letter/');
  h.document.querySelector('#minePage [data-moe]').click(); h.flush();
  assert.match(h.context.location.pathname, /^\/moe\/saved\/letter\/.+\//);
  h.click('[data-delete]');
  await h.answer(true);
  assert.equal(h.context.location.pathname, '/moe/saved/letter/');
  assert.deepEqual(JSON.parse(h.store.get('vdoh-letters')), []);
  assert.equal(h.errors.length, 0, String(h.errors));
});
