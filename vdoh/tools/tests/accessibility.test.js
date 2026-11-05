const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const harness = require('./helpers/app-dom.cjs');

const css = fs.readFileSync(__dirname + '/../../css/style.css', 'utf8');

test('body figure inside a timed step has no button-only attributes left on its zones', () => {
  const h = harness();
  h.startPractice('heavy');
  const body = h.document.querySelector('#sheetBody');
  for (let i = 0; i < 8 && !body.querySelector('.fig-flow .zone'); i++) h.click('#sheetBody [data-next]');
  const zones = [...body.querySelectorAll('.fig-flow .zone')];
  assert(zones.length > 0, 'no figure step found');
  for (const z of zones) for (const a of ['role', 'tabindex', 'aria-label']) assert(!z.hasAttribute(a), a);
});

test('placeholders keep full text colour and dimmed night controls stay readable', () => {
  const placeholder = css.match(/\.field::placeholder\s*\{([^}]*)\}/)[1];
  assert.doesNotMatch(placeholder, /opacity:\s*0?\.\d/);
  const dim = css.match(/\.shuf-foot \.run-controls\s*\{\s*opacity:\s*([\d.]+)/);
  assert(dim && +dim[1] >= .6, String(dim));
});
