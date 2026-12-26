// All heights are feet heights. The island is separate from generated terrain.
export const SKY = Object.freeze({ x: 88, z: -552, top: 64 }); // x keeps Heavenly Falls clear of the Clover cliffs
export const SUMMIT_DOOR = Object.freeze({ x: 2, z: -499, top: 24 });
export const SKY_DOOR = Object.freeze({ x: SKY.x, z: SKY.z + 14, top: SKY.top });
export const SKY_ARRIVAL = Object.freeze({ x: SKY.x, z: SKY.z + 10, top: SKY.top, yaw: 0 });
export const SUMMIT_ARRIVAL = Object.freeze({ x: 2, z: -503, top: 24, yaw: 0 });
export function islandSurface(x, z, top, outline, bottom) {
  return { x, z, top, bottom, solid: true, outline, contains(px, pz, pad = 0) {
    px -= x; pz -= z;
    let inside = false;
    for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
      const a = outline[j], b = outline[i], dx = b[0] - a[0], dz = b[1] - a[1];
      if ((a[1] > pz) !== (b[1] > pz) && px < dx * (pz - a[1]) / dz + a[0]) inside = !inside;
      const t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (pz - a[1]) * dz) / (dx * dx + dz * dz)));
      if (pad > 0 && Math.hypot(px - a[0] - t * dx, pz - a[1] - t * dz) < pad) return true;
    }
    return inside;
  } };
}
const outline = [[-18,-22],[8,-24],[20,-14],[24,2],[16,19],[-5,22],[-21,14],[-24,-4]];
const octagon = r => Array.from({ length: 8 }, (_, i) => [Math.cos(i * Math.PI / 4) * r, Math.sin(i * Math.PI / 4) * r]);
export const SKY_MAIN = islandSurface(SKY.x, SKY.z, 64, outline, 40);
export const SKY_JUMPS = [[27,-9,65],[32,-12,66],[36,-17,67]].map(([x,z,top]) =>
  islandSurface(SKY.x + x, SKY.z + z, top, octagon(2.5), top - 7));
export const SKY_SECRET = islandSurface(SKY.x + 37, SKY.z - 24, 68, octagon(5.5), 55);
export const SKY_RAMP = { x: SKY.x - 5, z: SKY.z, width: 5, depth: 10,
  top: 68, bottom: 63.8, solid: true, ramp: true,
  topAt: (x, z) => 64 + 4 * Math.max(0, Math.min(1, (SKY.z + 5 - z) / 10)) };
export const SKY_SHRINE = { x: SKY.x - 5, z: SKY.z - 11, width: 12, depth: 12, top: 68, bottom: 64, solid: true };
// The Clover Sanctum terrace has a balustrade on its rim, open on the south where the grand stair
// (SKY_RAMP, 5 m wide on the terrace's centre line) arrives. Tops stay above the player's step-up.
const sanctumRail = (x, z, width, depth) => ({ name: 'sanctum-rail', x: SKY_SHRINE.x + x, z: SKY_SHRINE.z + z, width, depth,
  top: SKY_SHRINE.top + 1.1, bottom: SKY_SHRINE.top, solid: true });
export const SKY_SHRINE_RAILS = [sanctumRail(0, -5.9, 11.8, .14), sanctumRail(-5.9, 0, .14, 11.8), sanctumRail(5.9, 0, .14, 11.8),
  sanctumRail(-4.25, 5.9, 3.5, .14), sanctumRail(4.25, 5.9, 3.5, .14)];
// The grand stair's balustrades follow its slope (thin, so never a floor), 1.1 m above the steps.
export const SKY_RAMP_RAILS = [-1, 1].map(side => ({ name: 'stair-rail', x: SKY_RAMP.x + side * 2.43, z: SKY_RAMP.z, width: .14, depth: 10,
  top: SKY_RAMP.top + 1.1, bottom: SKY_RAMP.bottom, solid: true, topAt: (x, z) => SKY_RAMP.topAt(x, z) + 1.1 }));
