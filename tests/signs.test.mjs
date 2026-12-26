import test from 'node:test';
import assert from 'node:assert/strict';
// A canvas that only records its lettering, and a THREE with just the texture.
const words = [], ctx = canvas => new Proxy({ canvas, font: '10px x', measureText: t => ({ width: t.length * 20 }), fillText: (t, x, y, room) => words.push({ t, x, y, room }), createLinearGradient: () => ({ addColorStop() {} }) }, { get: (o, k) => k in o ? o[k] : () => {}, set: (o, k, v) => (o[k] = v, true) });
globalThis.document = { createElement: () => { const c = {}; c.getContext = () => ctx(c); return c; } };
globalThis.THREE = { CanvasTexture: class { constructor(image) { this.image = image; } } };
const { signTexture, signLines } = await import('../src/rendering/signs.js');

test('signs: every kingdom draws its words inside the board; equal boards share a small picture', () => {
  assert.deepEqual(signLines('BORDER ANCHOR · THE SETTLEMENT · FREE'), ['BORDER ANCHOR', 'THE SETTLEMENT · FREE']);
  assert.deepEqual(signLines('LANTERN REFUGE'), ['LANTERN REFUGE']);
  for (const kingdom of ['spade', 'spadeFree', 'heart', 'diamond', 'clover', 'sky', 'tower']) for (const lines of [['Name'], ['Name', 'detail'], ['Name', 'a', 'b', 'c']]) {
    words.length = 0; signTexture(kingdom, lines, 4, 1.25);
    assert.deepEqual(words.map(w => w.t), ['NAME', ...lines.slice(1)]);
    for (const w of words) assert.ok(w.y > 25 && w.y < 231 && w.room < 256 * 4 / 1.25, `${kingdom}: ${JSON.stringify(w)}`);
  }
  const a = signTexture('clover', ['One'], 3, .75);
  assert.equal(a, signTexture('clover', ['One'], 3, .75)); assert.notEqual(a, signTexture('clover', ['Two'], 3, .75));
  assert.ok(signTexture('clover', ['One'], 2.6, .65).image.width < 512);
});
