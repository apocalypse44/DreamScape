import { fitText } from './canvasText.js';

// Every sign and banner in the world, drawn from one design with a version for each kingdom:
//   spade: a midnight war banner cut into points · spadeFree: the same cloth in lantern gold
//   heart: scalloped crimson velvet · diamond: a cut-cornered bronze plate with facets
//   clover: a carved plank with a gold vine · sky: pale-gold on teal, wave-cut · tower: a grimoire cover
// Outside its outline the picture is clear, so materials need alphaTest (signMaterial sets it).
const THEMES = {
  spade: { top: '#2b2654', low: '#12122c', edge: '#aeb4dc', line: '#8f6bff', ink: '#f1efff', sub: '#c0aaff', cut: 'points', rod: '#8d93b8', suit: 'spade' },
  spadeFree: { top: '#6a4a1c', low: '#2e2140', edge: '#f0c96a', line: '#ffe6a6', ink: '#fff4d6', sub: '#ffd98a', cut: 'points', rod: '#e0b354', suit: 'spade' },
  heart: { top: '#8c1a2c', low: '#480c1a', edge: '#e9b46a', line: '#ff9a9a', ink: '#fff0e4', sub: '#ffc9b0', cut: 'scallops', rod: '#d9a050', suit: 'heart' },
  diamond: { top: '#54401d', low: '#261a0c', edge: '#eec05a', line: '#8fdfe6', ink: '#fff3cf', sub: '#a8e6ea', cut: 'corners', suit: 'diamond' },
  clover: { top: '#1f5030', low: '#0f2c1b', edge: '#d8b25a', line: '#8fe36b', ink: '#f7efd2', sub: '#b9ec94', cut: 'notches', suit: 'clover' },
  sky: { top: '#1f6470', low: '#103440', edge: '#efe0ac', line: '#a6f0ec', ink: '#f8fbef', sub: '#bdf3ec', cut: 'notches', suit: 'drop' },
  tower: { top: '#4a2f22', low: '#24160f', edge: '#d9ac4e', line: '#a8792e', ink: '#f8e7bb', sub: '#e2c078', cut: 'notches', suit: 'four' },
};

// A suit's outline about (0, 0), roughly 2 units tall.
function suitPath(g, suit) {
  g.beginPath();
  const heart = s => { g.moveTo(0, .95 * s); g.bezierCurveTo(-.35, .55 * s, -1, .2 * s, -1, -.32 * s); g.bezierCurveTo(-1, -.95 * s, -.25, -1.05 * s, 0, -.45 * s); g.bezierCurveTo(.25, -1.05 * s, 1, -.95 * s, 1, -.32 * s); g.bezierCurveTo(1, .2 * s, .35, .55 * s, 0, .95 * s); };
  if (suit === 'heart') heart(1);
  else if (suit === 'spade') { heart(-1); g.moveTo(0, .1); g.quadraticCurveTo(0, .8, -.42, 1.05); g.lineTo(.42, 1.05); g.quadraticCurveTo(0, .8, 0, .1); }
  else if (suit === 'diamond') { g.moveTo(0, -1.05); g.lineTo(.72, 0); g.lineTo(0, 1.05); g.lineTo(-.72, 0); g.closePath(); }
  else if (suit === 'drop') { g.moveTo(0, -1.05); g.bezierCurveTo(.2, -.5, .75, 0, .72, .4); g.arc(0, .35, .72, 0, Math.PI); g.bezierCurveTo(-.75, 0, -.2, -.5, 0, -1.05); }
  else for (let i = 0; i < 4; i++) { // the four-leaf clover: four hearts, points to the centre
    const a = i * Math.PI / 2 + Math.PI / 4, p = (x, y) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    g.moveTo(...p(0, -.06)); g.bezierCurveTo(...p(-.2, -.3), ...p(-.52, -.4), ...p(-.5, -.75)); g.bezierCurveTo(...p(-.45, -1.1), ...p(-.1, -1.08), ...p(0, -.8));
    g.bezierCurveTo(...p(.1, -1.08), ...p(.45, -1.1), ...p(.5, -.75)); g.bezierCurveTo(...p(.52, -.4), ...p(.2, -.3), ...p(0, -.06));
  }
}
function drawSuit(g, suit, x, y, size, fill) {
  g.fillStyle = fill;
  if (suit === 'four') { ['spade', 'heart', 'clover', 'diamond'].forEach((s, i) => { const a = i * Math.PI / 2 - Math.PI / 2; drawSuit(g, s, x + Math.cos(a) * size * .72, y + Math.sin(a) * size * .72, size * .4, fill); }); return; }
  g.save(); g.translate(x, y); g.scale(size, size); suitPath(g, suit); g.fill(); g.restore();
}