export const SKY_PLATFORMS = [SKY_MAIN, SKY_SECRET, ...SKY_JUMPS, SKY_RAMP, SKY_SHRINE, ...SKY_SHRINE_RAILS, ...SKY_RAMP_RAILS];
export const SKY_WALK_ROUTE = [[0,10],[-5,5],[-5,-7.5],[-5,5],[10,6],[0,10]].map(([x,z]) => [SKY.x+x, SKY.z+z]);
export const SKY_TRAVEL_SECONDS = 3.8;
export function skyFlightPose(from, to, elapsed) {
  const progress = Math.max(0, Math.min(1, (elapsed - .6) / 2.6));
  const t = progress * progress * (3 - 2 * progress);
  const bend = progress <= 0 || progress >= 1 ? 0 : Math.sin(Math.PI * t);
  const dx = to.x-from.x, dz = to.z-from.z, length = Math.hypot(dx,dz)||1;
  return { x: from.x+dx*t-dz/length*bend*8, z: from.z+dz*t+dx/length*bend*8,
    top: from.top+(to.top-from.top)*t+bend*22, progress,
    phase: elapsed<.6 ? 'charge' : elapsed<3.2 ? 'flight' : 'arrival',
    charge: Math.min(1, elapsed/.6), arrival: Math.max(0, Math.min(1,(elapsed-3.2)/.6)) };
}

// The Four Rivers: each fall belongs to a kingdom and sleeps as a trickle until its dew-light, hidden elsewhere in the
// garden, is poured into its spring. With all four awake the water carries travellers down to the fountain and back up.
const river = (name, color, edge, t, light) => {
  const a = outline[edge], b = outline[(edge + 1) % outline.length], mx = a[0] + (b[0] - a[0]) * t, mz = a[1] + (b[1] - a[1]) * t;
  const length = Math.hypot(b[0] - a[0], b[1] - a[1]); let nx = (b[1] - a[1]) / length, nz = -(b[0] - a[0]) / length;
  if (nx * mx + nz * mz < 0) { nx = -nx; nz = -nz; }
  const lip = { x: SKY.x + mx + nx * .5, z: SKY.z + mz + nz * .5 }, cx = SKY.x + 2, cz = SKY.z - 2; // the basin's centre (SKY_LAKE)
  const arc = Math.max(.5, Math.min(3.5, 26 - Math.hypot(lip.x - cx, lip.z - cz))); // the water leaps out this far, inside the rim
  const landing = { x: lip.x + nx * arc, z: lip.z + nz * arc }, far = Math.hypot(landing.x - cx, landing.z - cz), yaw = Math.atan2(nx, nz);
  return Object.freeze({ name, color, nx, nz, lip, arc, landing, yaw, light: { x: SKY.x + light[0], z: SKY.z + light[1], top: light[2] },
    basin: { x: SKY.x + mx - nx * 3.6, z: SKY.z + mz - nz * 3.6 }, stand: { x: SKY.x + mx - nx * 6.1, z: SKY.z + mz - nz * 6.1, top: SKY.top, yaw },
    shore: { x: cx + (landing.x - cx) / far * 34, z: cz + (landing.z - cz) / far * 34, top: 1.6, yaw } });
};
export const SKY_RIVERS = Object.freeze([
  river('CLOVER', 0x39c46c, 0, .85, [-5, -16, 68]), river('HEART', 0xff6f8f, 2, .8, [-14, 10, 64]),
  river('DIAMOND', 0xffc04a, 4, .3, [32, -12, 66]), river('SPADE', 0x9a7bff, 6, .5, [10, -4, 64])]);
/** Riding a river: a hop over the spring, along the falling water, then a skip across the lake to the shore. Up is the same path back. */
export function riverRidePose(r, down, from, elapsed) {
  const progress = Math.max(0, Math.min(1, (elapsed - .6) / 2.6)), s = progress * progress * (3 - 2 * progress), u = down ? s : 1 - s;
  const mix = (a, b, k) => a + (b - a) * k, out = d => [r.lip.x + r.nx * d, r.lip.z + r.nz * d];
  let x, z, top;
  if (u < .2) { const k = u / .2, [ex, ez] = out(.9); x = mix(r.stand.x, ex, k); z = mix(r.stand.z, ez, k); top = SKY.top + Math.sin(k * Math.PI) * 1.8; }
  else if (u < .8) { const k = (u - .2) / .6; [x, z] = out(.9 + Math.sin(k * Math.PI / 2) * r.arc); top = mix(SKY.top, 3, k); }
  else { const k = (u - .8) / .2, [ex, ez] = out(.9 + r.arc); x = mix(ex, r.shore.x, k); z = mix(ez, r.shore.z, k); top = mix(3, r.shore.top, k) + Math.sin(k * Math.PI) * 1.6; }
  const charge = Math.min(1, elapsed / .6);
  if (charge < 1) { x = mix(from.x, x, charge); z = mix(from.z, z, charge); top = mix(from.top, top, charge); }
  return { x, z, top, progress, yaw: r.yaw, river: true, phase: elapsed < .6 ? 'charge' : elapsed < 3.2 ? 'flight' : 'arrival', charge, arrival: Math.max(0, Math.min(1, (elapsed - 3.2) / .6)) };
}

