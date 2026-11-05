const test = require('node:test');
const assert = require('node:assert/strict');
const harness = require('./helpers/app-dom.cjs');

const back = h => { h.history.back(); h.flush(); };
const forward = h => { h.history.forward(); h.flush(); };

test('system Back visits exercise steps, description and origin; Forward retains drafts', () => {
  const h = harness(); h.context.appTest.openPractice('dump'); h.flush();
  h.click('#sheetBody [data-go]');
  h.input('#dumpField', 'First thought\nSecond thought'); h.click('#sheetBody [data-next]');
  assert(h.document.querySelector('#sheetBody .sl-in'));
  back(h);
  assert.equal(h.context.location.pathname, '/p/vygruzit-mysli/');
  assert.equal(h.document.querySelector('#dumpField').value, 'First thought\nSecond thought');
  forward(h); assert(h.document.querySelector('#sheetBody .sl-in'));
  h.click('#sheetBody [data-skip]'); assert.equal(h.document.querySelector('.q-text').textContent, 'First thought');
  back(h); back(h); back(h); assert(h.document.querySelector('[data-intro-fav]'));
  back(h); assert.equal(h.context.location.pathname, '/');
  forward(h); assert(h.document.querySelector('[data-intro-fav]'));
});

test('all practices return from first running screen to description through real history', () => {
  const h = harness();
  for (const p of h.context.appTest.practices) {
    h.context.appTest.openPractice(p.id, { start: true }); h.flush(); h.frame();
    back(h); assert(h.document.querySelector('[data-intro-fav]'), p.id);
    h.context.appTest.closeSheet(); h.flush();
    assert.equal(h.context.location.pathname, '/', p.id);
  }
  assert.deepEqual(h.errors, []);
});

test('history restores unfinished fields and branches in flow practices', () => {
  const h = harness(); h.context.appTest.openPractice('thought', { start: true }); h.flush();
  h.input('#ff0', 'Situation\nSecond line'); h.click('#sheetBody [data-next]');
  h.input('#ff1', 'Unfinished'); back(h);
  assert.equal(h.document.querySelector('#ff0').value, 'Situation\nSecond line');
  forward(h); assert.equal(h.document.querySelector('#ff1').value, 'Unfinished');
  back(h); const length = h.stack.length; h.click('#sheetBody [data-next]');
  assert.equal(h.stack.length, length);
  assert.equal(h.document.querySelector('#ff1').value, 'Unfinished');
});

test('system Back cancels active timers and Forward restarts only the restored step', () => {
  const h = harness(); h.context.appTest.openPractice('focus', { start: true }); h.flush();
  h.input('#fTask', 'Task'); h.click('#sheetBody [data-go]'); h.timed();
  const detached = h.document.querySelector('.fscene'); back(h);
  assert.equal(h.document.querySelector('#fTask').value, 'Task');
  const old = detached.outerHTML; for (let i = 0; i < 4; i++) h.timed();
  assert.equal(detached.outerHTML, old);
  forward(h); h.timed(); assert(h.document.querySelector('[data-time]'));
  assert.equal(h.document.querySelectorAll('.fscene').length, 1);
});

test('system Back cancels a delayed answer without leaving the exercise', () => {
  const h = harness(), p = h.context.appTest.practices.find(p => p.slug === 'kompas-viny');
  h.context.appTest.openPractice(p.id, { start: true }); h.flush();
  h.click('#sheetBody [data-next]'); h.click('#sheetBody [data-a="0"]'); back(h); h.timed();
  assert(h.document.querySelector('#guiltField'));
  assert.equal(h.context.location.pathname, '/p/kompas-viny/');
});

test('a multi-entry history jump restores the requested body reconnection step', () => {
  const h = harness(); h.context.appTest.openPractice('ret', { start: true }); h.flush();
  for (let i = 0; i < 4; i++) h.click('#sheetBody [data-next]');
  h.history.go(-3); h.flush();
  assert.equal(h.document.querySelector('.run-title').textContent, 'Согрей ладони');
  forward(h); assert.equal(h.document.querySelector('.run-title').textContent, 'Возьми предмет в руку');
});

