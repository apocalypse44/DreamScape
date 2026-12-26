// Visual + sound effects: particle bursts, camera shake, synthesized sounds.
// These are purely cosmetic, so Math.random() is fine here.

// Particles
// A small pool of THREE.Points. fire(pos) throws particles out of pos; they
// fall with gravity and fade. Several systems rotate so bursts can overlap.
export function createSoftDot() {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = 32;
  const ctx = canvas.getContext('2d'), g = ctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(canvas);
}
let dot = null; // one soft round sprite shared by every burst
export class Burst {
  constructor(scene, opts = {}) {
    this.o = {
      count: 80, color: 0xffaa44, size: 0.18, gravity: 9,
      speed: [2, 6], up: [2, 7], life: 1.0, systems: 3, ...opts,
    };
    this.systems = [];
    this.next = 0;
    for (let s = 0; s < this.o.systems; s++) {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(this.o.count * 3), 3));
      const mat = new THREE.PointsMaterial({
        color: this.o.color, map: dot ||= createSoftDot(), size: this.o.size * 1.8, transparent: true, opacity: 1,
        blending: THREE.AdditiveBlending, depthWrite: false,
      });
      const pts = new THREE.Points(geo, mat);
      pts.visible = false;
      pts.frustumCulled = false;
      pts.userData = { vel: new Float32Array(this.o.count * 3), life: 0 };
      scene.add(pts);
      this.systems.push(pts);
    }
  }

  fire(pos) {
    const pts = this.systems[this.next];
    this.next = (this.next + 1) % this.systems.length;
    const p = pts.geometry.attributes.position.array;
    const v = pts.userData.vel;
    const [s0, s1] = this.o.speed;
    const [u0, u1] = this.o.up;
    for (let i = 0; i < p.length; i += 3) {
      p[i] = pos.x; p[i + 1] = pos.y; p[i + 2] = pos.z;
      const a = Math.random() * Math.PI * 2;
      const s = s0 + Math.random() * (s1 - s0);
      v[i] = Math.cos(a) * s;
      v[i + 1] = u0 + Math.random() * (u1 - u0);
      v[i + 2] = Math.sin(a) * s;
    }
    pts.geometry.attributes.position.needsUpdate = true;
    pts.userData.life = 1;
    pts.visible = true;
  }

  update(dt) {
    for (const pts of this.systems) {
      const u = pts.userData;
      if (!pts.visible) continue;
      u.life -= dt / this.o.life;
      if (u.life <= 0) { pts.visible = false; continue; }
      const p = pts.geometry.attributes.position.array;
      for (let i = 0; i < p.length; i += 3) {
        u.vel[i + 1] -= this.o.gravity * dt;
        p[i] += u.vel[i] * dt;
        p[i + 1] += u.vel[i + 1] * dt;
        p[i + 2] += u.vel[i + 2] * dt;
      }
      pts.geometry.attributes.position.needsUpdate = true;
      pts.material.opacity = u.life;
    }
  }

  dispose() {
    for (const pts of this.systems) {
      pts.parent?.remove(pts);
      pts.geometry.dispose();
      pts.material.dispose();
    }
    this.systems = [];
  }
}

// Camera shake
const shake = { amount: 0 };
export function addShake(amount) {
  shake.amount = Math.max(shake.amount, amount);
}
// Call after the camera has been positioned for the frame.
export function applyCameraShake(camera, dt) {
  if (shake.amount <= 0) return;
  camera.position.x += (Math.random() - 0.5) * shake.amount;
  camera.position.y += (Math.random() - 0.5) * shake.amount;
  shake.amount = Math.max(0, shake.amount - dt * 1.5);
}

// Sounds: a few synthesized WebAudio cues. Prepare the suspended context behind the intro; the first
// movement key must not initialize audio. ponytail: no recorded effects (they 404'd on every load);
// VOICE_PLAN.md "Future: sound effects" lists what to add, and from where.
let ac = null;
let audioPreparation = null;
let effectsLevel = 1; // the effects setting (game.js keeps it in step with models/settings.js)
export function setEffectsLevel(level) { effectsLevel = level; }
export function prepareAudio() {
  if (audioPreparation) return audioPreparation;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return audioPreparation = Promise.resolve();
  try {
    ac = new AC();
    const suspended = ac.state === 'running' ? ac.suspend().catch(() => {}) : Promise.resolve();
    audioPreparation = suspended;
  } catch (error) {
    console.warn('Audio unavailable; continuing without sound.', error);
    ac = null;
    audioPreparation = Promise.resolve();
  }
  return audioPreparation;
}
function ctx() {
  if (!audioPreparation) prepareAudio();
  if (ac?.state === 'suspended') ac.resume().catch(() => {});
  return ac;
}
export function unlockAudio() { ctx(); }
/** The shared context, for recorded voices (views/voice.js). */
export function audio() { return ctx(); }

function tone({ type = 'sine', f0 = 440, f1 = f0, dur = 0.4, vol = 0.2, delay = 0 }) {
  // Only unlockAudio() resumes playback, in response to a user gesture.
  const a = ac;
  if (!a || a.state !== 'running') return;
  const level = effectsLevel; if (!level) return;
  const t = a.currentTime + delay;
  const o = a.createOscillator();
  const g = a.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f0, t);
  o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
  g.gain.setValueAtTime(vol * level, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(a.destination);
  o.start(t);
  o.stop(t + dur + 0.05);
}

// Filtered noise: wind. One second of noise is made once and reused.
let noise = null;
function wind({ f0, f1, dur, vol }) {
  const a = ac;
  if (!a || a.state !== 'running' || !effectsLevel) return;
  if (!noise) {
    noise = a.createBuffer(1, a.sampleRate, a.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  const t = a.currentTime, source = a.createBufferSource(), band = a.createBiquadFilter(), g = a.createGain();
  source.buffer = noise; source.loop = true;
  band.type = 'bandpass'; band.Q.value = 1.2;
  band.frequency.setValueAtTime(f0, t); band.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.001, t); g.gain.exponentialRampToValueAtTime(vol * effectsLevel, t + dur * 0.25);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  source.connect(band).connect(g).connect(a.destination);
  source.start(t); source.stop(t + dur + 0.05);
}

export const sfx = {
  gale(strong) { wind(strong ? { f0: 260, f1: 1500, dur: 0.9, vol: 0.5 } : { f0: 420, f1: 1700, dur: 0.55, vol: 0.28 }); },
  chime(i) {
    const f = [587, 740, 880][i];
    for (const [k, vol] of [[1, 0.14], [2.76, 0.05]]) tone({ f0: f * k, f1: f * k, dur: 1.8, vol });
  },
  pickup() {
    tone({ type: 'triangle', f0: 660, f1: 1320, dur: 0.35, vol: 0.22 });
    tone({ type: 'sine', f0: 990, f1: 1980, dur: 0.5, vol: 0.12, delay: 0.08 });
  },
  whoosh() { tone({ type: 'triangle', f0: 200, f1: 900, dur: 0.6, vol: 0.1 }); },
  cure() {
    [523, 659, 784, 1047].forEach((f, i) =>
      tone({ type: 'triangle', f0: f, f1: f, dur: 0.6, vol: 0.15, delay: i * 0.12 }));
  },
};
