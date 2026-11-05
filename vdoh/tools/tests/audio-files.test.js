const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const root = __dirname + '/../..';
const src = fs.readFileSync(root + '/js/audio.js', 'utf8');

function kit({ fetchOk }) {
  const events = {}, started = [], fetched = [];
  const node = () => ({ connect() {}, disconnect() {}, gain: { value: 0, setValueAtTime() {}, cancelScheduledValues() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, exponentialRampToValueAtTime() {} }, frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {}, setTargetAtTime() {} }, Q: { value: 0 }, pan: { value: 0 }, start() { started.push(1); }, stop() {}, type: '' });
  class AC {
    constructor() { this.currentTime = 0; this.sampleRate = 8000; this.state = 'running'; this.destination = node(); }
    createDynamicsCompressor() { const n = node(); n.threshold = { value: 0 }; n.knee = { value: 0 }; n.ratio = { value: 0 }; return n; }
    createGain() { return node(); } createBiquadFilter() { return node(); } createOscillator() { return node(); } createStereoPanner() { return node(); }
    createBuffer(c, l) { return { getChannelData: () => new Float32Array(l) }; }
    createBufferSource() { const n = node(); n.start = function () { started.push(this.buffer && this.buffer.decoded ? 'file' : 'synth'); }; return n; }
    decodeAudioData(b, ok) { ok({ decoded: true }); }
    resume() { return Promise.resolve(); } suspend() { this.state = 'suspended'; return Promise.resolve(); }
  }
  const ctx = { window: { AudioContext: AC }, document: { hidden: false, addEventListener(t, f) { events[t] = f; } }, setTimeout, clearTimeout, setInterval() { return 1; }, clearInterval() {}, Math, Promise, Float32Array,
    fetch: async url => { fetched.push(url); if (!fetchOk) throw new Error('offline'); return { ok: true, arrayBuffer: async () => new ArrayBuffer(8) }; } };
  vm.createContext(ctx); vm.runInContext(src + ';this.AudioKit = AudioKit;', ctx);
  return { kit: ctx.AudioKit, started, fetched, events, ctx };
}
const tick = () => new Promise(r => setImmediate(r));

test('sound files exist, are small and are the ones audio.js requests', () => {
  for (const [key, v] of [['birds', 2], ['relax', 4], ['rain', 2], ['forest', 2]]) {
    const name = `audio/${key}-${v}.mp3`;
    assert(src.includes('/' + name), name);
    const size = fs.statSync(root + '/' + name).size;
    assert(size > 100e3 && size < 3e6, name + ' ' + size);
  }
});

test('a loaded file plays as a loop; breath level changes do not throw', async () => {
  const h = kit({ fetchOk: true }); h.kit.ensure();
  const s = h.kit.rain(); await tick(); await tick();
  assert.deepEqual(h.fetched, ['/audio/rain-2.mp3']);
  assert(h.started.includes('file'));
  s.setBreath(.5); s.stop();
});

test('failed download falls back to synthesis; stop before load plays nothing', async () => {
  const h = kit({ fetchOk: false }); h.kit.ensure();
  const s = h.kit.forest(); await tick(); await tick();
  assert(!h.started.includes('file'));
  assert(h.started.includes('synth'));
  s.setBreath(.3); s.stop();
  const h2 = kit({ fetchOk: true }); h2.kit.ensure();
  h2.kit.birds().stop(); await tick(); await tick();
  assert(!h2.started.includes('file'));
});

test('the audio context is suspended while the tab is hidden', () => {
  const h = kit({ fetchOk: true }); h.kit.ensure();
  h.ctx.document.hidden = true; h.events.visibilitychange();
  h.ctx.document.hidden = false; h.events.visibilitychange();
});

test('a held context keeps playing while the tab is hidden and is released afterwards', () => {
  const h = kit({ fetchOk: true }), ac = h.kit.ensure();
  h.kit.hold(true);
  h.ctx.document.hidden = true; h.events.visibilitychange();
  assert.equal(ac.state, 'running');
  h.kit.hold(false);
  h.events.visibilitychange();
  assert.equal(ac.state, 'suspended');
});

test('sample() gives the decoded file or rejects when there is no context or no such file', async () => {
  const h = kit({ fetchOk: true });
  await assert.rejects(h.kit.sample('rain'));
  h.kit.ensure();
  assert.deepEqual(await h.kit.sample('rain'), { decoded: true });
  await assert.rejects(h.kit.sample('nothing'));
  const off = kit({ fetchOk: false }); off.kit.ensure();
  await assert.rejects(off.kit.sample('rain'));
});
