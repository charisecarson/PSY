const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

test('all 50 practices start, render, return to description and clean up without errors', () => {
  const h = harness();
  for (const p of h.context.appTest.practices) {
    h.startPractice(p.id); h.frame();
    assert.equal(h.errors.length, 0, p.title + ': ' + h.errors);
    const back = h.document.querySelector('[data-practice-back]');
    assert(back, p.title);
    assert(back.parentElement.classList.contains('practice-back-row'), p.title);
    assert.equal(back.parentElement, back.closest('.screen').lastElementChild, p.title);
    assert.equal(back.parentElement.children.length, 2, p.title);
    assert.equal(back.closest('.bp-controls, .run-controls, .sh-actions'), null, p.title);
    h.click('[data-practice-back]'); h.frame();
    assert(h.document.querySelector('[data-intro-fav]'), p.title);
    h.context.appTest.closeSheet(null, true); h.flush();
  }
});

test('focus session starts, retains its task on Back and stops its timer', () => {
  const h = harness(); h.context.appTest.openPractice('focus', { start: true }); h.flush();
  h.input('#fTask', 'Test task'); h.click('#sheetBody [data-go]'); h.frame();
  assert(h.document.querySelector('[data-time]'));
  h.click('[data-practice-back]');
  assert.equal(h.document.querySelector('#fTask').value, 'Test task');
  const html = h.document.querySelector('#sheetBody').innerHTML;
  for (let i = 0; i < 4; i++) h.frame();
  assert.equal(h.document.querySelector('#sheetBody').innerHTML, html);
});

test('flow keeps multiline and unfinished field input when returning', () => {
  const h = harness(), p = h.context.appTest.practices.find(p => p.slug === 'razbor-mysli');
  h.context.appTest.openPractice(p.id, { start: true }); h.flush();
  h.input('#ff0', 'First\nSecond'); h.click('#sheetBody [data-next]');
  h.input('#ff1', 'Unfinished thought'); h.click('[data-practice-back]');
  assert.equal(h.document.querySelector('#ff0').value, 'First\nSecond');
  h.click('#sheetBody [data-next]');
  assert.equal(h.document.querySelector('#ff1').value, 'Unfinished thought');
});

test('breath Back is below the player controls and its detached timer stops', () => {
  const h = harness(); h.context.appTest.openPractice('exhale', { start: true }); h.flush(); h.frame();
  assert(h.document.querySelector('[data-practice-back]').parentElement.classList.contains('practice-back-row'));
  const player = h.document.querySelector('#sheetBody .bp'), before = player.outerHTML;
  h.click('[data-practice-back]');
  for (let i = 0; i < 5; i++) h.frame();
  assert.equal(player.outerHTML, before);
});

