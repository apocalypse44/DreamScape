import { createGameState } from '../models/state.js';
import { createFixedStepper } from '../models/fixedStep.js';
import { createPlayerController, createSurfaceAt } from '../controllers/player.js';
import { createCameraController } from '../controllers/camera.js';
import { createTravelerCharacter } from '../rendering/travelerCharacter.js';
import { createTravelerCombat } from '../models/travelerCombat.js';
import { createTrainingYard } from './trainingYard.js';
import { createCharacterGallery } from './characterGallery.js';
import { EXPRESSIONS } from '../models/faceExpression.js';
import { createGrapple } from '../models/grapple.js';
import { createCitadelArena, createArenaHud, citadelGround } from './citadelArena.js';
import { createGatehall } from './gatehallArena.js';
import { createFinaleArena, createVoidBlade } from './finaleArena.js';
import { voice } from './voice.js';
import { createSpellBar } from './spellBar.js';
import { createSpellPracticeArea } from './spellPracticeArea.js';
import { spellForKey, PAGES } from '../models/grimoireSpells.js';
import { createGrimoireReveal } from './grimoireReveal.js';
import { createSigil } from '../rendering/sigil.js';
import { createSigilBlade, createSigilSheath } from '../rendering/sigilBlade.js';
import { createParkour } from '../models/parkour.js';
import { createClimbPrompt } from './climbPrompt.js';
import { createHoundChaseArena } from './houndChaseArena.js';