test('in-place timed steps use history without advancing to another route', () => {
  const h = harness(), p = h.context.appTest.practices.find(p => p.type === 'steps');
  h.context.appTest.openPractice(p.id, { start: true }); h.flush();
  const first = h.document.querySelector('.run-title').textContent;
  h.click('#sheetBody [data-next]'); const second = h.document.querySelector('.run-title').textContent;
  assert.notEqual(second, first); back(h);
  assert.equal(h.document.querySelector('.run-title').textContent, first);
  forward(h); assert.equal(h.document.querySelector('.run-title').textContent, second);
});

test('Back closes a menu before returning to the previous exercise step', () => {
  const h = harness(); h.context.appTest.openPractice('ret', { start: true }); h.flush();
  h.click('#sheetBody [data-next]'); h.click('#burger'); back(h);
  assert.equal(h.document.querySelector('#menu').classList.contains('open'), false);
  assert.equal(h.document.querySelector('.run-title').textContent, 'Согрей ладони');
  back(h); assert.equal(h.document.querySelector('.run-title').textContent, 'Почувствуй стопы');
});

test('close and system exit restore the entry scroll and retain the selected shelf', () => {
  for (const close of [h => h.context.appTest.closeSheet(), h => { back(h); back(h); }]) {
    const h = harness(), moves = [];
    h.context.window.scrollY = 930;
    h.context.window.scrollTo = options => { moves.push(options.top); h.context.window.scrollY = options.top; };
    h.click('[data-shelf="sleep"]'); h.context.appTest.openPractice('exhale', { start: true }); h.flush();
    h.context.window.scrollY = 0; close(h); h.flush(); h.frame(); h.frame();
    assert.equal(h.context.location.pathname, '/'); assert.equal(moves.at(-1), 930);
    assert.equal(h.document.querySelector('[data-shelf="sleep"]').getAttribute('aria-selected'), 'true');
  }
});

test('closing a deep exercise removes all its step entries and Forward can re-enter', () => {
  const h = harness(); h.context.appTest.openPractice('ret', { start: true }); h.flush();
  for (let i = 0; i < 4; i++) h.click('#sheetBody [data-next]');
  h.context.appTest.closeSheet(); h.flush();
  assert.equal(h.context.location.pathname, '/');
  forward(h); assert(h.document.querySelector('[data-intro-fav]'));
});

test('header logo exits to the same home position instead of navigating to page top', () => {
  const h = harness(), moves = [];
  h.context.window.scrollY = 1150; h.context.window.scrollTo = options => moves.push(options.top);
  h.context.appTest.openPractice('ret', { start: true }); h.flush(); h.click('#sheetBody [data-next]');
  h.click('.top .logo'); h.frame(); h.frame();
  assert.equal(h.context.location.pathname, '/'); assert.equal(moves.at(-1), 1150);
});

test('restoring a saved flow result through history does not save it a second time', () => {
  const h = harness(), p = h.context.appTest.practices.find(p => p.type === 'flow' && p.flow.some(x => x.save));
  assert(p); h.context.appTest.openPractice(p.id, { start: true }); h.flush();
  for (let step = 0; step < 60; step++) {
    const body = h.document.querySelector('#sheetBody');
    if (body.querySelector('[data-done]') && p.flow.some(x => x.save && h.store.has(x.save))) break;
    for (const field of body.querySelectorAll('input.field, textarea.field')) {
      if (!field.closest('[hidden]') && !field.value) h.input(field, 'Test');
    }
    for (const r of body.querySelectorAll('.sl-in')) if (r.closest('.sl.unset')) h.input(r, '5');
    const available = sel => [...body.querySelectorAll(sel)].find(b => !b.disabled && !b.closest('[hidden]'));
    const button = available('[data-next], [data-done]') || available('.opt');
    assert(button, p.id); button.click(); h.flush(); h.timed(); h.frame();
  }
  const saved = p.flow.find(x => x.save && h.store.has(x.save)); assert(saved);
  const before = h.store.get(saved.save); back(h); forward(h);
  assert.equal(h.store.get(saved.save), before);
});

