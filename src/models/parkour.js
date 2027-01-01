// Ledge grab, wall climb (both only when the player asks: E), wall run and Gale dash: pure simulation beside the player controller, like models/grapple.js. Step it before the
// controller; while `owns` is true it moves the body itself, and `drive` hands the dash's speed to the controller, so a
// dash still collides and lands like any other movement.
import { MOVEMENT } from './movementConfig.js';

export const PARKOUR = {
  reach: 0.95,                  // metres ahead of the body's centre that the hands find an edge (the controller stops at .55)
  low: 0.5, high: 2.4,          // a ledge this far above the feet can be caught: lower is a plain landing, higher out of reach
  grab: 0.4,                    // seconds a press of E stays good, so pressing a little early still catches
  maxRise: 2,                   // with E merely held, no grabbing while still shooting upward: a jump that clears the edge just lands
  arms: 1.95, near: 0.45,       // hanging from an edge: how far below it the feet are, and how close the body comes
  hang: 0.1, climb: 0.34,       // seconds the hands need on the edge before they can pull up, then pulling up
  inside: 0.75, exitSpeed: 5,   // where the climb ends past the edge, and the run it hands back
  dash: 0.22, dashSpeed: 18, dashLift: 2.5, // the Gale dash: level flight for a moment, then a small lift
  // Rough walls are climbed freely inside their `lanes`; Space leaps off, or sideways along the wall. Smooth `run` walls are run along.
  hold: 0.5, grip: 0.95, climbUp: 3, climbFast: 4.2, climbSide: 2.6,
  leap: 0.5, leapSpeed: 7, leapUp: 8.5, regrip: 0.3,      // seconds the leap keeps its own speed; seconds before the same wall can be held again
  run: 1.35, runSpeed: 8.6, runLift: 2.4, runDrop: 5.2, runMin: 3.5,
  landing: 0.15,                // a press this close to touching down stays a buffered jump, not a dash
};
const GRAVITY = 25; // controllers/player.js

/**
 * ledges: platforms as the player controller takes them ({x, z, width, depth, top, solid, contains?, topAt?}).
 * surfaceAt(x, z, limit): highest floor no higher than limit.
 * walls: [{ x, z: middle of the face, nx, nz: the way it faces, y: its foot, w, h, run?, lanes?: [[u0, u1, v0, v1]], off?() }];
 * u runs to the right as you look at the wall, v up from its foot, both in metres, for the climber's feet.
 */
