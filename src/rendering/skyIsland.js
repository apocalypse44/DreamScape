import { SKY, SKY_MAIN, SKY_PLATFORMS, SKY_JUMPS, SKY_SECRET, SKY_SHRINE, SKY_SHRINE_RAILS,
  SKY_RAMP, SUMMIT_DOOR, SKY_DOOR, SKY_LAKE, SKY_RIVERS, createSkyJourney } from '../models/skyIsland.js';
import { loadModel } from './models.js';
import { cloverGroundTexture } from './cloverDressing.js';
import { fallWater, lakeWater, linear } from './skyWater.js';
import { skySanctum, SANCTUM_COLUMNS, springBasin, islandRoots } from './skyMasonry.js';
import { flagstones } from './diamondMasonry.js';
import { masonryMaterial, PAINT } from './masonry.js';
import { repaint } from './repaint.js';
import { gem, gemColor, paint } from './gems.js';
import { createSoftDot, sfx } from './fx.js';
import { createSkyGardenDetails, createStarlightTexture } from './skyGardenDetails.js';
import { signMaterial, signLines, pennant } from './signs.js';
import { createVineDecor } from './cloverVines.js';
import { cloverShapes } from './kingdomGates.js';
import { gateFrame } from './stonework.js';

export function createSkyIsland({ scene, world, onReady }) {
  const root = new THREE.Group(); root.name = 'Clover floating sky garden'; scene.add(root);
  // Falls, lake and spray: outside root so camera rays ignore the water; grouped so they can be hidden together.
  const water = new THREE.Group(); water.name = 'Sky Garden falls and lake'; scene.add(water);
  const journey = createSkyJourney(), colliders = [];
  const details = createSkyGardenDetails({root,world,onReady});colliders.push(...details.colliders);
  const rock = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide });
  const grass = new THREE.MeshLambertMaterial({ map: cloverGroundTexture(world) });
  const gold = paint(0xbd8a2e), ruinStone = paint(0xa9b592), gateStone = paint(0xd2bf9b); // both stones are laid again by repaint below
  const glowing = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
  /** Masonry and its glowing parts. The camera's rays skip them: plain hidden boxes stand in where a wall should stop it. */
  function lay({ solid, light }, x, y, z, yaw = 0) {
    for (const [g, m] of [[solid, masonryMaterial()], [light, glowing]]) if (g) { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.rotation.y = yaw; o.castShadow = o.receiveShadow = m !== glowing; o.raycast = () => {}; root.add(o); }
  }
  const blocker = (geometry, x, y, z) => { const o = new THREE.Mesh(geometry, gold); o.position.set(x, y, z); o.visible = false; root.add(o); };
  // Briars live outside root (like the water) so the camera's obstacle rays skip ~900 vine pieces.
  const briars = new THREE.Group(); briars.name = 'Sky Garden briars'; scene.add(briars);
  const vines = createVineDecor({ root: briars, world });
  // A gold four-leaf inlay (emerald inside, and a gold ring) just above a grass top.
  const inlayGold = gold.clone(), inlayIvory = paint(0x2f7d44);
  for (const [m, o] of [[inlayGold, -2], [inlayIvory, -3]]) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = o; }
  function inlay(x, top, z, size, ring = 0) {
    const flat = (geometry, material) => { geometry.rotateX(-Math.PI / 2); const m = new THREE.Mesh(geometry, material); m.position.set(x, top + .02, z); root.add(m); };
    flat(new THREE.ShapeGeometry(cloverShapes(size)), inlayGold);
    flat(new THREE.ShapeGeometry(cloverShapes(size * .88)), inlayIvory);
    if (ring) flat(new THREE.RingGeometry(ring, ring + .35, 64), inlayGold);
  }
  function mesh(geometry, material, x, y, z) {
    const m = new THREE.Mesh(geometry, material); m.position.set(x,y,z);
    m.castShadow = m.receiveShadow = true; root.add(m); return m;
  }
  // Craggy floating rock: the outline is subdivided, then each lower ring shrinks with
  // per-vertex jitter so the underside tapers into an uneven root-like point. The top ring
  // stays the exact collision outline. Bands go soil -> rock -> dark underside.
  const BANDS = [0x5f8a3c, 0x8a7a5c, 0x8d8371, 0x7b776e, 0x62686b, 0x4e5a62].map(linear);
  const vineMat = paint(0x4d7a34);
  function island(p, decorate = true, parent = root) {
    const vertices = [], colors = [], h = p.top - p.bottom;
    const outline = p.outline.flatMap(([x, z], i) => {
      const [nx, nz] = p.outline[(i + 1) % p.outline.length];
      return [0, 1, 2].map(k => [x + (nx - x) * k / 3, z + (nz - z) * k / 3]);
    });
    const levels = [[0.003, 1], [0.1, 1.05], [0.3, 0.9], [0.55, 0.66], [0.8, 0.38], [1, 0.14]];
    const rings = levels.map(([depth, scale], r) => outline.map(([x, z], i) => {
      let jitter = r === 0 ? 1 : 0.82 + world.hash(i + p.z, r * 31 + p.x) * 0.36;
      if (p === SKY_MAIN && r) jitter = Math.min(jitter, .99 / scale); // no crag pokes through the falls
      const sag = r === 0 ? 0 : (world.hash(i * 7 + p.x, r + p.z) - 0.5) * h * 0.08;
      return [x * scale * jitter, p.top - depth * h + sag, z * scale * jitter];
    }));
    const n = outline.length;
    for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      const color = BANDS[r].clone().multiplyScalar(0.8 + world.hash(i, r + 1220 + p.z) * 0.35);
      for (const pt of [rings[r][i], rings[r][j], rings[r + 1][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]]) {
        vertices.push(...pt); colors.push(color.r, color.g, color.b);
      }
    }
    // Close the pointed underside so the island is solid when seen from below.
    const tip = [(world.hash(p.x, p.z) - 0.5) * 2, p.bottom - h * 0.12, (world.hash(p.z, p.x) - 0.5) * 2];
    const last = rings[rings.length - 1], under = BANDS[5];
    for (let i = 0; i < n; i++) {
      vertices.push(...last[i], ...last[(i + 1) % n], ...tip);
      for (let k = 0; k < 3; k++) colors.push(under.r, under.g, under.b);
    }
    const geometry = new THREE.BufferGeometry(); geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
    geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3)); geometry.computeVertexNormals();
    parent.add(mesh(geometry,rock,p.x,0,p.z));
    const shape = new THREE.Shape(); p.outline.forEach(([x,z],i) => i ? shape.lineTo(x,-z) : shape.moveTo(x,-z)); shape.closePath();
    const cap = new THREE.ShapeGeometry(shape); cap.rotateX(-Math.PI/2);
    const pos = cap.attributes.position, uv = cap.attributes.uv;
    for(let i=0;i<pos.count;i++) uv.setXY(i,(p.x+pos.getX(i))/12,(p.z+pos.getZ(i))/12);
    parent.add(mesh(cap,grass,p.x,p.top,p.z));
    if (decorate) {
      p.outline.forEach(([x,z],i) => {
        // Briars with thorns, blue roses and clover leaves hang from every other rim corner.
        if (i%2===0) { const len=Math.hypot(x,z)||1; for(let k=0;k<3;k++)
          vines.hang(p.x+x*0.97+(-z/len)*(k-1)*0.6,p.top-0.25,p.z+z*0.97+(x/len)*(k-1)*0.6,x/len,z/len,2.4+k*0.9+world.hash(i,k+p.z)*1.2,i*3+k); }
      });
    }
  }
  [SKY_MAIN, SKY_SECRET, ...SKY_JUMPS].forEach(p => island(p));
  // Small unreachable fragments frame the island without offering a ground route.
  // Each drifts on its own slow bob, with a flowering shrub on top and hanging roots.
  const fragments = [];
  for (const [x,z,y,r] of [[-30,13,56,3],[-32,-18,72,2],[13,31,59,3],[30,22,49,2],[-10,-32,78,2.5]]) {
    const outline=Array.from({length:7},(_,i)=>[Math.cos(i*Math.PI*2/7)*r*(0.85+world.hash(i,z)*0.3),Math.sin(i*Math.PI*2/7)*r*(0.85+world.hash(z,i)*0.3)]);
    const group = new THREE.Group(); root.add(group);
    const f = {x:SKY.x+x,z:SKY.z+z,top:y,bottom:y-r*3,outline};
    island(f,false,group);
    for(let k=0;k<3;k++){
      const hang=mesh(new THREE.ConeGeometry(0.1,1.6+k*0.6,4),vineMat,f.x+outline[k*2][0]*0.9,y-1-k*0.3,f.z+outline[k*2][1]*0.9);
      hang.rotation.z=Math.PI; group.add(hang);
    }
    fragments.push({group,phase:world.hash(x,z)*6.28,x:f.x,z:f.z,top:y,scale:r*0.9});
  }
  // The Clover Sanctum: a carved terrace with four towers, an open gilded dome over the crystal and a grand stair (skyMasonry.js).
  const local = r => ({ x: r.x - SKY_SHRINE.x, z: r.z - SKY_SHRINE.z, width: r.width, depth: r.depth });
  lay(skySanctum({ size: 11.9, rise: 4, rails: SKY_SHRINE_RAILS.map(local), stair: local(SKY_RAMP) }), SKY_SHRINE.x, 64, SKY_SHRINE.z);
  blocker(new THREE.BoxGeometry(12,3.9,12),SKY_SHRINE.x,65.95,SKY_SHRINE.z);
  for (const [sx,sz] of [[-1,-1],[1,-1],[-1,1],[1,1]]) {
    const x=SKY_SHRINE.x+sx*6, z=SKY_SHRINE.z+sz*6;
    blocker(new THREE.CylinderGeometry(1.2,1.2,13,8),x,70.5,z);
    colliders.push({x,z,radius:1.3,minY:64,maxY:80});
    if (sz>0) { const cloth=pennant('clover', 'CLOVER'); cloth.position.set(x,74.2,z+1.42); root.add(cloth); } // the front pair faces the arrival
  }
  for (const [x,z] of SANCTUM_COLUMNS) colliders.push({x:SKY_SHRINE.x+x,z:SKY_SHRINE.z+z,radius:.42,minY:68,maxY:74});
  const crest=new THREE.Group(); crest.position.set(SKY_SHRINE.x,82.2,SKY_SHRINE.z); root.add(crest);
  crest.add(new THREE.Mesh(new THREE.ExtrudeGeometry(cloverShapes(4.6),{depth:.22,bevelEnabled:false}).center(),paint(0x3fa95a,{emissive:linear(0x1d6b2a)})),
    new THREE.Mesh(new THREE.TorusGeometry(3.15,.16,8,48),gold));
  const roots=islandRoots(20,24); lay(roots,SKY.x,64,SKY.z);
  function obstacle(x,z,w,h,d,y=64) {
    mesh(new THREE.BoxGeometry(w,h,d),ruinStone,SKY.x+x,y+h/2,SKY.z+z);
    mesh(new THREE.BoxGeometry(w+.25,.18,d+.25),ruinStone,SKY.x+x,y+h+.09,SKY.z+z); // capstone
    colliders.push({x:SKY.x+x,z:SKY.z+z,radius:Math.hypot(w,d)/2,minY:y,maxY:y+h});
  }
  // Open ruins enclose a grove while keeping the portal and shrine approaches clear.
  for(const [x,z,h] of [[-19,12,2.5],[4,17.5,1.7],[-15,-12,3],[12,-17,2.2]]) obstacle(x,z,1,h,1);
  obstacle(15,11,0.8,0.9,4);
  for(let i=0;i<3;i++) { const b=mesh(new THREE.BoxGeometry(1.4,0.55,0.9),ruinStone,SKY.x-12+i*1.6,64.275,SKY.z+15); b.rotation.y=i*0.4; }
  // Flagstone paths from the gate to the stair, the ruins, each spring and the ledges.
  const path = (points, width) => points.slice(1).map((b, i) => { const a = points[i], L = Math.hypot(b[0]-a[0], b[1]-a[1]), ux = (b[0]-a[0])/L, uz = (b[1]-a[1])/L;
    return { length: L, width, step: 1.1, rgb: PAINT.marble, alt: PAINT.sageTrim, at: (s, t) => [SKY.x+a[0]+ux*s-uz*t, SKY.z+a[1]+uz*s+ux*t],
      skip: (x, z) => !SKY_MAIN.contains(x, z, -.4) || (Math.abs(x-SKY_RAMP.x)<3.3 && z<SKY.z+5.6 && z>SKY.z-18) || (i > 0 && Math.hypot(x-SKY.x-a[0], z-SKY.z-a[1]) < width*.55) }; });
  const spring = k => [SKY_RIVERS[k].stand.x-SKY.x+SKY_RIVERS[k].nx*.8, SKY_RIVERS[k].stand.z-SKY.z+SKY_RIVERS[k].nz*.8];
  lay({ solid: flagstones([...path([[0,12.6],[-2,8.5],[-5,5.4]],3), ...path([[-6.5,7.6],[-12.5,8],spring(3)],2), ...path([[0,8.6],[9,6],[14.5,-2],[20,-8.4]],2), ...path([[2.5,8.4],spring(2)],2), ...path([[13.4,0],spring(1)],2), ...path([[14,-3],[10,-7.5],spring(0)],2)], () => 0, .045) }, 0, 64, 0);
  const crystals=[], gardenLights=[];
  const shine=(m,k)=>m.material.color.copy(m.userData.tone).multiplyScalar(k);
  function crystal(x,y,z,size,color) {
    const mat=new THREE.MeshBasicMaterial({vertexColors:true}); mat.color.copy(gemColor(color));
    const m=mesh(gem(new THREE.OctahedronGeometry(size),{spectrum:.12}),mat,x,y,z); m.scale.y=1.7; m.castShadow=false; m.userData.tone=gemColor(color);
    crystals.push({mesh:m,y}); return m;
  }
  inlay(SKY_SHRINE.x,68,SKY_SHRINE.z,7.4); // stem 5.9 m inside the 6 m terrace
  const shrineCrystal=crystal(SKY_SHRINE.x,71.25,SKY_SHRINE.z,1.45,0x37d8b4);
  const shrineGlow=new THREE.PointLight(0x8ef5da,0.45,15);
  shrineGlow.position.set(SKY_SHRINE.x,71,SKY_SHRINE.z);root.add(shrineGlow);
  const orbit=mesh(new THREE.TorusGeometry(2.3,0.065,6,48),gold,SKY_SHRINE.x,71,SKY_SHRINE.z);
  orbit.rotation.x=Math.PI/2.4;
  colliders.push({x:SKY_SHRINE.x,z:SKY_SHRINE.z,radius:2,minY:68,maxY:72});
  // Shrine trigger surrounds the pedestal, so the player never needs to enter it.
  for(const [x,z] of SANCTUM_COLUMNS) gardenLights.push(crystal(SKY_SHRINE.x+x*.96,75.75,SKY_SHRINE.z+z*.96,0.24,0x58e08a)); // hung under the ring
  crystal(SKY_SECRET.x,70,SKY_SECRET.z,0.8,0x9a7bff);
  // Sizes keep the stem (0.8 x size) inside each top: ledge octagons are 2.31 m to a flat edge.
  for(const j of SKY_JUMPS) inlay(j.x,j.top,j.z,2.8);
  inlay(SKY_SECRET.x,SKY_SECRET.top,SKY_SECRET.z,6.2,4.4);
  vines.done(); onReady?.(briars);
  // The four rivers: a spring, a channel to the rim and a fall into the lake below, each in its kingdom's colour.
  // They sleep as trickles until their light is poured in (models/skyIsland.js).
  const fallHeight=64.06-SKY_LAKE.level, waters=[], flow=[0,0,0,0], RUN=4.1, MOUTH=4.6;
  const flat=(geometry,material,x,y,z)=>{const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.renderOrder=1;water.add(m);waters.push(material);return m;};
  const rivers=SKY_RIVERS.map((r,i)=>{
    lay({solid:springBasin(RUN-.5,MOUTH)},r.basin.x,64,r.basin.z,r.yaw);
    colliders.push({x:r.basin.x,z:r.basin.z,radius:1.45,minY:64,maxY:65.4});
    const basin=flat(new THREE.CircleGeometry(1.18,20).rotateX(-Math.PI/2),lakeWater(r.basin.x,r.basin.z,1.2),r.basin.x,64.5,r.basin.z);
    const channel=new THREE.PlaneGeometry(1,RUN-1,6,10),cp=channel.attributes.position; // widens toward the rim
    for(let k=0;k<cp.count;k++){const t=.5-cp.getY(k)/(RUN-1);cp.setXYZ(k,cp.getX(k)*(.95+(MOUTH-.95)*t*t),t<.08?.42:.07,1+t*(RUN-1));}
    const stream=flat(channel,fallWater(9,r.color),r.basin.x,64,r.basin.z);stream.rotation.y=r.yaw;
    const geo=new THREE.PlaneGeometry(MOUTH,fallHeight,8,48),fp=geo.attributes.position;
    // Fans out and arcs away from the rim. Clamp: float32 rounding makes the top row slightly negative, and sqrt(<0) is NaN.
    for(let k=0;k<fp.count;k++){const drop=Math.max(0,(fallHeight/2-fp.getY(k))/fallHeight),u=fp.getX(k)/MOUTH*2;fp.setX(k,fp.getX(k)*(1+drop*.75));fp.setZ(k,Math.sqrt(drop)*r.arc+(1-u*u)*.7*Math.min(1,drop*4));}
    geo.computeBoundingSphere();
    const fall=flat(geo,fallWater(fallHeight,r.color,{sway:true}),r.lip.x,SKY_LAKE.level+fallHeight/2,r.lip.z);fall.rotation.y=r.yaw;
    const heart=crystal(r.basin.x,66.3,r.basin.z,.42,r.color);
    // Its dew-light: a small gem under a thin beam until it is found, then at the traveller's shoulder.
    const light=new THREE.Group();light.position.set(r.light.x,r.light.top+1.3,r.light.z);scene.add(light);
    const beam=new THREE.Mesh(new THREE.CylinderGeometry(.1,.45,9,10,1,true).translate(0,3.4,0),new THREE.MeshBasicMaterial({color:linear(r.color),transparent:true,opacity:.42,depthWrite:false,side:THREE.DoubleSide}));
    const core=new THREE.Mesh(gem(new THREE.OctahedronGeometry(.34)),new THREE.MeshBasicMaterial({vertexColors:true,color:linear(r.color).multiplyScalar(1.7)}));light.add(beam,core);
    return {r,basin,stream,fall,heart,light,beam};
  });
  const falls=SKY_RIVERS.map(r=>r.landing);
  const lakeMat=lakeWater(SKY_LAKE.x,SKY_LAKE.z,28,SKY_RIVERS.map(r=>({...r.landing,color:r.color})));
  flat(new THREE.CircleGeometry(28.2,96).rotateX(-Math.PI/2),lakeMat,SKY_LAKE.x,SKY_LAKE.level,SKY_LAKE.z).renderOrder=0;
  const sprayGeo=new THREE.BufferGeometry(),sprayPositions=new Float32Array(240*3);
  sprayGeo.setAttribute('position',new THREE.BufferAttribute(sprayPositions,3));
  const spray=new THREE.Points(sprayGeo,new THREE.PointsMaterial({color:0xe2f4f1,map:createSoftDot(),size:0.6,transparent:true,opacity:0.5,depthWrite:false})); spray.frustumCulled=false; water.add(spray);
  const placements=[];
  for(const [x,z,model,height] of [[-10,17,'CommonTree_2',7],[15.5,14.5,'CommonTree_3',6],[-18,-8,'CommonTree_1',6],
    [15,-14,'Pine_1',6],[-12,-19.5,'Pine_2',5],[-20.5,-1,'CommonTree_2',5]]) {
    placements.push({x,z,model,height}); colliders.push({x:SKY.x+x,z:SKY.z+z,radius:0.8,minY:64,maxY:64+height});
    for(let i=0;i<10;i++) {
      const a=i*2.4,r=1.6+world.hash(i,z+1660)*2;
      placements.push({x:x+Math.cos(a)*r,z:z+Math.sin(a)*r,model:['Flower_4_Group','Clover_2','Bush_Common','Rock_Medium_1'][i%4],height:[0.5,0.3,0.9,0.6][i%4]});
    }
  }
  loadModel(encodeURI('assets/Stylized Nature MegaKit[Standard]/glTF/Bush_Common_Flowers.gltf'),1).then(({object})=>{
    for(const f of fragments){const b=object.clone(true);b.scale.setScalar(f.scale);b.position.set(f.x,f.top-0.05,f.z);f.group.add(b);}
    onReady?.(root);
  }).catch(error=>console.warn('Sky fragment shrubs unavailable.',error));
  for(const model of new Set(placements.map(p=>p.model))) loadModel(encodeURI(`assets/Stylized Nature MegaKit[Standard]/glTF/${model}.gltf`),1)
    .then(({object})=>{
      for(const p of placements.filter(p=>p.model===model && SKY_MAIN.contains(SKY.x+p.x,SKY.z+p.z))) {
        const copy=object.clone(true); copy.scale.setScalar(p.height); copy.position.set(SKY.x+p.x,63.98,SKY.z+p.z);
        copy.rotation.y=world.hash(p.x,p.z+1700)*Math.PI*2; root.add(copy);
      }
      onReady?.(root);
    }).catch(error=>console.warn(`Sky garden ${model} unavailable.`,error));
  const portalMaterial = new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,
    uniforms:{uTime:{value:0},uCharge:{value:0}},
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform float uTime,uCharge; varying vec2 vUv; void main(){
      vec2 p=(vUv-vec2(.5,.46))*vec2(1.,.9); float r=length(p); float a=atan(p.y,p.x);
      float swirl=.5+.5*sin(a*3.-r*24.+uTime*1.8); float rings=.5+.5*sin(r*65.-uTime*3.);
      vec3 col=mix(vec3(.035,.13,.18),vec3(.28,.85,.7),swirl*.55+rings*.2);
      float edge=smoothstep(.28,.48,r); col+=edge*vec3(.28,.5,.4);
      col+=uCharge*vec3(.22,.4,.32);
      gl_FragColor=vec4(col,.82);
      #include <tonemapping_fragment>
      #include <encodings_fragment>
    }` });
  const gateKeystones=[];
  function doorway(p,frame) {
    if(frame) {
      // The same carved frame as the summit gateway (stonework.js), in the garden's ivory.
      const { keystone } = gateFrame(root,{x:p.x,z:p.z,floor:p.top,half:4.4,rise:3.2,stone:gateStone,gold});
      gateKeystones.push(keystone);
    }
    const s=new THREE.Shape(); s.moveTo(-3.7,0.05);s.lineTo(3.7,0.05);s.lineTo(3.7,3.2);
    s.absarc(0,3.2,3.7,0,Math.PI,false);s.lineTo(-3.7,0.05);
    const geo=new THREE.ShapeGeometry(s),uv=geo.attributes.uv,pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++) uv.setXY(i,(pos.getX(i)+3.7)/7.4,pos.getY(i)/6.9);
    const door=mesh(geo,portalMaterial,p.x,p.top,p.z); door.castShadow=false;
    door.raycast=()=>{}; // walk-through: the camera's obstacle rays would otherwise snap it into the traveller's head here
    const threshold=mesh(new THREE.BoxGeometry(7.4,0.08,1.6),gateStone,p.x,p.top+0.04,p.z);
    threshold.castShadow=false;
    if(frame) for(const side of [-1,1]) colliders.push({x:p.x+side*4.4,z:p.z,radius:0.62,minY:p.top,maxY:p.top+3.6});
  }
  doorway(SUMMIT_DOOR,false); doorway(SKY_DOOR,true);
  function sign(text,x,y,z,width=4,gap=.75) {
    // Two front-facing panels keep text readable on either approach. Rendering
    // the reverse of one textured plane mirrors its lettering.
    const material=signMaterial('sky',signLines(text),width,1);
    mesh(new THREE.PlaneGeometry(width,1),material,x,y,z+gap);
    const back=mesh(new THREE.PlaneGeometry(width,1),material,x,y,z-gap);back.rotation.y=Math.PI;
  }
  sign('SKY GARDEN · PRESS E',SUMMIT_DOOR.x,25,SUMMIT_DOOR.z,4.5);
  sign('CLOVER SUMMIT · PRESS E',SKY_DOOR.x,65,SKY_DOOR.z,4.5);
  sign('CHEST · STARLIGHT LEDGES →',SKY.x+17.6,66.1,SKY.z-9.6,4.2,.1);
  for(const dx of [-1.5,1.5]) mesh(new THREE.BoxGeometry(.16,2.6,.16),paint(0x6a4527),SKY.x+17.6+dx,65.3,SKY.z-9.6);
  repaint(root,new Map([[ruinStone,{rgb:PAINT.sage,trim:PAINT.sageTrim,block:.8}],[details.masonry,{rgb:PAINT.sage,trim:PAINT.sageTrim,block:.7}],[gateStone,{rgb:PAINT.marble,trim:PAINT.marbleTrim,block:.9}]]),{moving:new Set(gateKeystones)});
  const fade=document.createElement('div');fade.setAttribute('aria-hidden','true');
  Object.assign(fade.style,{position:'fixed',inset:'0',background:'#b2ffec',opacity:'0',pointerEvents:'none',zIndex:'1000'}); document.body.appendChild(fade);
  const hint=document.createElement('div');hint.setAttribute('role','status');
  Object.assign(hint.style,{position:'fixed',bottom:'18%',left:'50%',transform:'translateX(-50%)',padding:'12px 20px',
    background:'rgba(10,35,32,.88)',color:'#d8fbe6',border:'1px solid #81bda3',font:'bold 14px monospace',
    textAlign:'center',maxWidth:'80vw',pointerEvents:'none',zIndex:'20',display:'none'});document.body.appendChild(hint);
  const flightRoot=new THREE.Group();flightRoot.visible=false;scene.add(flightRoot);
  const auraMaterial=new THREE.MeshBasicMaterial({color:0xa3ffdf,transparent:true,opacity:.7,depthWrite:false});
  for(let i=0;i<3;i++){const r=new THREE.Mesh(new THREE.TorusGeometry(1.5+i*.15,.04,6,48),auraMaterial);r.rotation.set(Math.PI/2,i*.7,i);flightRoot.add(r);}
  flightRoot.add(new THREE.PointLight(0xa3ffdf,.9,7));
  const sparkGeometry=new THREE.BufferGeometry(),sparkPositions=new Float32Array(40*3);
  sparkGeometry.setAttribute('position',new THREE.BufferAttribute(sparkPositions,3));
  const sparks=new THREE.Points(sparkGeometry,new THREE.PointsMaterial({map:createStarlightTexture(),color:0xd8fff0,size:.2,transparent:true,opacity:.9,depthWrite:false}));
  sparks.frustumCulled=false;flightRoot.add(sparks);
  const trailGeometry=new THREE.BufferGeometry(),trailPositions=new Float32Array(64*3);
  trailGeometry.setAttribute('position',new THREE.BufferAttribute(trailPositions,3));
  const flightTrail=new THREE.Line(trailGeometry,new THREE.LineBasicMaterial({color:0x9bffe0,transparent:true,opacity:.75,depthWrite:false}));flightTrail.frustumCulled=false;flightTrail.visible=false;scene.add(flightTrail);
  const pulseMaterial=new THREE.MeshBasicMaterial({color:0xbaffdf,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide});
  const pulse=new THREE.Mesh(new THREE.RingGeometry(.8,1,64),pulseMaterial);pulse.rotation.x=-Math.PI/2;scene.add(pulse);
  const shoulder=new THREE.Vector3();let time=0,pulseTime=0,trailHistory=[],travelFov=null;
  return {root,water,colliders,moving:()=>[...crystals.map(c=>c.mesh),...fragments.map(f=>f.group),...gateKeystones,...details.moving,orbit,crest],platforms:SKY_PLATFORMS,journey,flow,
    update(dt,player,keys,state,onTravel) {
      time+=dt; const event=journey.update(dt,player.position,keys.has('KeyE'),state.locked);
      if(event.sound==='light')sfx.pickup();else if(event.sound==='river'){sfx.whoosh();sfx.cure();}
      player.inFlight=Boolean(event.flight);
      if(event.flight){
        const p=event.flight;player.position.set(p.x,p.top+2.05,p.z);player.velocity.set(0,0,0);
        player.grounded=false;player.jumpBuffer=player.coyote=0;state.yaw=p.yaw;state.crouching=false;
        flightRoot.position.set(p.x,p.top+1,p.z);flightRoot.rotation.y+=dt*2;
        flightRoot.scale.setScalar(p.phase==='charge'?.6+.4*p.charge:1);
        for(let i=0;i<40;i++){const a=i*2.4+time,r=1.4+world.hash(i,2030)*.7;
          sparkPositions.set([Math.cos(a)*r,Math.sin(time*2+i)*1.2,Math.sin(a)*r],i*3);}
        sparkGeometry.attributes.position.needsUpdate=true;
        if(p.phase==='charge')trailHistory=[];
        trailHistory.unshift([p.x,p.top+1,p.z]);trailHistory.length=Math.min(trailHistory.length,64);
        for(let i=0;i<64;i++)trailPositions.set(trailHistory[Math.min(i,trailHistory.length-1)],i*3);
        trailGeometry.attributes.position.needsUpdate=true;
      }
      flightRoot.visible=flightTrail.visible=Boolean(event.flight);
      if(event.target){onTravel(event.target);pulseTime=1;pulse.position.set(event.target.x,event.target.top+.15,event.target.z);trailHistory=[];}
      pulseTime=Math.max(0,pulseTime-dt);pulseMaterial.opacity=pulseTime*.6;pulse.scale.setScalar(1+(1-pulseTime)*5);
      fade.style.opacity=String(event.fade);
      const text=state.locked ? event.hint : null;
      if(hint.textContent!==text) hint.textContent=text||'';hint.style.display=text?'block':'none';
      portalMaterial.uniforms.uTime.value=time;for(const m of waters)m.uniforms.uTime.value=time;
      portalMaterial.uniforms.uCharge.value=event.flight?.phase==='charge'?event.flight.charge:0;
      details.update(time,journey.awakened,event.flight?.charge||0);
      for(const c of crystals) {c.mesh.rotation.y+=dt*.35;c.mesh.position.y=c.y+Math.sin(time*1.4+c.y)*.15;}
      let carried=0;
      rivers.forEach((v,i)=>{
        const state=journey.rivers[i],f=flow[i]+=((state===2?1:0)-flow[i])*(1-Math.exp(-dt*1.1));
        v.fall.material.uniforms.uFlow.value=v.stream.material.uniforms.uFlow.value=f;lakeMat.uniforms.uFalls.value[i].z=f;
        shine(v.heart,.35+f*1.1);v.light.visible=state<2;v.beam.visible=state===0;
        if(state===1){const a=time*1.3+carried++*1.7,p=player.position;v.light.position.lerp(shoulder.set(p.x+Math.cos(a)*1.1,p.y+.35+Math.sin(time*2+i)*.15,p.z+Math.sin(a)*1.1),1-Math.exp(-dt*5));}
        else v.light.position.set(v.r.light.x,v.r.light.top+1.3+Math.sin(time*1.6+i)*.15,v.r.light.z);
        v.light.rotation.y=time;
      });
      shine(shrineCrystal,journey.awakened?1.35:.85);
      shrineGlow.intensity=journey.awakened?1.4:0.45;
      gardenLights.forEach(m=>shine(m,journey.awakened?1.5:.5));
      orbit.rotation.z+=dt*.25; crest.rotation.y+=dt*.3; for(const k of gateKeystones) k.rotation.y=Math.sin(time*.6)*.35;
      // Spray billows up and out of each fall's landing churn.
      for(let i=0;i<240;i++) {const f=falls[i%4],full=.35+.65*flow[i%4],t=(time*.45+world.hash(i,1810))%1,a=world.hash(i,1811)*6.28,r=t*(1.5+world.hash(i,1812)*3)*full;
        sprayPositions.set([f.x+Math.cos(a)*r,SKY_LAKE.level+0.2+Math.sin(t*Math.PI)*(1.5+world.hash(i,1813)*3)*full,f.z+Math.sin(a)*r],i*3);}
      for(const f of fragments) f.group.position.y=Math.sin(time*0.45+f.phase)*0.7;
      sprayGeo.attributes.position.needsUpdate=true;
    },
    updateTravelCamera(camera,player){
      const pose=journey.cinematic;if(!pose)return 4.5;
      if(travelFov===null)travelFov=camera.fov;
      const fov=travelFov+7*Math.sin(pose.progress*Math.PI);
      if(Math.abs(camera.fov-fov)>.01){camera.fov=fov;camera.updateProjectionMatrix();}
      const settle=pose.arrival,distance=(pose.river?11:8)-5*settle,height=3*(1-settle);
      camera.position.set(player.position.x+Math.sin(pose.yaw)*distance,player.position.y+height,player.position.z+Math.cos(pose.yaw)*distance);
      camera.lookAt(player.position.x,player.position.y-.3,player.position.z);return distance;
    },
    restoreTravelCamera(camera){if(travelFov!==null){camera.fov=travelFov;camera.updateProjectionMatrix();travelFov=null;}},
    reset(){journey.reset();fade.style.opacity='0';hint.style.display='none';flightRoot.visible=flightTrail.visible=false;pulseTime=0;pulseMaterial.opacity=0;trailHistory=[];time=0;}
  };
}