test('all flow routes can move Back and Forward between their screens and still complete', () => {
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
      const depth = h.history.state.vdohDepth;
      for (const r of body.querySelectorAll('.sl-in')) if (r.closest('.sl.unset')) h.input(r, '5');
      const available = sel => [...body.querySelectorAll(sel)].find(b => !b.disabled && !b.closest('[hidden]'));
      const button = available('[data-next], [data-done]') || available('.opt');
      assert(button, p.id); button.click(); h.flush(); h.timed(); h.frame();
      if (h.history.state.vdohDepth > depth) {
        const heading = h.document.querySelector('#sheetBody h2')?.textContent;
        back(h); forward(h);
        assert.equal(h.document.querySelector('#sheetBody h2')?.textContent, heading, p.id);
      }
      assert.deepEqual(h.errors, [], p.id);
    }
    assert(complete, p.id); h.context.appTest.closeSheet(); h.flush();
  }
});

test('a directly launched practice keeps Back to description and canonical route', () => {
  const h = harness({ url: 'https://vdoh.test/p/vygruzit-mysli/' });
  h.document.documentElement.dataset.launchPractice = '1'; h.context.appTest.openFromURL(true); h.flush();
  h.input('#dumpField', 'Direct entry'); h.click('#sheetBody [data-next]'); back(h);
  assert.equal(h.document.querySelector('#dumpField').value, 'Direct entry');
  back(h); assert(h.document.querySelector('[data-intro-fav]'));
  assert.equal(h.context.location.pathname, '/p/vygruzit-mysli/');
});

test('cocoon keeps its checklist and noise settings through Back and Forward', () => {
  const h = harness(); h.context.appTest.openPractice('cocoon', { start: true }); h.flush();
  h.click('#sheetBody .need'); h.click('#sheetBody [data-next]');
  h.click('#sheetBody [data-k] [data-v="brown"]');
  const mins = h.document.querySelector('#cocoonMins'); mins.value = '30'; mins.dispatchEvent(new h.document.defaultView.Event('change', { bubbles: true }));
  back(h); assert.equal(h.document.querySelector('#sheetBody .need').getAttribute('aria-pressed'), 'true');
  forward(h);
  assert.equal(h.document.querySelector('[data-k] [data-v="brown"]').getAttribute('aria-pressed'), 'true');
  assert.equal(h.document.querySelector('#cocoonMins').value, '30');
});


test('Exit returns every practice to home and stops its running screen', () => {
  const h = harness();
  for (const p of h.context.appTest.practices) {
    h.startPractice(p.id); h.frame();
    const row = h.document.querySelector('.practice-back-row');
    assert(row.querySelector('[data-practice-back] svg'), p.id);
    assert.equal(row.querySelector('[data-practice-exit]').textContent, 'Выход');
    h.click('[data-practice-exit]');
    assert.equal(h.context.location.pathname, '/', p.id);
    assert(!h.document.documentElement.classList.contains('practice-open'), p.id);
    h.timed(); h.frame();
    assert.equal(h.document.querySelector('#sheetBody').innerHTML, '', p.id);
  }
  assert.deepEqual(h.errors, []);
});

test('Exit from a later step opened in Mine shows home and preserves stored data', () => {
  const storage = { 'vdoh-thoughts': '[{"t":123,"txt":"Saved"}]' };
  const h = harness({ url: 'https://vdoh.test/moe/', initial: true, storage });
  const links = [...h.document.querySelectorAll('.mine-nav')];
  assert.equal(links.at(-2).querySelector('b').textContent, 'Избранное');
  assert.equal(links.at(-1).querySelector('b').textContent, 'Управление данными');
  h.context.appTest.openPractice('dump', { start: true }); h.flush();
  h.input('#dumpField', 'Draft'); h.click('[data-next]'); h.click('[data-practice-exit]');
  assert.equal(h.context.location.pathname, '/');
  assert(!h.document.documentElement.classList.contains('mine-open'));
  assert.equal(h.document.querySelector('#main').hidden, false);
  assert.equal(h.store.get('vdoh-thoughts'), storage['vdoh-thoughts']);
  assert.deepEqual(h.errors, []);
});

test('Exit after direct practice entry returns to home', () => {
  const h = harness({ url: 'https://vdoh.test/p/vygruzit-mysli/', initial: true });
  h.click('[data-go]'); h.click('[data-practice-exit]');
  assert.equal(h.context.location.pathname, '/');
  assert(!h.document.documentElement.classList.contains('practice-open'));
  assert.deepEqual(h.errors, []);
});