// The outline, in units of 1/256 of the height (w: width in the same units).
function outline(g, cut, w, solid) {
  g.beginPath();
  if (solid) { g.rect(0, 0, w, 256); return; }
  if (cut === 'points' || cut === 'scallops') { // cloth on a rod
    const l = 34, r = w - 34, n = Math.max(3, Math.round((r - l) / 150) | 1), step = (r - l) / n;
    g.moveTo(l, 20); g.lineTo(r, 20); g.lineTo(r, 208);
    for (let i = 0; i < n; i++) {
      const x = r - i * step;
      if (cut === 'points') { g.quadraticCurveTo(x - step * .42, 214, x - step / 2, 250); g.quadraticCurveTo(x - step * .58, 214, x - step, 208); }
      else g.bezierCurveTo(x - step * .15, 250, x - step * .85, 250, x - step, 208);
    }
    g.closePath(); return;
  }
  const a = 6, b = 250, c = 40, r = w - 6;
  if (cut === 'corners') { g.moveTo(a + c, a); g.lineTo(r - c, a); g.lineTo(r, a + c); g.lineTo(r, b - c); g.lineTo(r - c, b); g.lineTo(a + c, b); g.lineTo(a, b - c); g.lineTo(a, a + c); }
  else { const q = c * .8; g.moveTo(a + q, a); g.lineTo(r - q, a); g.arc(r, a, q, Math.PI, Math.PI / 2, true); g.lineTo(r, b - q); g.arc(r, b, q, -Math.PI / 2, -Math.PI, true); g.lineTo(a + q, b); g.arc(a, b, q, 0, -Math.PI / 2, true); g.lineTo(a, a + q); g.arc(a, a, q, Math.PI / 2, 0, true); }
  g.closePath();
}