export function wallPoint(w, u, v, out = 0) { return { x: w.x + w.nz * u + w.nx * out, y: w.y + v, z: w.z - w.nx * u + w.nz * out }; }
export function createParkour({ ledges, surfaceAt, walls = [] }) {
  let wall = null, u = 0, v = 0, travelled = 0, runDir = 1, runTime = 0, leapVel = { x: 0, z: 0 }, barred = null, barTime = 0;
  const inLane = (w, a, b) => (w.lanes || [[-w.w / 2, w.w / 2, 0, w.h]]).some(([u0, u1, v0, v1]) => a >= u0 && a <= u1 && b >= v0 && b <= v1);
  const at = (w, p) => { const dx = p.x - w.x, dz = p.z - w.z; return { out: dx * w.nx + dz * w.nz, u: dx * w.nz - dz * w.nx, v: p.y - MOVEMENT.eyeHeight - w.y }; };
  const stick = (player, out) => { const p = wallPoint(wall, u, v, out); player.position.set(p.x, p.y + MOVEMENT.eyeHeight, p.z); };
  function leap(player, x, z, up = PARKOUR.leapUp, time = 0) {
    leapVel = { x, z }; barred = wall; barTime = PARKOUR.regrip; wall = null; phase = 'leap'; t = time; charged = true;
    player.velocity.set(x, up, z); player.grounded = false; player.jumpBuffer = player.coyote = 0; player.jumpCut = true;
  }
  /** The wall the body is pressing into (climb) or passing along (run), or null. */
  function findWall(player, d, run) {
    for (const w of walls) {
      if (Boolean(w.run) !== run || w.off?.() || (w === barred && barTime > 0)) continue;
      const p = at(w, player.position); if (p.out < .1 || p.out > PARKOUR.grip || Math.abs(p.u) > w.w / 2) continue;
      const into = -(d.x * w.nx + d.z * w.nz);
      if (w.run) {
        const along = player.velocity.x * w.nz - player.velocity.z * w.nx;
        if (!player.grounded && Math.abs(along) > PARKOUR.runMin && into > -.45 && p.v > -.3 && p.v < w.h - 1.2) return { w, ...p, dir: Math.sign(along) };
      } else if (into > .5 && inLane(w, p.u, Math.max(0, p.v)) && p.v > -.4 && p.v < w.h - .05) return { w, ...p };
    }
    return null;
  }
  /** quick: already climbing (W is down), so straight over the edge. */
  function mantle(found, d, player, quick = false) {
    pulling = quick; pressed = 0; dir = { ...d }; ledge = found.p; speed = Math.max(PARKOUR.exitSpeed, Math.min(7.5, Math.hypot(player.velocity.x, player.velocity.z)));
    Object.assign(from, { x: player.position.x, y: player.position.y, z: player.position.z });
    let front = 0; while (front < PARKOUR.reach && !holds(ledge, player.position.x + dir.x * front, player.position.z + dir.z * front)) front += .05;
    Object.assign(edge, { x: player.position.x + dir.x * front, y: found.top, z: player.position.z + dir.z * front });
    const close = Math.max(0, front - PARKOUR.near), feet = player.position.y - MOVEMENT.eyeHeight, rest = { x: from.x + dir.x * close, z: from.z + dir.z * close };
    const floor = surfaceAt(rest.x, rest.z, feet + .1); rest.feet = Math.max(floor, found.top - PARKOUR.arms); hangAt = rest;
    if (found.top - floor < 1.5) pulling = true; // chest high from the ground: nothing to hang from, so step straight up
    Object.assign(to, { x: found.x + dir.x * (PARKOUR.inside - .4), y: found.top + MOVEMENT.eyeHeight, z: found.z + dir.z * (PARKOUR.inside - .4) });
    if (!holds(ledge, to.x, to.z)) { to.x = found.x; to.z = found.z; } // a corner: stay where the hands found stone
    // Never come up against another wall: shift toward the middle of the ledge until there is room for the body.
    const room = () => !ledges.some(p => p !== ledge && p.solid && topOf(p, to.x, to.z) > found.top + MOVEMENT.stepHeight && (p.bottom ?? -Infinity) < to.y && (p.contains ? p.contains(to.x, to.z, .56) : Math.abs(to.x - p.x) < p.width / 2 + .56 && Math.abs(to.z - p.z) < p.depth / 2 + .56));
    for (let i = 0, d = Math.hypot(ledge.x - to.x, ledge.z - to.z) || 1, sx = (ledge.x - to.x) / d * .15, sz = (ledge.z - to.z) / d * .15; i < Math.min(14, d / .15) && !room(); i++) { to.x += sx; to.z += sz; }
    phase = 'hang'; t = 0; charged = true; wall = null; player.velocity.set(0, 0, 0);
  }
  let pressed = 0, held = false, spent = false, pulling = false, hangAt = null, hint = null;
  let phase = 'idle', t = 0, charged = true, ledge = null, dir = { x: 0, z: -1 }, speed = 0;
  const from = { x: 0, y: 0, z: 0 }, to = { x: 0, y: 0, z: 0 }, edge = { x: 0, y: 0, z: 0 };
  const topOf = (p, x, z) => p.topAt ? p.topAt(x, z) : p.top;
  const holds = (p, x, z) => p.contains ? p.contains(x, z, 0) : Math.abs(x - p.x) < p.width / 2 && Math.abs(z - p.z) < p.depth / 2;
  /** The ledge the hands would find along d, or null. */
  function findLedge(player, d, low = PARKOUR.low) {
    const feet = player.position.y - MOVEMENT.eyeHeight, x = player.position.x + d.x * PARKOUR.reach, z = player.position.z + d.z * PARKOUR.reach;
    let best = null, bestTop = -Infinity;
    for (const p of ledges) {
      if (!(p.solid || p.grab) || (p.width ?? 1) < 0.8 || (p.depth ?? 1) < 0.8 || !holds(p, x, z)) continue; // rails are not ledges
      const top = topOf(p, x, z);
      if (top - feet >= low && top - feet <= PARKOUR.high && top > bestTop) { best = p; bestTop = top; }
    }
    if (!best) return null;
    // Room to stand up there: nothing solid in the two metres over the edge.
    for (const p of ledges) if (p !== best && p.solid && holds(p, x, z) && topOf(p, x, z) > bestTop + 0.05 && (p.bottom ?? -Infinity) < bestTop + MOVEMENT.eyeHeight) return null;
    return { p: best, top: bestTop, x, z };
  }
  /** What E would take hold of now, trying each way the body may be heading. */
  function findHold(player, ways) {
    for (const d of ways) { const met = findWall(player, d, false); if (met) return { met, d }; }
    for (const d of ways) { const found = findLedge(player, d); if (found) return { found, d }; }
    return null;
  }
  /** A rough wall ahead of a leap, still out of reach: time to press E. */
  const coming = player => { const n = Math.hypot(leapVel.x, leapVel.z) || 1; return walls.some(w => { if (w.run || w.off?.() || (w === barred && barTime > 0)) return false; const p = at(w, player.position); return p.out > 0 && p.out < 5 && Math.abs(p.u) < w.w / 2 && p.v > 0 && p.v < w.h && -(leapVel.x * w.nx + leapVel.z * w.nz) / n > .5; }); };
  const api = {
    /** What to tell the player: 'grab' (E would catch), 'wall' (on one), 'hang' (from an edge), or null. */
    get hint() { return phase === 'wall' ? 'wall' : phase === 'hang' && !pulling ? 'hang' : phase === 'climb' || phase === 'hang' || phase === 'run' ? null : hint; },
    get phase() { return phase; },
    /** True while a dash is ready in this jump. */
    get charged() { return charged; },
    /** 0..1 through the grab and climb, for the pose; where the hands are. */
    get progress() { return phase === 'hang' ? 0 : phase === 'climb' ? Math.min(1, t / PARKOUR.climb) : 0; },
    get edge() { return phase === 'hang' || phase === 'climb' ? edge : null; },
    get facing() { return phase === 'wall' ? Math.atan2(-wall.nx, -wall.nz) : Math.atan2(dir.x, dir.z); },
    get dashTime() { return phase === 'dash' ? t : 0; },
    /** On a wall: what to draw. travelled: metres climbed, for the hands' rhythm; side: the wall is on the body's left (+1) or right (-1). */
    get wall() { return wall && (phase === 'wall' || phase === 'run') ? { mode: phase, x: wallPoint(wall, u, 0).x, z: wallPoint(wall, u, 0).z, nx: wall.nx, nz: wall.nz, travelled, side: runDir, facing: phase === 'wall' ? Math.atan2(-wall.nx, -wall.nz) : Math.atan2(wall.nz * runDir, -wall.nx * runDir) } : null; },
    get drive() { return phase === 'leap' ? { velocity: leapVel, blockJump: false } : phase === 'dash' ? { velocity: { x: dir.x * PARKOUR.dashSpeed, z: dir.z * PARKOUR.dashSpeed }, blockJump: true } : null; },
    /** input: { moveX, moveZ (world, 0..1), look: {x, z}, up?, right? (the raw keys, -1..1), fast?, grab? (E is down) }. Returns { owns, event: 'grab' | 'dash' | 'climb' | 'run' | 'leap' | null }. */
    update(dt, input, player) {
      const move = Math.hypot(input.moveX, input.moveZ), moveDir = move > .1 ? { x: input.moveX / move, z: input.moveZ / move } : null;
      if (input.grab && !held) { pressed = PARKOUR.grab; spent = false; } else pressed = Math.max(0, pressed - dt);
      held = Boolean(input.grab); hint = null;
      if (phase === 'hang' || phase === 'climb') {
        const moved = topOf(ledge, to.x, to.z) - edge.y; if (moved) { for (const p of [edge, from, to, player.position]) p.y += moved; hangAt.feet += moved; } // the stone is rising or sinking, and the hands with it
        if (!holds(ledge, to.x, to.z)) { phase = 'idle'; player.velocity.set(0, 0, 0); return { owns: false, event: null }; } // it crumbled in the hands
        const jump = player.jumpBuffer > 0; t += dt; player.velocity.set(0, 0, 0); player.grounded = false; player.jumpBuffer = 0;
        if (phase === 'hang') {
          const toward = input.moveX * dir.x + input.moveZ * dir.z, up = input.up ?? toward;
          if (up > .3 || toward > .5 || jump) pulling = true;
          else if (up < -.3 && !pulling || hangAt.feet < surfaceAt(hangAt.x, hangAt.z, hangAt.feet + .4) - .05) { spent = true; phase = 'idle'; return { owns: false, event: null }; } // S lets go; so does ground coming up underfoot
          if (pulling && t >= PARKOUR.hang) { Object.assign(from, { x: player.position.x, y: player.position.y, z: player.position.z }); phase = 'climb'; t = 0; }
          else if (!pulling) { const k = 1 - Math.exp(-16 * dt), p = player.position; p.x += (hangAt.x - p.x) * k; p.z += (hangAt.z - p.z) * k; p.y += (hangAt.feet + MOVEMENT.eyeHeight - p.y) * k; }
          return { owns: true, event: null };
        }
        const k = Math.min(1, t / PARKOUR.climb), up = 1 - (1 - Math.min(1, k / .7)) ** 2, over = Math.max(0, (k - .45) / .55) ** 1.5; // up first, then over
        player.position.set(from.x + (to.x - from.x) * over, from.y + (to.y - from.y) * up, from.z + (to.z - from.z) * over);
        if (k >= 1) { phase = 'idle'; player.grounded = true; player.coyote = .12; if (moveDir) { player.velocity.x = dir.x * speed; player.velocity.z = dir.z * speed; } }
        return { owns: true, event: null };
      }
      barTime = Math.max(0, barTime - dt);
      if (phase === 'wall') {
        if (wall.off?.()) { wall = null; phase = 'idle'; return { owns: false, event: null }; }
        player.velocity.set(0, 0, 0); player.grounded = false;
        // On the wall W is always up, and D is the camera's right, even just after a leap to the wall behind you.
        const facing = -(input.look.x * wall.nx + input.look.z * wall.nz) > -.2 ? 1 : -1;
        const up = input.up ?? -(input.moveX * wall.nx + input.moveZ * wall.nz), sideways = input.right !== undefined ? input.right * facing : input.moveX * wall.nz - input.moveZ * wall.nx;
        if (player.jumpBuffer > 0) {
          if (Math.abs(sideways) > .6) { const s = Math.sign(sideways); leap(player, wall.nz * s * 6.5 + wall.nx * .6, -wall.nx * s * 6.5 + wall.nz * .6, 6); barTime = .18; }
          else leap(player, wall.nx * PARKOUR.leapSpeed, wall.nz * PARKOUR.leapSpeed);
          return { owns: false, event: 'leap' };
        }
        if (up > .3 && wall.h - v <= 1.7) { const into = { x: -wall.nx, z: -wall.nz }; stick(player, PARKOUR.hold); const found = findLedge(player, into, -.1); // from the wall itself, however near the top the hands caught it
          if (found) { mantle(found, into, player, true); return { owns: true, event: 'grab' }; } }
        const nu = u + sideways * PARKOUR.climbSide * dt, nv = v + up * (input.fast ? PARKOUR.climbFast : PARKOUR.climbUp) * dt, was = { u, v };
        if (inLane(wall, nu, v)) u = nu;
        if (inLane(wall, u, nv)) v = nv; else if (nv < 0 && up < -.3) { stick(player, PARKOUR.hold + .2); wall = null; phase = 'idle'; return { owns: false, event: null }; } // climbed down to the foot
        travelled += Math.hypot(u - was.u, v - was.v); stick(player, PARKOUR.hold);
        return { owns: true, event: null };
      }
      if (phase === 'run') {
        runTime += dt; u += runDir * PARKOUR.runSpeed * dt; v += (PARKOUR.runLift - runTime * PARKOUR.runDrop) * dt;
        const along = { x: wall.nz * runDir, z: -wall.nx * runDir };
        if (player.jumpBuffer > 0) { leap(player, along.x * 8 + wall.nx * 3, along.z * 8 + wall.nz * 3, 8.8); return { owns: false, event: 'leap' }; }
        if (wall.off?.() || runTime > PARKOUR.run || Math.abs(u) > wall.w / 2 || v < -.5 || !moveDir) { leap(player, along.x * PARKOUR.runSpeed, along.z * PARKOUR.runSpeed, 1.5, PARKOUR.leap - .2); return { owns: false, event: null }; }
        stick(player, .62); player.velocity.set(along.x * PARKOUR.runSpeed, 0, along.z * PARKOUR.runSpeed); player.grounded = false;
        return { owns: true, event: null };
      }
      if (phase === 'leap' && ((t += dt) >= PARKOUR.leap || (player.grounded && t > .05))) phase = 'idle';
      // Smooth walls: brush along one in mid-air to run on it.
      const heading = phase === 'dash' ? dir : phase === 'leap' && !moveDir ? { x: leapVel.x / (Math.hypot(leapVel.x, leapVel.z) || 1), z: leapVel.z / (Math.hypot(leapVel.x, leapVel.z) || 1) } : moveDir;
      // Rough walls and edges: E, pressed on the ground or in the air, or kept down through a jump.
      const ways = [heading, phase === 'leap' ? { x: leapVel.x / (Math.hypot(leapVel.x, leapVel.z) || 1), z: leapVel.z / (Math.hypot(leapVel.x, leapVel.z) || 1) } : null, input.look].filter(Boolean);
      const hold = findHold(player, ways), eager = pressed > 0, catching = hold && (eager || (held && !spent && !player.grounded && (hold.met || player.velocity.y <= PARKOUR.maxRise)));
      if (hold || (phase === 'leap' && coming(player))) hint = 'grab';
      const met = catching && hold.met || (heading && findWall(player, heading, true)) || (phase === 'leap' && findWall(player, { x: leapVel.x / 7, z: leapVel.z / 7 }, true));
      if (met) {
        wall = met.w; u = met.u; v = Math.max(0, met.v); charged = true; player.jumpBuffer = 0; t = 0; pressed = 0;
        if (wall.run) { phase = 'run'; runDir = met.dir; runTime = 0; } else phase = 'wall';
        stick(player, wall.run ? .62 : PARKOUR.hold); player.grounded = false; player.velocity.set(0, 0, 0);
        return { owns: true, event: wall.run ? 'run' : 'climb' };
      }
      if (catching) { mantle(hold.found, hold.d, player); return { owns: true, event: 'grab' }; }
      if (player.grounded) { charged = true; if (phase === 'dash') phase = 'idle'; }
      if (phase === 'dash') {
        t += dt;
        if (t >= PARKOUR.dash) { phase = 'idle'; player.velocity.y = PARKOUR.dashLift; }
        else player.velocity.y = GRAVITY * dt; // the controller takes exactly this away: level flight
      }
      if (player.grounded) return { owns: false, event: null };
      // Gale dash: jump again in the air.
      if ((phase === 'idle' || (phase === 'leap' && t > .12)) && charged && player.jumpBuffer > 0 && !(player.coyote > 0)) {
        const feet = player.position.y - MOVEMENT.eyeHeight, drop = feet - surfaceAt(player.position.x, player.position.z, feet + .1);
        if (player.velocity.y < 0 && drop < -player.velocity.y * PARKOUR.landing + .1) return { owns: false, event: null };
        dir = moveDir || { x: input.look.x, z: input.look.z }; phase = 'dash'; t = 0; charged = false;
        player.jumpBuffer = 0; player.jumpCut = true; player.velocity.y = GRAVITY * dt;
        return { owns: false, event: 'dash' };
      }
      return { owns: false, event: null };
    },
    reset() { pressed = 0; spent = held; pulling = false; hint = null; phase = 'idle'; t = 0; charged = true; ledge = wall = barred = null; travelled = 0; },
  };
  return api;
}