export function createSkyJourney() {
  let rivers = [0, 0, 0, 0], note = '', noteTime = 0; // each river: 0 asleep, 1 its light is carried, 2 awake
  const close = (p, at, top, reach = 3.4) => Math.hypot(p.x - at.x, p.z - at.z) < reach && Math.abs(p.y - 2.05 - top) < 1.5;
  const awake = () => rivers.filter(r => r === 2).length;
  /** The river this traveller could use E on, from the garden (its spring) or, once all four run, from the shore. */
  const riverAt = p => SKY_RIVERS.findIndex((r, i) => visiting ? rivers[i] && close(p, r.basin, SKY.top) && (rivers[i] === 1 || awake() === 4) : awake() === 4 && close(p, r.shore, r.shore.top, 2.6));
  const riverHint = p => {
    const i = riverAt(p); if (i >= 0) return !visiting ? `E · RIDE THE ${SKY_RIVERS[i].name} RIVER UP TO THE SKY GARDEN` : rivers[i] === 1 ? `E · POUR THE ${SKY_RIVERS[i].name} LIGHT INTO ITS SPRING` : `E · RIDE THE ${SKY_RIVERS[i].name} RIVER DOWN`;
    if (noteTime > 0) return note;
    if (!visiting) return awake() < 4 && SKY_RIVERS.some(r => close(p, r.shore, r.shore.top, 4)) ? 'THIS RIVER SLEEPS · WAKE ALL FOUR SPRINGS IN THE SKY GARDEN ABOVE' : null;
    const s = SKY_RIVERS.findIndex((r, k) => close(p, r.basin, SKY.top) && rivers[k] !== 1); if (s < 0) return null;
    return rivers[s] ? `THE ${SKY_RIVERS[s].name} RIVER RUNS · ${awake()} OF 4 AWAKE` : `THE ${SKY_RIVERS[s].name} SPRING SLEEPS · FIND ITS LIGHT IN THE GARDEN`;
  };
  let visiting = false, pressed = false, transition = null, awakened = false, secret = false;
  let cinematic = null;
  const near = (p, door) => Math.hypot(p.x - door.x, p.z - door.z) < 4.5 && Math.abs(p.y - 2.05 - door.top) < 2;
  return {
    get visiting() { return visiting; },
    get blocked() { return transition !== null; },
    get cinematic() { return cinematic; },
    get awakened() { return awakened; },
    get secret() { return secret; },
    get rivers() { return rivers; },
    snapshot: () => ({ rivers: [...rivers] }),
    restore(saved) { if (saved?.rivers?.length === 4) rivers = saved.rivers.map(r => r === 2 ? 2 : r === 1 ? 1 : 0); },
    // True where E belongs to the gateway (other E actions such as petting should yield).
    atDoor(position) { return transition !== null || near(position, visiting ? SKY_DOOR : SUMMIT_DOOR) || riverAt(position) >= 0; },
    update(dt, position, interact, locked) {
      const rising = interact && !pressed; pressed = interact;
      const door = visiting ? SKY_DOOR : SUMMIT_DOOR;
      let target = null, sound = null;
      noteTime = Math.max(0, noteTime - dt);
      if (visiting && !transition) SKY_RIVERS.forEach((r, i) => { if (!rivers[i] && close(position, r.light, r.light.top, 1.7)) { rivers[i] = 1; sound = 'light'; note = `THE ${r.name} LIGHT FOLLOWS YOU · CARRY IT TO ITS SPRING AT THE GARDEN'S EDGE`; noteTime = 6; } });
      if (!transition && locked && rising && near(position, door)) transition = { time: 0,
        from: {x:position.x,z:position.z,top:position.y-2.05}, to: visiting ? SUMMIT_ARRIVAL : SKY_ARRIVAL };
      else if (!transition && locked && rising) {
        const i = riverAt(position);
        if (i >= 0 && rivers[i] === 1) { rivers[i] = 2; sound = 'river'; noteTime = 7;
          note = awake() === 4 ? 'ALL FOUR RIVERS RUN · THE GREAT FOUNTAIN WAKES BELOW · PRESS E AT A SPRING TO RIDE DOWN' : `THE ${SKY_RIVERS[i].name} RIVER RUNS · ${awake()} OF 4 AWAKE`; }
        else if (i >= 0) transition = { time: 0, river: SKY_RIVERS[i], from: {x:position.x,z:position.z,top:position.y-2.05}, to: visiting ? SKY_RIVERS[i].shore : SKY_RIVERS[i].stand };
      }
      let fade = 0;
      cinematic = null;
      if (transition) {
        transition.time += dt;
        cinematic = transition.river ? riverRidePose(transition.river, visiting, transition.from, transition.time) : skyFlightPose(transition.from, transition.to, transition.time);
        const ahead=skyFlightPose(transition.from,transition.to,transition.time+.03);
        const dx = cinematic.phase==='charge' ? transition.to.x-transition.from.x : ahead.x-cinematic.x;
        const dz = cinematic.phase==='charge' ? transition.to.z-transition.from.z : ahead.z-cinematic.z;
        if (!transition.river) cinematic.yaw = cinematic.progress<.98 ? Math.atan2(-dx,-dz) : transition.to.yaw;
        fade = cinematic.phase==='arrival' ? Math.sin(cinematic.arrival*Math.PI)*.35 : 0;
        if (transition.time >= SKY_TRAVEL_SECONDS) {
          visiting = !visiting; target = transition.to;
          transition = cinematic = null; fade = 0;
        }
      }
      if (visiting && Math.hypot(position.x - SKY_SHRINE.x, position.z - SKY_SHRINE.z) < 4 && Math.abs(position.y - 70.05) < 2) awakened = true;
      if (visiting && SKY_SECRET.contains(position.x, position.z) && Math.abs(position.y - 70.05) < 2) secret = true;
      const hint = near(position, visiting ? SKY_DOOR : SUMMIT_DOOR)
        ? visiting ? 'E · RETURN TO CLOVER SUMMIT' : 'E · ENTER THE FLOATING SKY GARDEN'
        : visiting ? secret && SKY_SECRET.contains(position.x, position.z) ? 'STARLIGHT PERCH · HIDDEN ISLAND DISCOVERED'
          : awakened ? 'SKY GARDEN AWAKENED · THE STARLIGHT LEDGES LEAD EAST TO THE HIGHEST PERCH' : 'SKY GARDEN · FOLLOW THE STONES TO THE ANCIENT CRYSTAL' : null;
      return { target, sound, flight: cinematic, fade: Math.max(0, fade), hint: cinematic ?
        cinematic.river ? 'RIDING THE RIVER' : cinematic.phase==='charge' ? 'GATEWAY AWAKENING…' : cinematic.phase==='flight' ? 'RIDING THE STARLIGHT' : 'ARRIVING…' : riverHint(position) || hint };
    },
    recovery(player) {
      return visiting && player.position.y - 2.05 < 60 ? SKY_ARRIVAL : null;
    },
    reset() { visiting = pressed = awakened = secret = false; transition = cinematic = null; rivers = [0, 0, 0, 0]; noteTime = 0; }
  };
}

