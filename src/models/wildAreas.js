// Where each kingdom's lost pages may lie: open ground beside the story's path, never on it. Each area maps two numbers
// in 0..1 onto world x and z; placeWild() then keeps clear of whatever really stands there.
import { spadePosition } from './spade.js';

const span = (a, from, to) => from + a * (to - from);
export const wildAreas = world => ({
  // The woods either side of Clover's terraces, on the ground below them.
  clover: (a, b) => ({ x: a < 0.5 ? span(a * 2, -115, -48) : span(a * 2 - 1, 48, 115), z: span(b, -350, -480) }),
  // Tidewell's farmland, outside the north gate among the windmills.
  heart: (a, b) => world.heart.at(span(a, 2, 102), span(b, 70, 138)),
  // The desert floor between Diamond's roads and districts.
  diamond: (a, b) => world.diamond.at(span(a, 8, 200), span(b, -78, 78)),
  // Spade's back streets, and the ground along the castle's flanks.
  spade: (a, b) => spadePosition(span(a, 6, 196), span(b, -80, 80)),
});
