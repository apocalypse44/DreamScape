// Finishing pass over the drawn frame: a soft glow around bright things everywhere, and the Grimoire Tower's colour
// grade (deeper shadows, warmer lights, richer colour, a light vignette). Off on Low graphics.
// Same pipeline as kamui.js: copy the frame, then draw full-screen quads. The glow is made at a quarter of the size.
const VERTEX = `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const BRIGHT = `
uniform sampler2D tScene; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  vec3 c = 0.25 * (texture2D(tScene, vUv + uTexel).rgb + texture2D(tScene, vUv - uTexel).rgb
    + texture2D(tScene, vUv + uTexel * vec2(1.0, -1.0)).rgb + texture2D(tScene, vUv + uTexel * vec2(-1.0, 1.0)).rgb);
  float peak = max(c.r, max(c.g, c.b));
  gl_FragColor = vec4(c * smoothstep(0.80, 1.0, peak), 1.0);
}`;
const BLUR = `
uniform sampler2D tScene; uniform vec2 uTexel; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tScene, vUv).rgb * 0.227;
  c += (texture2D(tScene, vUv + uTexel * 1.385).rgb + texture2D(tScene, vUv - uTexel * 1.385).rgb) * 0.316;
  c += (texture2D(tScene, vUv + uTexel * 3.231).rgb + texture2D(tScene, vUv - uTexel * 3.231).rgb) * 0.070;
  gl_FragColor = vec4(c, 1.0);
}`;
const COMPOSE = `
uniform sampler2D tScene, tGlow; uniform float uGrade; varying vec2 vUv;
void main() {
  vec3 c = texture2D(tScene, vUv).rgb;
  c += texture2D(tGlow, vUv).rgb * 0.30 * (1.0 - c);
  float lum = dot(c, vec3(0.299, 0.587, 0.114));
  vec3 g = mix(vec3(lum), c, 1.14);
  g = mix(g, g * g * (3.0 - 2.0 * g), 0.30);
  g = mix(g * vec3(0.94, 0.98, 1.08), g * vec3(1.02, 1.00, 0.98), smoothstep(0.15, 0.75, lum));
  vec2 p = vUv - 0.5;
  g *= 1.0 - dot(p, p) * 0.42;
  gl_FragColor = vec4(mix(c, g, uGrade), 1.0);
}`;

export function createFinish(renderer) {
  const size = new THREE.Vector2(), origin = new THREE.Vector2();
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const pass = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: VERTEX, fragmentShader, uniforms,
    depthTest: false, depthWrite: false, toneMapped: false });
  const bright = pass(BRIGHT, { tScene: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const blur = pass(BLUR, { tScene: { value: null }, uTexel: { value: new THREE.Vector2() } });
  const compose = pass(COMPOSE, { tScene: { value: null }, tGlow: { value: null }, uGrade: { value: 0 } });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), compose); quad.frustumCulled = false; scene.add(quad);
  const target = () => new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const a = target(), b = target();
  let frame = null;
  function draw(material, to) { quad.material = material; renderer.setRenderTarget(to); renderer.render(scene, camera); }
  return {
    // grade (0..1): how much of the Tower's colour grade to apply.
    apply(grade) {
      renderer.getDrawingBufferSize(size);
      if (frame?.image.width !== size.x || frame.image.height !== size.y) {
        frame?.dispose();
        frame = new THREE.DataTexture(null, size.x, size.y, THREE.RGBFormat); // allocated on the GPU only
        frame.minFilter = frame.magFilter = THREE.LinearFilter; frame.needsUpdate = true;
        const w = Math.max(1, size.x >> 2), h = Math.max(1, size.y >> 2);
        a.setSize(w, h); b.setSize(w, h);
        bright.uniforms.uTexel.value.set(1 / size.x, 1 / size.y);
      }
      renderer.copyFramebufferToTexture(origin, frame);
      const shadows = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      bright.uniforms.tScene.value = compose.uniforms.tScene.value = frame;
      draw(bright, a);
      for (const spread of [1, 2.2]) {
        blur.uniforms.tScene.value = a.texture; blur.uniforms.uTexel.value.set(spread / a.width, 0); draw(blur, b);
        blur.uniforms.tScene.value = b.texture; blur.uniforms.uTexel.value.set(0, spread / a.height); draw(blur, a);
      }
      compose.uniforms.tGlow.value = a.texture; compose.uniforms.uGrade.value = grade;
      draw(compose, null);
      renderer.shadowMap.autoUpdate = shadows;
    },
  };
}