// lines: the title, then smaller lines. arrow: drawn in the left roundel. solid: fill the whole picture
// (for the face of a box). crests: false leaves out the roundels.
export function drawSign(g, kingdom, lines, { arrow, solid = false, crests = lines.length < 3 } = {}) {
  const t = THEMES[kingdom], H = g.canvas.height, w = g.canvas.width / H * 256, cloth = !!t.rod;
  g.save(); g.clearRect(0, 0, g.canvas.width, H); g.scale(H / 256, H / 256); g.lineJoin = 'bevel';
  outline(g, t.cut, w, solid); g.save(); g.clip();
  const ground = g.createLinearGradient(0, 0, 0, 256); ground.addColorStop(0, t.top); ground.addColorStop(1, t.low);
  g.fillStyle = ground; g.fillRect(0, 0, w, 256);
  // The kingdom's suit woven into the ground, then folds (cloth), facets (metal) or grain (wood and leather).
  g.globalAlpha = .1; for (let y = 0, row = 0; y < 270; y += 44, row++) for (let x = row % 2 * 34; x < w + 40; x += 68) drawSuit(g, t.suit === 'four' ? 'diamond' : t.suit, x, y, 11, t.edge);
  if (cloth) { g.globalAlpha = .26; for (let x = 0; x < w; x += 118) { const f = g.createLinearGradient(x, 0, x + 118, 0); f.addColorStop(0, '#000'); f.addColorStop(.35, 'rgba(255,255,255,.35)'); f.addColorStop(.6, 'rgba(0,0,0,0)'); f.addColorStop(1, '#000'); g.fillStyle = f; g.fillRect(x, 0, 119, 256); } }
  else if (t.suit === 'diamond') { g.globalAlpha = .13; for (let x = -128, i = 0; x < w; x += 128, i++) { g.fillStyle = i % 2 ? '#fff' : t.line; g.beginPath(); g.moveTo(x, 256); g.lineTo(x + 128, 0); g.lineTo(x + 170 + i % 3 * 30, 256); g.fill(); } }
  else { g.globalAlpha = .2; g.strokeStyle = '#000'; g.lineWidth = 2; for (let y = 14; y < 256; y += 15) { g.beginPath(); for (let x = 0; x <= w; x += 40) g.lineTo(x, y + Math.sin(x * .011 + y) * 5); g.stroke(); } }
  g.globalAlpha = 1;
  // The border: a metal band with a fine second line inside it (each stroke's outer half is clipped away).
  for (const [width, colour] of [[50, t.line], [43, t.low], [24, t.edge], [5, t.low]]) { outline(g, t.cut, w, solid); g.strokeStyle = colour; g.lineWidth = width; g.stroke(); }
  g.restore();
  if (cloth && !solid) { // the rod with its finials, and a bead at each point
    g.fillStyle = t.rod; g.fillRect(16, 10, w - 32, 17); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(16, 12, w - 32, 4);
    for (const x of [19, w - 19]) drawSuit(g, 'diamond', x, 19, 19, t.edge);
  }
  const top = cloth ? 27 : 6, bottom = cloth ? 214 : 250, middle = (top + bottom) / 2;
  if (crests) for (const side of [0, 1]) {
    const x = side ? w - 104 : 104, r = 50;
    g.beginPath(); g.arc(x, middle, r, 0, 7); g.fillStyle = t.low; g.fill(); g.lineWidth = 6; g.strokeStyle = t.edge; g.stroke();
    g.beginPath(); g.arc(x, middle, r - 9, 0, 7); g.lineWidth = 2; g.strokeStyle = t.line; g.stroke();
    if (arrow && !side) { g.fillStyle = t.ink; g.font = 'bold 72px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(arrow, x, middle + 4); }
    else drawSuit(g, t.suit, x, middle, t.suit === 'four' ? 36 : 28, t.edge);
  }
  // Lettering, centred in the free height.
  const [title, ...rest] = lines, room = w - (crests ? 336 : 90), sizes = [rest.length ? (rest.length > 1 ? 46 : 70) : 84, rest.length > 1 ? 27 : 38];
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,0,0,.7)'; g.shadowBlur = 5 * H / 256;
  const gap = sizes[1] * 1.3, total = sizes[0] + (rest.length ? 16 + gap * rest.length : 0);
  let y = middle - total / 2 + sizes[0] / 2;
  g.fillStyle = t.ink; g.font = `bold ${sizes[0]}px Georgia, serif`; fitText(g, title.toUpperCase(), w / 2, y + 3, room);
  if (rest.length) {
    y += sizes[0] / 2 + 6; const half = Math.min(150, room * .3);
    g.fillStyle = t.edge; g.fillRect(w / 2 - half, y - 1, half * 2, 2.5); drawSuit(g, 'diamond', w / 2, y, 7, t.edge);
    y += 10 + gap / 2; g.fillStyle = t.sub;
    for (const line of rest) { g.font = `${line === line.toUpperCase() ? '' : 'italic '}${sizes[1]}px Georgia, serif`; fitText(g, line, w / 2, y, room + (cloth ? 0 : 20)); y += gap; }
  }
  g.restore();
}

/** 'NAME · DETAIL' as a title and a smaller line. */
export const signLines = text => { const i = text.indexOf(' · '); return i < 0 ? [text] : [text.slice(0, i), text.slice(i + 3)]; };