const canvas=document.querySelector('#labCanvas'),status=document.querySelector('#labStatus'),toastBox=document.querySelector('#labToast');
let toastTimer=0;function toast(text){if(!toastBox)return;toastBox.textContent=text;toastBox.classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>toastBox.classList.remove('show'),700);}
async function start(){
  const T=THREE,scene=new T.Scene();scene.background=new T.Color(0xdce7de);scene.fog=new T.Fog(0xdce7de,30,105);
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'});
  renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
  renderer.localClippingEnabled=true; // the forged blade rises out of the grimoire's void
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const camera=new T.PerspectiveCamera(54,innerWidth/innerHeight,.1,130);
  const skyLight=new T.HemisphereLight(0xe9f0df,0x7f907b,.95);scene.add(skyLight);
  const sun=new T.DirectionalLight(0xffebc8,1.4);sun.position.set(-14,25,12);sun.castShadow=true;
  sun.shadow.mapSize.set(1024,1024);sun.shadow.camera.left=sun.shadow.camera.bottom=-32;sun.shadow.camera.right=sun.shadow.camera.top=32;sun.shadow.normalBias=.025;scene.add(sun);
  const {state,keys,pointerButtons,player}=createGameState();state.pitch=-.12;
  const surfaces=[],colliders=[],obstacles=new T.Group();scene.add(obstacles);
  let groundTime=0,living=false,groundDirty=false,inspect=true,portraitYaw=Math.PI+.5,portraitDistance=4.2,portraitHeight=.05,portraitAim=.8;
  const inChasm=(x,z)=>x< -9&&x> -48&&z>22&&z<42; // the sky crossing: only the Tide Hook gets you over
  let chase=null; // made below; the land asks it for the tower plaza's height
  function ground(x,z){
    if(x< -150)return -80; // the finale hangs in the void out west: nothing to stand on but its own fragments
    if(z>56)return chase?.ground(x,z)??-60; // the tower plaza of the hound chase, well south of the clearing
    const far=citadelGround(x,z);if(far!==null)return far; // the Prism Citadel mesa, out past the clearing
    if(x>13&&x<24&&z< -12&&z> -43)return -5;
    if(inChasm(x,z))return -12;
    const hill=Math.max(0,1-Math.hypot((x-12)/8,(z-3)/9));
    const breathe=living?Math.max(0,1-Math.hypot((x+12)/6,(z-8)/6))*.55*Math.sin(groundTime*.8):0;
    return hill*hill*1.6+breathe;
  }
  const groundGeometry=new T.PlaneGeometry(100,100,120,120);groundGeometry.rotateX(-Math.PI/2);
  const groundPositions=groundGeometry.attributes.position,groundColors=[];
  const baseColor=new T.Color(),green=new T.Color(0x91ae83).convertSRGBToLinear(),sand=new T.Color(0xc9c2a0).convertSRGBToLinear();
  for(let i=0;i<groundPositions.count;i++){
    const x=groundPositions.getX(i),z=groundPositions.getZ(i);groundPositions.setY(i,ground(x,z));
    const path=Math.max(0,1-Math.abs(x)/4)*Math.max(0,1-Math.abs(z+12)/32);
    baseColor.copy(green).lerp(sand,path*.7).multiplyScalar(.97+.035*Math.sin(x*1.3+z*.7));groundColors.push(baseColor.r,baseColor.g,baseColor.b);
  }
  groundGeometry.setAttribute('color',new T.Float32BufferAttribute(groundColors,3));groundGeometry.computeVertexNormals();
  const floor=new T.Mesh(groundGeometry,new T.MeshStandardMaterial({vertexColors:true,roughness:1}));floor.receiveShadow=true;scene.add(floor);
  const stone=new T.MeshStandardMaterial({color:0xc8c8b1,roughness:.95}),timber=new T.MeshStandardMaterial({color:0x8c7050,roughness:1});
  function block(x,z,w,d,top,bottom=0,material=stone){
    const mesh=new T.Mesh(new T.BoxGeometry(w,top-bottom,d),material);mesh.position.set(x,(top+bottom)/2,z);mesh.castShadow=mesh.receiveShadow=true;obstacles.add(mesh);
    const platform={x,z,width:w,depth:d,top,bottom,solid:true};surfaces.push(platform);return platform;
  }
  for(let i=0;i<5;i++)block(-3,-8-i*1.15,4.4,1.15,(i+1)*.3);
  block(-3,-14.5,4.4,3,1.5);
  // One continuous sloped box: its visual top and collision use the same rule.
  const ramp={x:-12,z:-15,width:5,depth:12,bottom:-.1,top:2.4,solid:true,topAt:(x,z)=>2.4*Math.max(0,Math.min(1,(-z-9)/12))};surfaces.push(ramp);
  const rampGeo=new T.BoxGeometry(5,1,12),rp=rampGeo.attributes.position;
  for(let i=0;i<rp.count;i++){const z=rp.getZ(i)-15;rp.setY(i,rp.getY(i)>0?ramp.topAt(-12,z):-.1);}rampGeo.computeVertexNormals();
  const rampMesh=new T.Mesh(rampGeo,stone);rampMesh.position.set(-12,0,-15);rampMesh.castShadow=rampMesh.receiveShadow=true;obstacles.add(rampMesh);
  block(-12,-23,5,4,2.4);
  block(7,-9,5,1,2.7);for(let x=5;x<=9;x+=.7)colliders.push({x,z:-9,radius:.58,minY:0,maxY:2.6});
  for(let i=0;i<4;i++)block(18,-16-i*7,4,4,1.8,-5);
  // Doorway and low posts test shoulder/camera collision.
  for(const x of [-1.8,1.8]){block(x,8,.65,.75,3.2);colliders.push({x,z:8,radius:.48});}
  block(0,8,4.2,.75,3.65,3.1);
  for(let i=0;i<5;i++)block(4+i*3,18,.8,.8,1.1); // plinths for the showcase sigils and the sigil-blade
  const treeMat=new T.MeshStandardMaterial({color:0x466d52,roughness:1,flatShading:true});
  for(const [x,z,s]of [[-22,-8,1],[-24,5,1.3],[-19,18,1.1],[25,9,1.3],[24,-25,.9],[-6,-31,1.5],[7,-30,1]]){
    const y=ground(x,z),trunk=new T.Mesh(new T.CylinderGeometry(.14*s,.23*s,2.7*s,7),timber);trunk.position.set(x,y+1.35*s,z);trunk.castShadow=true;scene.add(trunk);
    const crown=new T.Mesh(new T.IcosahedronGeometry(1.7*s,1),treeMat);crown.scale.y=1.2;crown.position.set(x,y+3.25*s,z);crown.castShadow=true;scene.add(crown);
    colliders.push({x,z,radius:.35*s});
  }
  function sign(text,x,z){
    const c=document.createElement('canvas');c.width=512;c.height=96;const g=c.getContext('2d');g.fillStyle='#f5efda';g.fillRect(0,0,512,96);g.fillStyle='#3f6454';g.font='24px Georgia';g.textAlign='center';g.fillText(text,256,57);
    const tex=new T.CanvasTexture(c);tex.encoding=T.sRGBEncoding;
    const mesh=new T.Mesh(new T.PlaneGeometry(3.8,.7),new T.MeshBasicMaterial({map:tex,side:T.DoubleSide}));mesh.position.set(x,ground(x,z)+1.7,z);scene.add(mesh);return mesh;
  }
  // Sky crossing: floating islands over the chasm, crystal anchors overhead. Hold Q at one to swing.
  const crossing=[block(-27,30,6,6,4,1),block(-43,34,7,7,6,2.5)];
  const anchorPoints=[{x:-16,y:12,z:32},{x:-24,y:14,z:27},{x:-33,y:16,z:36},{x:-40,y:19,z:30}];
  const crystalMat=new T.MeshStandardMaterial({color:0x7fe3ee,emissive:0x2bb8c9,emissiveIntensity:.6,roughness:.3,flatShading:true});
  const anchorMeshes=anchorPoints.map(a=>{const m=new T.Mesh(new T.OctahedronGeometry(.45,0),crystalMat.clone());m.scale.y=1.6;m.position.set(a.x,a.y,a.z);scene.add(m);return m;});
  let crossingCheckpoint={x:-7,z:32,top:0};
  sign('THE SKY CROSSING  ·  HOLD Q',-6,28).rotation.y=Math.PI/2;
  sign('THE STEPS',-3,-17);sign('THE LONG SLOPE',-12,-26);sign('THREE LITTLE LEAPS',18,-11);sign('LIVING GROUND',-12,12);
  // The Last Page (FINALE_DESIGN.md): Veyr and the Hollow Crown, hung in the void west of the clearing.
  const finale=createFinaleArena({scene,center:{x:-220,z:0},floor:0,toast});surfaces.push(...finale.platforms);anchorPoints.push(...finale.anchors);let voidShown=false;
  // The Ember Hound chase (models/houndChase.js): the tower plaza, torn up by the curse. Its ledge grab and Gale dash work all over the lab.
  chase=createHoundChaseArena({scene,camera,renderer,obstacles,tower:{x:0,z:200,floor:0},sun,lights:[sun,skyLight]});surfaces.push(...chase.platforms);colliders.push(...chase.colliders);
  const surfaceAt=createSurfaceAt(surfaces,ground),stepper=createFixedStepper();
  const parkour=createParkour({ledges:surfaces,surfaceAt,walls:chase.walls});const climbPrompt=createClimbPrompt();let chaseFrom=1,turning=false;
  let combat=null,combatState=null,hitstop=0,shake=0;const pressed={attack:false,dodge:false,sheathe:false,chaos:false};
  const yard=createTrainingYard({scene,ground,colliders,onImpact:(heavy)=>{hitstop=heavy?.11:.065;shake=Math.max(shake,heavy?.16:.08);}});
  const movement=createPlayerController({state,keys,player,chunks:new Map(),terrainHeight:ground,staticColliders:colliders,platforms:surfaces,
    locomotion:{walkSpeed:4.2,sprintSpeed:7.8,crouchSpeed:2,smooth:true,variableJump:true,drive:()=>combatState?.drive||parkour.drive||grapple.drive},
    allowFallRecovery:()=>!chase.active, // the chase has its own checkpoints
    courseRecovery:p=>chase.active?fallen(chase.chase.recovery(p.position,p.grounded)):p.position.x>13&&p.position.x<24&&p.position.z< -12&&p.position.y<.5?{x:18,z:-16,top:1.8}
      :inChasm(p.position.x,p.position.z)&&p.position.y< -2?(grapple.reset(),crossingCheckpoint)
      :finale.active&&p.position.y<finale.lowest?(grapple.reset(),finale.respawn)
      :p.position.z< -52&&p.position.y< -6?(grapple.reset(),arena.entry):null});
  const grapple=createGrapple({anchors:anchorPoints});
  function fallen(to){if(to){parkour.reset();grapple.reset();state.yaw=to.yaw;}return to;}
  // Sile the Harvester at the Prism Citadel (combat.md): its own arena, cutscenes and HUD.
  const arenaHud=createArenaHud();arenaHud.toast=text=>toast(text);
  const arena=createCitadelArena({scene,obstacles,colliders,anchors:anchorPoints,hud:arenaHud});
  // Morcant the Gatekeeper in his own Gatehall (models/morcantFight.js): a sealed drum east of the clearing.
  const gatehall=createGatehall({scene,center:{x:110,z:0},floor:0,toast,obstacles});colliders.push(...gatehall.colliders);
  // Grimoire spells. Morcant: LMB Flame Lance (hold to keep casting), RMB Tide Ward, E Gale, Q Stone Wall, or 1-4.
  // Sile: the sword keeps the mouse, so spells are 1-4 and E (Q stays the grapple); her shield drinks Flame and Gale.
  // Developer showcase: the grimoire receiving each page, and the four ornate sigils on plinths by the clearing.
  const reveal=createGrimoireReveal({scene});
  const sigilShow=['lantern','root','tide','prism'].map((kind,i)=>{const x=4+i*3,z=18,s=createSigil(kind,.55,{ornate:true});s.position.set(x,1.75,z);scene.add(s);return{kind,s,at:new T.Vector3(x,1.75,z)};});
  {const b=createSigilBlade();b.scale.setScalar(1.8);b.position.set(16,1.25,18);b.userData.tick=dt=>{b.rotation.y+=dt*.6;b.userData.setGlow(.3+.2*Math.sin(performance.now()*.002));};scene.add(b);sigilShow.push({kind:'sigil-blade',s:b,at:new T.Vector3(16,1.95,18)});} // the forged sword on the fifth plinth
  sign('THE FOUR SIGILS',8.5,21.5).rotation.y=Math.PI;
  // Spell practice ground: walk into its rune circle and the grimoire spells replace the sword (as in the Gatehall).
  const practice=createSpellPracticeArea({scene,center:{x:-30,z:-30},floor:0,toast});let practiceOn=false;
  sign('SPELL PRACTICE · LMB RMB E Q',-30,-16.5);
  const spellBar=createSpellBar();let pendingRune=null,castPose=0,runeBarOn=null;const castPoint=new T.Vector3(),aimDir=new T.Vector3();
  const spellArena=()=>gatehall.active?gatehall:arena.active?arena:finale?.active&&finale.spellsOn?finale:practiceOn?practice:null; // the finale: sword on the mouse, spells on 1 2 E 4
  const runic=()=>gatehall.active||(practiceOn&&!arena.active); // spells on the mouse, no sword
  const runeFight=()=>Boolean(spellArena()&&!spellArena().cinematic&&state.locked);
  const spellKey=code=>runic()||code!=='KeyQ'?spellForKey(code):null;
  // The cast's aim: the target nearest the centre of view (him, a spider, a pillar), else straight ahead.
  function takeCast(){
    if(!pendingRune)return null;const rune=pendingRune;pendingRune=null;
    const eye=player.position;camera.getWorldDirection(aimDir);
    let best=null,bestOff=.55;
    for(const t of spellArena()?.targets||[]){const d=new T.Vector3(t.x-eye.x,t.y-eye.y+.6,t.z-eye.z),len=d.length();if(len<.5||len>30)continue;const off=d.divideScalar(len).angleTo(aimDir);if(off<bestOff){bestOff=off;best=t;}}
    const chest={x:eye.x,y:eye.y-.6,z:eye.z},aim=best?{x:best.x,y:best.y,z:best.z}:{x:chest.x+aimDir.x*25,y:chest.y+aimDir.y*25,z:chest.z+aimDir.z*25};
    // Spells leave from the hands, just in front of the traveller along the aim (the body turns to face it).
    const dx=aim.x-chest.x,dz=aim.z-chest.z,d=Math.hypot(dx,dz)||1,from={x:chest.x+dx/d*.7,y:chest.y+.15,z:chest.z+dz/d*.7};
    // The wall always rises where you look; the other runes turn to the target.
    const facing=best&&rune!=='earth'?Math.atan2(aim.x-from.x,aim.z-from.z):Math.atan2(aimDir.x,aimDir.z);
    castPose=.45;castPoint.set(aim.x,aim.y,aim.z);spellBar.flash(rune);return{rune,from,aim,facing};
  }
  // Air strike: a short lunge to Sile, the slash clip played in mid-air, then a bounce back off her.
  let airStrike=null;const AIR={dash:.14,total:.5};
  function startAirStrike(at){
    const from=player.position.clone(),dir=new T.Vector3(at.x-from.x,0,at.z-from.z);if(dir.lengthSq()<1e-4)dir.set(0,0,-1);dir.normalize();
    const to=new T.Vector3(at.x-dir.x*1.4,at.y+.35,at.z-dir.z*1.4);
    airStrike={t:0,from,to,dir,facing:Math.atan2(dir.x,dir.z),bounced:false};grapple.reset();
  }
  function stepAirStrike(step){ // true while the lunge owns the body
    if(!airStrike)return false;airStrike.t+=step;const a=airStrike;
    if(a.t<AIR.dash){const k=a.t/AIR.dash,e=1-(1-k)*(1-k);player.position.lerpVectors(a.from,a.to,e);player.velocity.set(0,0,0);player.grounded=false;return true;}
    if(!a.bounced){a.bounced=true;player.position.copy(a.to);player.velocity.set(-a.dir.x*4.5,7.5,-a.dir.z*4.5);}
    if(a.t>=AIR.total||player.grounded)airStrike=null;
    return false;
  }
  const previous=new T.Vector3(),renderPosition=new T.Vector3(),renderPlayer=Object.create(player);renderPlayer.position=renderPosition;
  const view=createCameraController({camera,state,player:renderPlayer,chunks:new Map(),terrainHeight:ground,staticObstacles:[obstacles]});
  const avatar=createTravelerCharacter({scene,state,player:renderPlayer,surfaceAt,status,walkSpeed:4.2});
  function reset(target={x:0,z:0,top:0}){
    keys.clear();pointerButtons.clear();combat?.reset();grapple.reset();parkour.reset();chase.exit();arena?.exit();gatehall?.exit();finale?.exit();airStrike=null;crossingCheckpoint={x:-7,z:32,top:0};combatState=null;movement.teleport({...target,yaw:target.yaw??0});state.pitch=-.12;state.chaos=.06;state.mode='calm';previous.copy(player.position);renderPosition.copy(player.position);stepper.reset();avatar.reset();
  }
  reset();
  const explore=document.querySelector('#explore'),portrait=document.querySelector('#portrait');
  function release(){keys.clear();pointerButtons.clear();player.velocity.x=player.velocity.z=0;player.jumpBuffer=0;}
  document.addEventListener('pointerlockchange',()=>{state.locked=document.pointerLockElement===canvas;document.body.classList.toggle('playing',state.locked);release();});
  addEventListener('blur',release);document.addEventListener('visibilitychange',()=>{if(document.hidden)release();});
  explore.onclick=()=>{inspect=false;galleryTarget=null;canvas.requestPointerLock();};portrait.onclick=()=>{document.exitPointerLock();inspect=true;galleryTarget=null;portraitDistance=4.2;portraitYaw=avatar.root.rotation.y+.5;release();};
  document.querySelector('#reset').onclick=()=>reset();document.querySelector('#gaps').onclick=()=>{reset({x:18,z:-16,top:1.8});inspect=false;};
  document.querySelector('#citadel').onclick=()=>{reset(arena.entry);state.yaw=0;inspect=false;arena.enter();canvas.requestPointerLock();};
  document.querySelector('#gatehall').onclick=()=>{reset(gatehall.entry);state.yaw=0;inspect=false;gatehall.begin();canvas.requestPointerLock();};
  document.querySelector('#finale').onclick=()=>{reset(finale.entry);state.yaw=0;inspect=false;galleryTarget=null;finale.begin();canvas.requestPointerLock();};
  for(const [id,from,at] of [['finaleDuo','duo',{...finale.rematch.throwTo,top:0,yaw:0}],['finaleClaim','claim',finale.entry],['finaleVeyr','intro',finale.entry],['finaleSpear','chainShot',{...finale.entry,z:finale.entry.z-2}],['finaleHollow','hollow',finale.fight.hollowEntry],['finaleClash','clashShot',{...finale.fight.hollowEntry,z:finale.fight.hollowEntry.z-8}]])
    document.querySelector('#'+id).onclick=()=>{reset(at);state.yaw=0;inspect=false;galleryTarget=null;finale.begin(from);canvas.requestPointerLock();};
  function startChase(from=1){reset();chaseFrom=from;const at=chase.begin(from);movement.teleport(at);state.yaw=at.yaw;previous.copy(player.position);renderPosition.copy(player.position);avatar.reset();inspect=false;galleryTarget=null;if(!state.locked)canvas.requestPointerLock();}
  for(const [id,from] of [['chase',1],['chaseDash',2],['chaseShards',3],['chaseWalls',5],['chaseStand',4]])document.querySelector('#'+id).onclick=()=>startChase(from);
  document.querySelector('#sky').onclick=()=>{reset({x:-7,z:32,top:0});state.yaw=Math.PI/2;inspect=false;canvas.requestPointerLock();};
  document.querySelector('#livingGround').onchange=e=>{living=e.target.checked;groundDirty=true;};
  canvas.onclick=()=>{if(!inspect&&avatar.loaded&&!state.locked)canvas.requestPointerLock();};
  canvas.addEventListener('contextmenu',e=>e.preventDefault());
  canvas.addEventListener('mousedown',e=>{if(!state.locked)return;pointerButtons.add(e.button);if(e.button===0&&!runic())pressed.attack=true;if(runeFight()&&runic()&&e.button===2)pendingRune='tide';});
  addEventListener('mouseup',e=>pointerButtons.delete(e.button));
  document.addEventListener('mousemove',e=>{if(state.locked){state.yaw-=e.movementX*.0022;state.pitch=T.MathUtils.clamp(state.pitch-e.movementY*.002,-.85,.6);}else if(inspect&&e.buttons===1)portraitYaw-=e.movementX*.008;});
  addEventListener('keydown',e=>{if(!state.locked)return;keys.add(e.code);if(e.code==='Space'&&!e.repeat)player.jumpBuffer=.15;if(e.code==='KeyR'&&!e.repeat){if(chase.active)startChase(chaseFrom);else reset();}if(e.code==='KeyF'&&!e.repeat)pressed.dodge=true;if(runeFight()&&!e.repeat&&spellKey(e.code))pendingRune=spellKey(e.code);if(e.code==='KeyX'&&!e.repeat){if(reveal.active)reveal.close();else pressed.sheathe=true;}if(e.code==='KeyJ'&&!e.repeat)pressed.attack=true;if(e.code==='KeyG'&&!e.repeat)pressed.chaos=true;if(e.code==='Enter'&&!e.repeat){arena.skip();gatehall.skip();finale.skip();reveal.skip();}if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code))e.preventDefault();});
  addEventListener('keyup',e=>keys.delete(e.code));
  const resize=()=>{renderer.setSize(innerWidth,innerHeight);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();};addEventListener('resize',resize);resize();
  function combatInput(){
    const f=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0),sd=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
    const len=Math.hypot(f,sd)||1,sin=Math.sin(state.yaw),cos=Math.cos(state.yaw);
    const spells=runic(); // in the Gatehall and the practice ground the traveller casts grimoire spells: no sword swings, RMB is the Tide Ward
    const input={attack:pressed.attack&&!spells&&!chase.active,dodge:pressed.dodge,sheathe:pressed.sheathe,block:!spells&&(pointerButtons.has(2)||keys.has('KeyK')),
      moveX:state.locked?(-sin*f+cos*sd)/len:0,moveZ:state.locked?(-cos*f-sin*sd)/len:0,sprinting:keys.has('ShiftLeft')||keys.has('ShiftRight'),up:f,right:sd};
    pressed.attack=pressed.dodge=pressed.sheathe=false;return input;
  }
  window.travelerLab={scene,renderer,camera,player,state,keys,movement,avatar,reset,ground,stepper,renderPosition,surfaces,yard,pressed,pointerButtons,grapple,anchorPoints,arena,gatehall,finale,chase,parkour,startChase,get airStrike(){return airStrike;},get combat(){return combat;},get combatState(){return combatState;},
    inspect:()=>{inspect=true;document.exitPointerLock();},explore:()=>{inspect=false;},portrait:(yaw,distance=4.2,height=.05,aim=.8)=>{inspect=true;portraitYaw=yaw;portraitDistance=distance;portraitHeight=height;portraitAim=aim;}};
  let last=performance.now(),frameCount=0,frameTime=0,groundRefresh=0;
  function frame(now){
    requestAnimationFrame(frame);const dt=Math.min((now-last)/1000,.1);last=now;
    const simDt=hitstop>0?0:dt;hitstop=Math.max(0,hitstop-dt);
    const alpha=stepper.advance(simDt,step=>{
      previous.copy(player.position);groundTime+=step;
      const input=combatInput();
      const arenaIo={speaking:voice.speaking,player:player.position,feet:player.position.y-2.05,grounded:player.grounded,chaosPress:pressed.chaos,attackPress:input.attack,
        immortal:Boolean(window.travelerLab?.immortal),invulnerable:Boolean(combatState?.invulnerable),swordHit:combatState?.hit||null,cast:spellArena()&&!spellArena().cinematic?takeCast():null,hurt:(from,o)=>combat?combat.hurt(from,player.position,o):'hit',
        push:from=>{const dx=player.position.x-from.x,dz=player.position.z-from.z,d=Math.hypot(dx,dz)||1;player.position.x+=dx/d*1.1;player.position.z+=dz/d*1.1;},
        teleport:spot=>{movement.teleport({...spot});grapple.reset();previous.copy(player.position);},
        onDown:spot=>{movement.teleport({...(finale.active?spot||finale.respawn:gatehall.active?gatehall.entry:arena.entry),yaw:0});grapple.reset();combat?.reset();},onImpact:heavy=>{hitstop=heavy?.09:.05;},onAirStrike:at=>{startAirStrike(at);hitstop=.13;}};
      if(pressed.chaos&&chase.active)chase.chase.surge();
      pressed.chaos=false;
      if(reveal.active){player.velocity.x=player.velocity.z=0;combatState=null;return;} // the grimoire scene: the traveller holds still
      state.cinematic=finale.cinematic;if(finale.cinematic){const h=finale.heroPose(player.position);state.cinematicYaw=h?.facing;}
      if(arena.cinematic||gatehall.cinematic||finale.cinematic){player.velocity.x=player.velocity.z=0;combatState=null;arena.step(step,arenaIo);gatehall.step(step,arenaIo);finale.step(step,arenaIo);return;} // cutscene: the traveller waits
      const lunging=stepAirStrike(step);
      const hook=lunging?{owns:true}:grapple.update(step,{hold:state.locked&&keys.has('KeyQ')&&!airStrike,jump:player.jumpBuffer>0,moveX:input.moveX,moveZ:input.moveZ,look:{x:-Math.sin(state.yaw),z:-Math.cos(state.yaw)}},player,surfaceAt);
      if(combat){combatState=combat.update(step,input,{grounded:player.grounded,speed:Math.hypot(player.velocity.x,player.velocity.z),yaw:state.yaw,heading:avatar.heading,position:player.position,targets:finale.active?finale.targets:arena.active?arena.targets:gatehall.active?gatehall.targets:yard.targets});}
      // Ledge grab and Gale dash: everywhere but the boss fights, whose jumps are tuned without them.
      const free=state.locked&&!hook.owns&&!finale.active&&!arena.active&&!gatehall.active&&!combatState?.drive;
      const climb=free?parkour.update(step,{moveX:input.moveX,moveZ:input.moveZ,up:input.up,right:input.right,fast:input.sprinting,grab:keys.has('KeyE')&&!runeFight(),look:{x:-Math.sin(state.yaw),z:-Math.cos(state.yaw)}},player):{owns:false,event:null};if(!free)parkour.reset();
      const onWall=parkour.wall?.mode==='wall';if(onWall||(turning&&parkour.edge)){const to=parkour.facing+Math.PI,off=Math.atan2(Math.sin(to-state.yaw),Math.cos(to-state.yaw));if(onWall&&Math.abs(off)>1.2)turning=true;if(turning){state.yaw+=off*(1-Math.exp(-11*step));if(Math.abs(off)<.15)turning=false;}}else turning=false; // look at the wall you leapt to
      if(climb.event)grapple.reset();if(climb.event==='dash')chase.dashed(player.position,parkour.facing);
      if(finale.bound){player.velocity.x=player.velocity.z=0;} // Veyr's chains hold the traveller
      else if(!hook.owns&&!climb.owns)movement.update(step);
      if(chase.active&&state.locked){const chaos=chase.step(step,{player:player.position,velocity:player.velocity,grounded:player.grounded,chaos:state.chaos});if(chaos)state.chaos=Math.max(state.chaos,chaos);}
      if(player.grounded&&crossing.some(c=>Math.abs(player.position.x-c.x)<c.width/2&&Math.abs(player.position.z-c.z)<c.depth/2))crossingCheckpoint=crossing.find(c=>Math.abs(player.position.x-c.x)<c.width/2&&Math.abs(player.position.z-c.z)<c.depth/2);
      if(combat)yard.step(step,{player,combat,combatState,toast});
      practiceOn=!arena.active&&!gatehall.active&&practice.contains(player.position);
      if(practiceOn&&state.locked){arenaIo.invulnerable=Boolean(combatState?.invulnerable);practice.step(step,arenaIo);}
      if((arena.active||gatehall.active||finale.active)&&state.locked){arenaIo.swordHit=combatState?.hit||null;arenaIo.invulnerable=Boolean(combatState?.invulnerable);arena.step(step,arenaIo);gatehall.step(step,arenaIo);finale.step(step,arenaIo);}
    });
    renderPosition.lerpVectors(previous,player.position,alpha);
    if(inspect){const at=galleryTarget||renderPosition;portraitYaw+=dt*.07;camera.position.set(at.x+Math.sin(portraitYaw)*portraitDistance,at.y+portraitHeight,at.z+Math.cos(portraitYaw)*portraitDistance);camera.lookAt(at.x,at.y-portraitAim,at.z);}
    else if(!reveal.shot(camera,dt)&&!arena.shot(camera,dt,renderPlayer)&&gatehall.shot(camera,dt,renderPlayer)===null&&finale.shot(camera,dt,renderPlayer)===null){view.update(dt);arena.applyShake(camera,dt);gatehall.applyShake(camera,dt);finale.applyShake(camera,dt);chase.shot(camera,dt,renderPlayer);}
    gallery.update(dt);reveal.update(dt);for(const x of sigilShow)x.s.userData.tick(dt);
    if(shake>0){camera.position.x+=(Math.random()-.5)*shake;camera.position.y+=(Math.random()-.5)*shake;shake=Math.max(0,shake-dt*.9);}
    yard.render(dt);arena.render(dt,now,{camera,grapple,player:renderPlayer});gatehall.render(dt,now,{camera,player:renderPlayer});practice.render(dt,now,renderPlayer);finale.render(dt,now,{camera,player:renderPlayer});chase.render(dt,now,{player:renderPlayer,parkour,chaos:state.chaos});
    if(avatar.loaded&&finale.voidForm!==voidShown){voidShown=finale.voidForm;avatar.setSwordModel(voidShown?createVoidBlade():createSigilBlade());}
    castPose=Math.max(0,castPose-dt);climbPrompt.update(dt,state.locked&&!inspect&&!runeFight()?parkour.hint:null);
    {const f=gatehall.forgeShow;avatar.showSword(f.sword,f.sheath);} // in the Gatehall the blade does not exist until it is forged
    const bar=runeFight()?(runic()?'morcant':'sile'):'';
    if(runeBarOn!==bar){runeBarOn=bar;spellBar.show(Boolean(bar),bar==='sile'?['1','2','E','4']:null);}
    if(bar){const r=spellArena().runes;spellBar.update(r);if(bar==='morcant'&&pointerButtons.has(0)&&!r.cooldown.flame&&!pendingRune)pendingRune='flame';} // hold LMB: a lance whenever it is ready
    if(castPose>0)state.swarmGesture='push';
    const castAt=reveal.active?null:castPose>0?castPoint:keys.has('KeyE')&&!chase.active&&!parkour.hint&&parkour.phase==='idle'?new T.Vector3(player.position.x,player.position.y,player.position.z-8):null;
    // During an air strike the avatar plays the real slash clip (with its trail) at the lunge's pace.
    const shown=finale.cinematic?finale.heroPose(renderPosition):airStrike?{clip:'slash1',time:Math.min(.42,.08+airStrike.t*.95),facing:airStrike.facing,drawn:true,trail:airStrike.t<.38}:parkour.phase==='dash'?{clip:'dash',time:.12+parkour.dashTime*1.3,facing:parkour.facing,drawn:false}:runic()&&combatState?{...combatState,drawn:false}:combatState; // runes, not the blade
    avatar.update(simDt*finale.timeScale,inspect?4.2:camera.position.distanceTo(renderPosition),castAt,shown,{anchor:grapple.anchor,reach:grapple.reach,phase:grapple.phase,flip:grapple.flip,wall:parkour.wall,climb:parkour.edge?{edge:parkour.edge,progress:parkour.progress,facing:parkour.facing}:null});
    anchorMeshes.forEach((m,i)=>{const lit=anchorPoints[i]===grapple.target,hooked=anchorPoints[i]===grapple.anchor;m.rotation.y+=dt*(lit?3:.6);m.material.emissiveIntensity+=((hooked?2.2:lit?1.4+.4*Math.sin(now*.012):.5)-m.material.emissiveIntensity)*Math.min(1,dt*10);});
    groundRefresh+=dt;
    if(groundRefresh>.1&&(living||groundDirty)){groundRefresh=0;groundDirty=false;for(let i=0;i<groundPositions.count;i++){const x=groundPositions.getX(i),z=groundPositions.getZ(i);if(Math.hypot(x+12,z-8)<7)groundPositions.setY(i,ground(x,z));}groundPositions.needsUpdate=true;groundGeometry.computeVertexNormals();}
    renderer.render(scene,camera);frameCount++;frameTime+=dt;
    if(frameTime>.4){document.querySelector('#pose').textContent=avatar.pose;document.querySelector('#speed').textContent=Math.hypot(player.velocity.x,player.velocity.z).toFixed(1);document.querySelector('#frames').textContent=String(Math.round(frameCount/frameTime));document.querySelector('#hits').textContent=String(yard.hits);frameCount=frameTime=0;}
  }
  // Character gallery: every character in a row at the back of the clearing; orbit one at a time.
  const gallery=createCharacterGallery({scene,ground});let galleryTarget=null,galleryIndex=1;
  const pick=document.querySelector('#galleryPick'),clipPick=document.querySelector('#galleryClip'),facePick=document.querySelector('#galleryFace');
  pick.innerHTML=gallery.items.map((item,i)=>`<option value="${i}">${item.label}</option>`).join('');
  facePick.innerHTML=EXPRESSIONS.map(e=>`<option>${e}</option>`).join('');
  function showCharacter(i){
    galleryIndex=(i+gallery.items.length)%gallery.items.length;const item=gallery.items[galleryIndex];pick.value=String(galleryIndex);
    gallery.build();document.exitPointerLock();inspect=true;release();
    galleryTarget=item.id==='player'?null:gallery.focus(item);portraitDistance=item.distance||4.2;portraitYaw=.5;
    const clips=item.id==='player'?[]:item.clips();clipPick.innerHTML=clips.length?clips.map(c=>`<option>${c}</option>`).join(''):'<option>(idle)</option>';
    clipPick.disabled=!clips.length;facePick.disabled=item.id!=='player'&&!item.setExpression;
  }
  document.querySelector('#galleryOpen').onclick=()=>showCharacter(galleryIndex);
  document.querySelector('#galleryPrev').onclick=()=>showCharacter(galleryIndex-1);
  document.querySelector('#galleryNext').onclick=()=>showCharacter(galleryIndex+1);
  pick.onchange=()=>showCharacter(Number(pick.value));
  clipPick.onfocus=()=>{const item=gallery.items[galleryIndex],clips=item.clips?.()||[];if(clips.length&&clipPick.options.length!==clips.length)clipPick.innerHTML=clips.map(c=>`<option>${c}</option>`).join('');}; // clips arrive once loaded
  clipPick.onchange=()=>gallery.items[galleryIndex].play?.(clipPick.value);
  facePick.onchange=()=>{const item=gallery.items[galleryIndex];if(item.id==='player')avatar.setExpression(facePick.value,1e9);else item.setExpression?.(facePick.value);};
  window.travelerLab.gallery={gallery,show:showCharacter};window.travelerLab.reveal=reveal;
  // Showcase: grimoire pages, sigils, and the game's cutscenes and flashbacks (they need the full world, so they open in the game).
  const pagePick=document.querySelector('#pagePick'),sigilPick=document.querySelector('#sigilPick'),scenePick=document.querySelector('#scenePick');
  pagePick.innerHTML=PAGES.map((p,i)=>`<option value="${i}">${p.numeral} · ${p.name||{wind:'GALE',flame:'FLAME LANCE',earth:'STONE WALL',tide:'TIDE WARD'}[p.spell]} (${p.from.toLowerCase()})`).join('');
  sigilPick.innerHTML=sigilShow.map((x,i)=>`<option value="${i}">${x.kind==='sigil-blade'?'Sigil-blade (sword)':x.kind[0].toUpperCase()+x.kind.slice(1)+' Sigil'}</option>`).join('');
  // [group, [[id, label, quest it opens on], ...]], in story order. Ids: a cloverScenes shot, or hound-*/door/page-N (game.js).
  const SCENES=[
    ['Prologue',[['hound-wake','The hound wakes','ember-hound'],['hound-cure','The cure → Mark in the Flame → keeper → page I','ember-hound'],['mark','The Mark in the Flame → keeper → page I','ember-hound']]],
    ['Spade',[['door','The castle doors open','spade-castle'],['page-1','Page II · Flame Lance','spade-castle']]],
    ['Clover',[['meet','Iven → The Severing → his directions','clover'],['sigil','The Root Sigil → page III','clover'],['hook','Iven’s sky chest (Tide Hook)','sky-hook']]],
    ['Heart',[['heart-quake','Nim’s vision','heart'],['heart-quake-gate','The quake at the gate','heart'],['heart-past','The Quiet Springs','heart'],['heart-sera','Sera’s directions','heart'],['page-3','Page IV · Tide Ward','heart']]],
    ['Diamond',[['diamond-arrival','Arrival flyover','diamond'],['diamond-power','The relay runs','diamond'],['diamond-chain-order','The Chain Order','diamond'],['diamond-lead','Orin’s lead → page V','diamond']]],
    ['Grimoire pages',[['page-0','Page I · Gale','ember-hound'],['page-1','Page II · Flame Lance','spade-castle'],['page-2','Page III · Stone Wall','clover'],['page-3','Page IV · Tide Ward','heart'],['page-4','Page V · Refraction','diamond']]],
  ];
  scenePick.innerHTML=SCENES.map(([group,list])=>`<optgroup label="${group}">${list.map(([id,label,start])=>`<option value="${id}" data-start="${start}">${label}</option>`).join('')}</optgroup>`).join('');
  document.querySelector('#pagePlay').onclick=()=>{reset();inspect=false;galleryTarget=null;canvas.requestPointerLock();reveal.play(Number(pagePick.value),player.position,state.yaw);};
  document.querySelector('#sigilView').onclick=()=>{document.exitPointerLock();release();inspect=true;galleryTarget=sigilShow[Number(sigilPick.value)].at;portraitDistance=1.7;portraitHeight=.15;portraitAim=0;};
  // Morcant's defeat, retreat and the sigil-blade's forging, without fighting him first.
  document.querySelector('#morcantEnding').onclick=()=>{reset(gatehall.entry);state.yaw=0;inspect=false;galleryTarget=null;gatehall.begin();gatehall.fight.finish();canvas.requestPointerLock();};
  document.querySelector('#sileEnding').onclick=()=>{reset(arena.entry);state.yaw=0;inspect=false;galleryTarget=null;arena.enter();arena.fight.finish();canvas.requestPointerLock();};
  document.querySelector('#practiceGo').onclick=()=>{reset({x:-30,z:-24,top:0});state.yaw=0;inspect=false;galleryTarget=null;canvas.requestPointerLock();};
  document.querySelector('#scenePlay').onclick=()=>window.open(`index.html?unlock=all&start=${scenePick.selectedOptions[0].dataset.start}&scene=${scenePick.value}`,'_blank'); // opens on that scene's quest, skipping the picker
  requestAnimationFrame(frame);await avatar.ready;
  if(!avatar.loaded)throw new Error('The traveller asset did not load.');
  avatar.setSwordModel(createSigilBlade());avatar.setSheath(createSigilSheath()); // the lab's traveller carries the sigil-blade in its sheath
  combat=createTravelerCombat({rootMotion:avatar.rootMotion,scale:avatar.modelScale});
  explore.disabled=portrait.disabled=false;for(const id of ['chase','chaseDash','chaseShards','chaseWalls','chaseStand'])document.querySelector('#'+id).disabled=false;document.querySelector('#galleryOpen').disabled=false;status.textContent='Ready. Inspect the character, then explore the course.';
}
start().catch(error=>{status.textContent=`Playground could not start: ${error.message}`;console.error(error);});
