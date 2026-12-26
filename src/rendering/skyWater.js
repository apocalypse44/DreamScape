// The Sky Garden's water: tinted falls, and the turquoise lake and springs they join. Bright, streaky and cheap: at most
// three noise lookups per pixel, no textures.
/** The light that falls on all the game's water: white by day, blue at night, red in chaos (set by atmosphereEffects.js). */
export const waterMood = { value: new THREE.Color(1, 1, 1) };
const vertex = /* glsl */`
  uniform float uTime, uFlow, uSway;
  varying vec2 vUv; varying vec3 vWorld;
  #include <fog_pars_vertex>
  void main() {
    vUv = uv; vec3 p = position;
    if (uSway > 0.) { p.x *= mix(.3, 1., uFlow); float d = 1. - uv.y; p.x += sin(uv.y * 22. + uTime * 2.6) * .22 * d; p.z += sin(uv.y * 31. + uTime * 4. + uv.x * 6.) * .16 * d; }
    vWorld = (modelMatrix * vec4(p, 1.)).xyz;
    vec4 mvPosition = modelViewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * mvPosition;
    #include <fog_vertex>
  }`;
const head = /* glsl */`
  uniform float uTime, uFlow; uniform vec3 uMood; varying vec2 vUv; varying vec3 vWorld;
  #include <fog_pars_fragment>
  float hash(vec2 p) { p = fract(p * vec2(.1031, .1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
  float noise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
`;
const tail = /* glsl */`
    #include <tonemapping_fragment>
    #include <encodings_fragment>
    #include <fog_fragment>
  }`;
const fallFragment = head + /* glsl */`
  uniform vec3 uTint; uniform float uLength, uRound;
  void main() {
    float fall = 1. - vUv.y, y = pow(fall, .72) * uLength * .17 - uTime * 1.7;
    float wide = vUv.x * mix(4., 11., uFlow) * (1. + uRound * 2.);
    float broad = noise(vec2(wide * .55, y * .55)), ribbon = noise(vec2(wide * 1.7 + broad, y)), thread = noise(vec2(wide * 5., y * 1.6 + 9.));
    float streak = smoothstep(.42, .74, ribbon * .62 + thread * .38), foam = smoothstep(.86, 1., fall + thread * .06) + smoothstep(.03, 0., fall);
    vec3 color = mix(mix(vec3(.01, .13, .27), vec3(.05, .36, .52), broad), uTint * (.45 + broad * .5), .62 * uFlow + .1);
    color = mix(color, mix(vec3(.62, .82, .88), uTint, .18), clamp(streak * streak * .6 + foam * .9, 0., 1.));
    float side = abs(vUv.x - .5), edge = mix(1. - smoothstep(.36 + ribbon * .1, .42 + ribbon * .1, side), 1., uRound);
    gl_FragColor = vec4(color * mix(uMood, vec3(1.), .25), edge * mix(.35 + streak * .5, .82 + streak * .16, uFlow) * mix(1., smoothstep(.30, .62, noise(vec2(vUv.x * 46., y * .22)) + foam * .5), uRound) * (1. - smoothstep(.985, 1., fall) * (1. - uRound)));
` + tail;
const lakeFragment = head + /* glsl */`
  uniform vec4 uFalls[4]; uniform vec3 uTints[4]; uniform vec3 uEdge;
  void main() {
    vec2 p = vWorld.xz; float drift = noise(p * .33 + uTime * .16), web = noise(p * .95 - uTime * .22 + drift * 1.8);
    float r = length(p - uEdge.xy), shore = uEdge.z - r;
    vec3 color = mix(vec3(.004, .11, .17), vec3(.02, .33, .35), clamp(drift * .55 + smoothstep(uEdge.z * .55, uEdge.z, r) * .6, 0., 1.));
    float line = 1. - abs(web * 2. - 1.); color += pow(line, 9.) * vec3(.10, .22, .22);
    float foam = smoothstep(.75, .1, shore + web * .7 - .2) * .8;
    for (int i = 0; i < 4; i++) {
      float d = length(p - uFalls[i].xy), f = uFalls[i].z, ring = sin(d * 2.1 - uTime * 4.6 + web * 1.5);
      color = mix(color, uTints[i], f * .42 * exp(-d * .13));
      foam += smoothstep(1.1 + 2.7 * f, .4, d + web * 1.6) + smoothstep(.62, .95, ring) * exp(-d * .2) * (.25 + .55 * f) * step(.001, uFalls[i].w);
    }
    vec3 view = normalize(cameraPosition - vWorld); color = mix(color, vec3(.20, .46, .58), pow(1. - max(view.y, 0.), 4.) * .55);
    color = mix(color, vec3(.62, .84, .86), clamp(foam, 0., 1.));
    color += step(.985, hash(floor(p * 5.) + floor(uTime * 3.))) * smoothstep(.5, .1, length(fract(p * 5.) - .5)) * .4;
    gl_FragColor = vec4(color * uMood, .96);
` + tail;
export const linear = hex => new THREE.Color(hex).convertSRGBToLinear();
const make = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: vertex, fragmentShader, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: true,
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), uTime: { value: 0 }, uFlow: { value: 1 }, uSway: { value: 0 }, uMood: waterMood, ...uniforms } });

/** A falling sheet `length` metres tall (uv.y 1 at the top). round: wraps a cylinder. sway: a free fall that narrows as it sleeps. */
export const fallWater = (length, tint = 0x8fe6f2, { round = false, sway = false } = {}) => make(fallFragment, { uTint: { value: linear(tint) }, uLength: { value: length }, uRound: { value: +round }, uSway: { value: +sway } });
/** Still water filling a circle; falls: up to four { x, z, color } landing in it, whose strength is falls[i].z of uFalls. */
export function lakeWater(x, z, radius, falls = []) {
  return make(lakeFragment, { uEdge: { value: new THREE.Vector3(x, z, radius) },
    uFalls: { value: [0, 1, 2, 3].map(i => falls[i] ? new THREE.Vector4(falls[i].x, falls[i].z, 0, 1) : new THREE.Vector4(1e4, 1e4, 0, 0)) },
    uTints: { value: [0, 1, 2, 3].map(i => linear(falls[i]?.color ?? 0xffffff)) } });
}