test('intro favourite toggles twice and preserves another saved practice', () => {
  const h = harness(); h.context.appTest.openPractice('sigh'); h.flush(); h.click('[data-intro-fav]');
  h.context.appTest.openPractice('exhale'); h.flush(); h.click('[data-intro-fav]');
  assert.equal(h.document.querySelector('[data-intro-fav]').getAttribute('aria-pressed'), 'true');
  h.click('[data-intro-fav]');
  assert.equal(h.document.querySelector('[data-intro-fav]').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(JSON.parse(h.store.get('vdoh-fav')), ['sigh']);
});

test('returning from a flow timer cancels the detached animation and allows one restart', () => {
  const h = harness(), p = h.context.appTest.practices.find(p => p.id === 'heavy');
  assert(p); h.context.appTest.openPractice(p.id, { start: true }); h.flush();
  h.click('#sheetBody [data-next]'); h.frame();
  const timer = h.document.querySelector('.mini-ring').parentElement, before = timer.outerHTML;
  h.click('[data-practice-back]');
  for (let i = 0; i < 4; i++) h.frame();
  assert.equal(timer.outerHTML, before);
  h.click('#sheetBody [data-next]'); h.frame();
  assert.equal(h.document.querySelectorAll('.mini-ring').length, 1);
  assert.equal(h.errors.length, 0);
});

test('return from a delayed choice cancels the pending transition', () => {
  const h = harness(), p = h.context.appTest.practices.find(p => p.slug === 'kompas-viny');
  h.context.appTest.openPractice(p.id, { start: true }); h.flush(); h.click('#sheetBody [data-next]');
  h.click('#sheetBody [data-a="0"]'); h.click('[data-practice-back]'); h.timed();
  assert(h.document.querySelector('#guiltField'));
});

test('all 26 flow practices can complete a representative route', () => {
  const h = harness();
  for (const p of h.context.appTest.practices.filter(p => p.type === 'flow')) {
    h.startPractice(p.id);
    let complete = false;
    for (let step = 0; step < 60; step++) {
      const body = h.document.querySelector('#sheetBody');
      if (body.querySelector('[data-again]') && body.querySelector('[data-fav]')) { complete = true; break; }
      for (const field of body.querySelectorAll('input.field, textarea.field')) {
        if (!field.closest('[hidden]') && !field.value) h.input(field, field.type === 'number' ? '5' : 'Test ' + field.id);
      }
      for (const r of body.querySelectorAll('.sl-in')) if (r.closest('.sl.unset')) h.input(r, '5');
      const available = selector => [...body.querySelectorAll(selector)].find(b => !b.disabled && !b.closest('[hidden]'));
      const next = available('[data-next], [data-done]');
      if (next) next.click();
      else {
        const choice = available('.opt');
        assert(choice, p.title + ': no next action'); choice.click();
      }
      h.flush(); h.timed(); h.frame();
      assert.equal(h.errors.length, 0, p.title + ': ' + h.errors);
    }
    assert(complete, p.title + ': did not finish');
    h.context.appTest.closeSheet(null, true); h.flush();
  }
});

test('returning preserves list positions and unfinished pros/cons', () => {
  const h = harness(); h.context.appTest.openPractice('problem', { start: true }); h.flush();
  h.input('#ff0', 'Problem'); h.click('#sheetBody [data-next]');
  h.input('[data-l="0"]', 'First'); h.input('[data-l="2"]', 'Third');
  h.click('#sheetBody [data-next]');
  h.input('[data-p="0"]', 'Unfinished advantage'); h.click('[data-practice-back]');
  assert.equal(h.document.querySelector('[data-l="1"]').value, '');
  assert.equal(h.document.querySelector('[data-l="2"]').value, 'Third');
  h.click('#sheetBody [data-next]');
  assert.equal(h.document.querySelector('[data-p="0"]').value, 'Unfinished advantage');
});

test('returning preserves a multiple choice before Next', () => {
  const h = harness(); h.context.appTest.openPractice('thought', { start: true }); h.flush();
  h.input('#ff0', 'Situation'); h.click('#sheetBody [data-next]');
  h.input('#ff1', 'Thought'); h.click('#sheetBody [data-next]');
  h.input('#ff2', 'Fear'); h.click('#sheetBody [data-next]');
  h.scale(5);
  h.click('#sheetBody [data-o="0"]'); h.click('[data-practice-back]');
  h.scale(5);
  assert.equal(h.document.querySelector('[data-o="0"]').getAttribute('aria-pressed'), 'true');
});

test('returning preserves custom choice input before committing it', () => {
  const h = harness(); h.context.appTest.openPractice('stopframe', { start: true }); h.flush();
  h.click('#sheetBody [data-next]'); h.click('#sheetBody [data-own]');
  h.input('#own1', 'My own step'); h.click('[data-practice-back]'); h.click('#sheetBody [data-next]');
  assert.equal(h.document.querySelector('#own1').value, 'My own step');
  assert.equal(h.document.querySelector('[data-own-row]').hidden, false);
});

test('return from support reading restores the previous input', () => {
  const h = harness(); h.context.appTest.openPractice('voice', { start: true }); h.flush();
  h.input('#criticField', 'Critical thought'); h.input('#sheetBody .sl-in', '5'); h.click('#sheetBody [data-next]');
  for (let i = 0; i < 3; i++) h.click('#sheetBody [data-next]');
  h.input('#friendField', 'Support\nSecond line'); h.click('#sheetBody [data-next]');
  h.click('[data-practice-back]'); h.timed();
  assert.equal(h.document.querySelector('#friendField').value, 'Support\nSecond line');
});

test('returning in body reconnection restores the previous step and keeps one pulse', () => {
  const h = harness(); h.context.appTest.openPractice('ret', { start: true }); h.flush();
  h.click('#sheetBody [data-next]'); h.click('#sheetBody [data-next]'); h.click('[data-practice-back]');
  assert.equal(h.document.querySelector('.run-title').textContent, 'Согрей ладони');
  const before = h.timers.size; h.click('#sheetBody [data-next]');
  assert.equal(h.timers.size, before);
});

test('global sound controls cocoon noise and Back stops it without later resuming', () => {
  const h = harness(); let started = 0, stopped = 0; const scheduled = [];
  h.context.AudioKit.ensure = () => ({ sampleRate: 8, currentTime: 0, destination: {}, state: 'running',
    createBuffer: (_, n) => ({ getChannelData: () => new Float32Array(n) }),
    createBufferSource: () => ({ connect() {}, start() { started++; }, stop(at) { if (at === undefined) stopped++; else scheduled.push(at); } }),
    createGain: () => ({ connect() {}, gain: { value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {} } }) });
  h.context.appTest.openPractice('cocoon', { start: true }); h.flush(); h.click('#sheetBody [data-next]');
  h.click('#sheetBody [data-play]'); assert.equal(started, 1);
  assert.equal(scheduled[0], 600.05);
  h.click('#globalSound'); assert.equal(stopped, 1);
  h.click('#globalSound'); assert.equal(started, 2);
  h.click('[data-practice-back]'); assert.equal(stopped, 2);
  h.click('#globalSound'); h.click('#globalSound');
  assert.equal(started, 2);
});

test('direct-page launch opens the practice before waiting for animation frames', () => {
  const h = harness(); h.document.documentElement.dataset.appLaunching = '1';
  h.context.appTest.openPractice('thought', { start: true }); h.flush();
  assert.equal(h.document.querySelector('#sheet').classList.contains('open'), true);
  assert(h.document.querySelector('[data-practice-back]'));
});