const canvasTexture = canvas => { const map = new THREE.CanvasTexture(canvas); map.encoding = THREE.sRGBEncoding; map.anisotropy = 4; return map; };
const ON_CPU = { willReadFrequently: true }; // drawn once, then uploaded: half the time of a canvas on the graphics card
const drawn = new Map();
/** The picture for a board of this size in metres. Small boards get small pictures, and equal boards share one. */
export function signTexture(kingdom, lines, width, height, options) {
  const key = JSON.stringify([kingdom, lines, width, height, options]);
  if (!drawn.has(key)) {
    const canvas = document.createElement('canvas'); canvas.width = signPixels(width); canvas.height = Math.round(canvas.width * height / width);
    drawSign(canvas.getContext('2d', ON_CPU), kingdom, lines, options); drawn.set(key, canvasTexture(canvas));
  }
  return drawn.get(key);
}
const signPixels = width => width < 3 ? 384 : width < 7 ? 640 : 1024;
export const signMaterial = (...sign) => new THREE.MeshBasicMaterial({ map: signTexture(...sign), alphaTest: .5 });

// A tall hanging banner with only the kingdom's crest and name, forked at the foot.
export function drawPennant(g, kingdom, name) {
  const t = THEMES[kingdom], { width: w, height: h } = g.canvas, shape = () => { g.beginPath(); g.moveTo(4, 0); g.lineTo(w - 4, 0); g.lineTo(w - 4, h - 6); g.lineTo(w / 2, h - 78); g.lineTo(4, h - 6); g.closePath(); };
  g.clearRect(0, 0, w, h); shape(); g.save(); g.clip();
  const ground = g.createLinearGradient(0, 0, 0, h); ground.addColorStop(0, t.top); ground.addColorStop(1, t.low); g.fillStyle = ground; g.fillRect(0, 0, w, h);
  g.globalAlpha = .13; for (let y = 0, row = 0; y < h; y += 40, row++) for (let x = row % 2 * 24; x < w + 20; x += 48) drawSuit(g, t.suit, x, y, 9, t.edge);
  g.globalAlpha = 1;
  for (const [width, colour] of [[56, t.line], [50, t.low], [28, t.edge], [6, t.low]]) { shape(); g.strokeStyle = colour; g.lineWidth = width; g.stroke(); }
  const x = w / 2, y = h * .37;
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2, r = i % 2 ? 90 : 98; g.strokeStyle = t.edge; g.lineWidth = 3; g.beginPath(); g.moveTo(x + Math.cos(a) * 80, y + Math.sin(a) * 80); g.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.stroke(); }
  g.beginPath(); g.arc(x, y, 76, 0, 7); g.fillStyle = t.low; g.fill(); g.lineWidth = 7; g.strokeStyle = t.edge; g.stroke();
  g.beginPath(); g.arc(x, y, 65, 0, 7); g.lineWidth = 2; g.strokeStyle = t.line; g.stroke();
  drawSuit(g, t.suit, x, y, 46, t.line);
  if (name) { g.fillStyle = t.ink; g.font = 'bold 36px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; fitText(g, name, x, h * .66, w - 80);
  g.fillStyle = t.edge; g.fillRect(x - 50, h * .61, 100, 3); g.fillRect(x - 50, h * .71, 100, 3); } drawSuit(g, 'diamond', x, h * (name ? .765 : .68), name ? 13 : 20, t.edge);
  g.restore();
}
function pennantTexture(kingdom, name) {
  const canvas = document.createElement('canvas'); canvas.width = 256; canvas.height = 640; drawPennant(canvas.getContext('2d', ON_CPU), kingdom, name); return canvasTexture(canvas);
}

const cloths = {};
/** One hanging cloth, 2.5 times as tall as wide, held at its top edge. Leave the name out where both sides show. */
export function pennant(kingdom, name = '', width = 1.5) {
  const material = cloths[kingdom + name] ??= (map => new THREE.MeshLambertMaterial({ map, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: .3, alphaTest: .5, side: THREE.DoubleSide }))(pennantTexture(kingdom, name));
  return new THREE.Mesh(new THREE.PlaneGeometry(width, width * 2.5).translate(0, -width * 1.25, 0), material);
}
