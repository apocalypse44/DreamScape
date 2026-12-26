// Anime look for the toon-shaded characters: a dark ink line around the silhouette and a light rim on the edge
// facing the sky. The ink is the "inverted hull": the same mesh drawn again, pushed out along its normals, back faces only.
const VERTEX = `
#include <common>
#include <skinning_pars_vertex>
#include <fog_pars_vertex>
void main() {
  #include <beginnormal_vertex>
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.0);
  // View space, so the model's own scale doesn't matter. Wider with distance: the line keeps its size on screen.
  mvPosition.xyz += normalize(normalMatrix * objectNormal) * clamp(-mvPosition.z * 0.0022, 0.004, 0.03);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const FRAGMENT = `
#include <common>
#include <fog_pars_fragment>
void main() {
  gl_FragColor = vec4(0.012, 0.010, 0.030, 1.0);
  #include <fog_fragment>
}`;
const ink = {};
const inkFor = skinning => ink[skinning] ||= new THREE.ShaderMaterial({
  uniforms: THREE.UniformsUtils.clone(THREE.UniformsLib.fog), vertexShader: VERTEX, fragmentShader: FRAGMENT,
  side: THREE.BackSide, fog: true, skinning,
});

// ponytail: shells of people disposed on a new game stay in this list (hidden, a few KB); prune if resets ever pile up.
const shells = [];
// Far away the line is too thin to see but still costs a second draw of the character.
export function updateOutlines(eye, reach) {
  for (const shell of shells) {
    const m = shell.parent.matrixWorld.elements; // the character's own spot
    shell.visible = !shell.userData.off && Math.hypot(m[12] - eye.x, m[13] - eye.y, m[14] - eye.z) < reach;
  }
}

// Meshes whose name matches `skip` (faces, glows) stay without a line.
export function addOutline(model, skip = /Face|Glow/) {
  const meshes = [];
  model.traverse(o => { if (o.isMesh && !skip.test(o.name) && ![].concat(o.material).every(m => m.isMeshBasicMaterial)) meshes.push(o); });
  for (const mesh of meshes) {
    const skinned = Boolean(mesh.isSkinnedMesh);
    const shell = skinned ? new THREE.SkinnedMesh(mesh.geometry, inkFor(true)) : new THREE.Mesh(mesh.geometry, inkFor(false));
    if (skinned) shell.bind(mesh.skeleton, mesh.bindMatrix);
    shell.name = 'Outline'; shell.frustumCulled = mesh.frustumCulled;
    shells.push(shell);
    mesh.add(shell); // a child at the origin: it moves, hides and is removed with its mesh
  }
}

const RIM = `
  float rim = pow(1.0 - clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0), 3.0);
  rim = smoothstep(0.35, 0.55, rim) * smoothstep(-0.2, 0.6, normal.y);
  outgoingLight += (diffuseColor.rgb * 0.7 + vec3(0.10, 0.12, 0.14)) * rim * min(1.0, dot(reflectedLight.indirectDiffuse, vec3(1.0)) * 4.0);
  gl_FragColor = vec4( outgoingLight, diffuseColor.a );`;
export function addRim(material) {
  material.onBeforeCompile = shader => {
    shader.fragmentShader = shader.fragmentShader.replace('gl_FragColor = vec4( outgoingLight, diffuseColor.a );', RIM);
  };
  return material;
}
