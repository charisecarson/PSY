const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const parts = (h, root = '#heroPlayer') => ({
  view: h.document.querySelector(`${root} [data-v="lungs"]`),
  fills: [...h.document.querySelectorAll(`${root} .bp-lung-fill-level`)],
  lungs: [...h.document.querySelectorAll(`${root} .bp-lung`)],
  airway: h.document.querySelector(`${root} .bp-airway`)
});

test('inhale fills both lungs downward and expands them; exhale reverses both', () => {
  const h = harness({ storage: { 'vdoh-viz': 'lungs' } });
  const p = parts(h), center = p.airway.outerHTML;
  let previous = null, previousPhase = null, min = Infinity, max = 0;
  for (let i = 0; i < 450; i++) {
    h.frame();
    const phase = h.document.querySelector('#heroPlayer .bp-phase').textContent;
    const height = Number(p.fills[0].getAttribute('height'));
    assert.equal(p.fills[0].getAttribute('y'), '58');
    assert.equal(p.fills[1].getAttribute('height'), p.fills[0].getAttribute('height'));
    assert.equal(p.lungs[0].getAttribute('transform'), p.lungs[1].getAttribute('transform'));
    assert.equal(p.airway.outerHTML, center);
    assert.equal(p.airway.parentElement.getAttribute('transform'), null);
    const scale = p.lungs[0].getAttribute('transform').match(/scale\((\d+\.\d+) (\d+\.\d+)\)/).slice(1).map(Number);
    assert(Math.abs(scale[0] - (1 + height / 146 * .22)) < .0001);
    assert(Math.abs(scale[1] - (1 + height / 146 * .10)) < .0001);
    if (phase === previousPhase && previous !== null) {
      if (phase === 'Вдох носом') assert(height >= previous);
      if (phase === 'Выдох ртом') assert(height <= previous);
    }
    if (phase === 'Вдох носом' || phase === 'Выдох ртом') { min = Math.min(min, height); max = Math.max(max, height); }
    previous = height; previousPhase = phase;
  }
  assert(min < .1);
  assert(max > 145.9);
  assert.equal(h.errors.length, 0);
});

test('pause keeps the breath clock still while lungs settle; resuming and view changes work', () => {
  const h = harness({ storage: { 'vdoh-viz': 'lungs' } });
  for (let i = 0; i < 85; i++) h.frame();
  h.click('#heroPlayer [data-play]');
  const p = parts(h), center = p.airway.outerHTML;
  const marker = h.document.querySelector('#heroPlayer .bp-wave-dot').getAttribute('cx');
  for (let i = 0; i < 150; i++) h.frame();
  assert.equal(h.document.querySelector('#heroPlayer .bp-wave-dot').getAttribute('cx'), marker);
  assert(Math.abs(Number(p.fills[0].getAttribute('height')) - 43.8) < .02);
  assert.equal(p.airway.outerHTML, center);
  const settled = p.fills[0].getAttribute('height');
  h.click('#heroPlayer [data-play]'); h.frame();
  assert.notEqual(p.fills[0].getAttribute('height'), settled);
  const height = p.fills[0].getAttribute('height');
  h.click('#heroPlayer [data-set]');
  for (const view of ['circle', 'wave', 'dandelion', 'lungs']) h.click(`[data-z="${view}"]`);
  assert.equal(p.fills[0].getAttribute('height'), height);
  assert.equal(p.view.hasAttribute('hidden'), false);
  assert.equal(h.errors.length, 0);
});

test('hero and all four cards use mirrored lungs, fixed airways and distinct fill clips', () => {
  const h = harness({ storage: { 'vdoh-viz': 'lungs' } });
  for (const id of ['exhale', 'box', 'sigh', 'relax']) {
    h.context.appTest.openPractice(id, { start: true }); h.flush();
    const p = parts(h, '#sheetBody');
    assert.equal(p.view.hasAttribute('hidden'), false);
    assert.equal(p.lungs.length, 2);
    assert.equal(p.lungs[1].parentElement.getAttribute('transform'), 'translate(240 0) scale(-1 1)');
    assert.equal(p.lungs[0].querySelector('.bp-lung-bg').getAttribute('d'), p.lungs[1].querySelector('.bp-lung-bg').getAttribute('d'));
    const center = p.airway.outerHTML;
    const clips = [...h.document.querySelectorAll('[id^="bpf"]')].map(x => x.id);
    assert.equal(clips.length, 4);
    assert.equal(new Set(clips).size, clips.length);
    for (let i = 0; i < 420; i++) h.frame();
    assert.equal(p.airway.outerHTML, center);
    assert.equal(p.airway.parentElement.getAttribute('transform'), null);
    assert(Number(p.fills[0].getAttribute('height')) >= 0);
    assert.equal(p.fills[0].getAttribute('height'), p.fills[1].getAttribute('height'));
    h.context.appTest.closeSheet(null, true); h.flush();
  }
  assert.equal(h.errors.length, 0);
});
