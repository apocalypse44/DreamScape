// Cut crystal and plain paint for Diamond. Crystals are unlit: every facet carries its own brightness, so they read as
// gems at any hour without reflections, transparency or lights. Paints are Lambert with corrected colours: the shiny
// materials they replace bleached to white under Diamond's sky.
const linear = hex => new THREE.Color(hex).convertSRGBToLinear();

/** A faceted copy of a shape: each flat face gets one tone, brighter toward the top. spectrum: 0..1 of rainbow in the facets. */
export function gem(shape, { spectrum = 0 } = {}) {
  const g = shape.index ? shape.toNonIndexed() : shape.clone(); g.computeVertexNormals(); g.computeBoundingBox();
  const p = g.attributes.position, n = g.attributes.normal, color = new Float32Array(p.count * 3), c = new THREE.Color(), { min, max } = g.boundingBox;
  for (let i = 0; i < p.count; i += 3) {
    // Low-sided shapes: both triangles of a flat facet share its normal, and so its tone.
    const x = n.getX(i), y = n.getY(i), z = n.getZ(i), spark = Math.sin(x * 9.1 + y * 5.3 + z * 12.7), face = .72 + .42 * (x * .6 + y * .45 + z * .5) + spark * .3;
    c.setRGB(1, 1, 1); if (spectrum) c.lerp(new THREE.Color().setHSL((Math.atan2(z, x) / (Math.PI * 2) + y * .25 + 1.5) % 1, .9, .62), spectrum);
    for (let k = i; k < i + 3; k++) { const up = (p.getY(k) - min.y) / (max.y - min.y || 1), t = Math.max(.2, face * (.5 + up * .75)); color.set([c.r * t, c.g * t, c.b * t], k * 3); }
  }
  g.setAttribute('color', new THREE.BufferAttribute(color, 3)); g.deleteAttribute('uv'); return g;
}
export const gemColor = linear;
export const gemMaterial = hex => new THREE.MeshBasicMaterial({ color: linear(hex), vertexColors: true });
export const paint = (hex, extra) => new THREE.MeshLambertMaterial({ color: linear(hex), ...extra });
export const goldPaint = () => paint(0xe0a93a, { emissive: linear(0x7a4d10), emissiveIntensity: .45 });

/** A loaded model's shiny materials as matt ones: same picture, no bleaching, cheaper to draw. */
export function matteModel(object, tint = 0xffffff) {
  const made = new Map();
  object.traverse(o => {
    if (!o.isMesh || !o.material.isMeshStandardMaterial) return;
    const m = o.material; if (!made.has(m)) made.set(m, new THREE.MeshLambertMaterial({ map: m.map, color: m.color.clone().multiply(linear(tint)), side: m.side, transparent: m.transparent, opacity: m.opacity, alphaTest: m.alphaTest, vertexColors: m.vertexColors, emissive: m.emissive, emissiveMap: m.emissiveMap }));
    o.material = made.get(m);
  });
  return object;
}