// Lake on the ground beneath the island: its four waterfalls land here.
export const SKY_LAKE = Object.freeze({ x: SKY.x + 2, z: SKY.z - 2, level: 1, radius: 31 });
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export function skyLakeArea(x, z, margin = 0) {
  return Math.hypot(x - SKY_LAKE.x, z - SKY_LAKE.z) < 44 + margin;
}
// Heavenly Falls fountain rim: a walkable stone ring around the basin.
export const HEAVENLY_RIM = Object.freeze({ x: SKY_LAKE.x, z: SKY_LAKE.z, top: 1.65, bottom: 0.6, solid: true,
  width: 63.2, depth: 63.2, inner: 30.4, outer: 31.6,
  contains(px, pz, pad = 0) { const d = Math.hypot(px - SKY_LAKE.x, pz - SKY_LAKE.z); return d > 30.4 - pad && d < 31.6 + pad; } });
// Shallow wadeable bowl (1.4 m deep), then a level plaza at 1.6 m out to 38 m before
// blending back into the generated land.
export function skyLakeTerrain(x, z, original) {
  const d = Math.hypot(x - SKY_LAKE.x, z - SKY_LAKE.z);
  if (d >= 44) return original;
  const bed = SKY_LAKE.level - 1.4 * (1 - smooth(18, 30, d)) + 0.6 * smooth(28, 33, d);
  return original + (bed - original) * (1 - smooth(38, 44, d));
}
