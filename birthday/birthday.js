import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

const host = document.querySelector('#cakeStage');
const canvas = document.querySelector('#cakeCanvas');
const status = document.querySelector('#sceneStatus');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090d1c);
scene.fog = new THREE.Fog(0x090d1c, 10, 24);

const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 100);
camera.position.set(0, 5.2, 10.5);
const renderer = new THREE.WebGLRenderer({canvas, antialias:true, alpha:false});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

scene.add(new THREE.HemisphereLight(0xb9c8ee, 0x21182a, 1.6));
const key = new THREE.DirectionalLight(0xffdfb0, 3.0);
key.position.set(-4, 8, 5); key.castShadow = true;
key.shadow.mapSize.set(1024,1024); scene.add(key);
const rim = new THREE.PointLight(0x6b8dff, 30, 14); rim.position.set(4,4,-3); scene.add(rim);
const warm = new THREE.PointLight(0xffb66b, 18, 8); warm.position.set(-2,2,3); scene.add(warm);

const mat=(color,roughness=.55,metalness=0)=>new THREE.MeshStandardMaterial({color,roughness,metalness});
const gold=mat(0xc6a56b,.28,.72), cream=mat(0xf0dfc3,.32), berry=mat(0x7d3448,.38), berryLight=mat(0xb75e68,.34), leafMat=mat(0x416a50,.7), leafLight=mat(0x78956b,.62);
const root=new THREE.Group(); scene.add(root);

function mesh(geometry,material,parent=root,x=0,y=0,z=0){const m=new THREE.Mesh(geometry,material);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
function cylinder(rt,rb,h,material,x,y,z,parent=root,segments=64){return mesh(new THREE.CylinderGeometry(rt,rb,h,segments),material,parent,x,y,z)}
// Display plinth and cake plate
cylinder(2.35,2.55,.22,mat(0x25243a,.32,.4),0,.15,0);
cylinder(2.15,2.28,.10,gold,0,.30,0);
cylinder(1.72,1.8,.10,cream,0,.39,0);
// Cake lower tier
cylinder(1.48,1.55,1.05,berry,0,1.00,0);
cylinder(1.51,1.51,.15,cream,0,1.58,0);
cylinder(1.16,1.22,.72,berryLight,0,2.00,0);
cylinder(1.19,1.19,.13,cream,0,2.40,0);
// Icing drips as rounded hanging drops around tiers
for(let i=0;i<18;i++){const a=i/18*Math.PI*2;const r=1.49;const drop=mesh(new THREE.SphereGeometry(.105,16,12),cream,root,Math.cos(a)*r,1.48,Math.sin(a)*r);drop.scale.set(.85,1.55,.85)}
for(let i=0;i<13;i++){const a=i/13*Math.PI*2;const r=1.18;const drop=mesh(new THREE.SphereGeometry(.085,16,12),cream,root,Math.cos(a)*r,2.34,Math.sin(a)*r);drop.scale.set(.85,1.4,.85)}
// Fine gold bead trim
for(let y of [1.48,2.34]){const r=y===1.48?1.52:1.2;for(let i=0;i<48;i++){const a=i/48*Math.PI*2;mesh(new THREE.SphereGeometry(.025,8,8),gold,root,Math.cos(a)*r,y,Math.sin(a)*r)}}
// Candles and animated flames
const flames=[];
for(const [x,z,h] of [[-.48,-.18,.58],[0,.20,.72],[.48,-.12,.58]]){cylinder(.055,.06,h,mat(0xf2d9a4,.35),x,2.85+h/2,z,root,20);const flame=mesh(new THREE.SphereGeometry(.105,16,16),mat(0xffa83b,.25),root,x,2.85+h+.13,z);flame.scale.set(.7,1.5,.7);flames.push(flame);const glow=new THREE.PointLight(0xffa23d,1.2,2);glow.position.set(x,3.6+h*.3,z);root.add(glow)}
// Small berries and sugar pearls on top
for(let i=0;i<9;i++){const a=i*2.399,r=.45+(i%3)*.13;mesh(new THREE.SphereGeometry(.075,14,12),i%2?berry:gold,root,Math.cos(a)*r,2.53,Math.sin(a)*r)}
// Decorative plant pots and leaves: actual 3D meshes
function plant(x,z,flip=1){cylinder(.34,.42,.42,mat(0x70513f,.45),x,.62,z,root,32);cylinder(.35,.35,.07,gold,x,.85,z,root,32);for(let i=0;i<9;i++){const a=i/9*Math.PI*2;const leaf=mesh(new THREE.SphereGeometry(.13,14,10),i%2?leafMat:leafLight,root,x+Math.cos(a)*.24,.98+(i%3)*.13,z+Math.sin(a)*.24);leaf.scale.set(.7,2.5,.48);leaf.rotation.z=-Math.cos(a)*.65;leaf.rotation.x=Math.sin(a)*.65}const stem=mesh(new THREE.CylinderGeometry(.025,.035,.8,8),leafMat,root,x,1.15,z);stem.rotation.z=.15*flip}
plant(-2.35,-.25);plant(2.35,-.25,-1);
// Wrapped presents
function gift(x,z,size,color){const g=new THREE.Group();root.add(g);const boxMat=mat(color,.32);mesh(new THREE.BoxGeometry(size,size*.78,size),boxMat,g,0,size*.39,0);mesh(new THREE.BoxGeometry(size*.13,size*.8,size*1.02),gold,g,0,size*.39,0);mesh(new THREE.BoxGeometry(size*1.02,size*.12,size*1.02),gold,g,0,size*.78,0);const loop=mesh(new THREE.TorusGeometry(size*.18,size*.035,8,20),gold,g,-size*.12,size*.9,0);loop.rotation.y=.5;const loop2=mesh(new THREE.TorusGeometry(size*.18,size*.035,8,20),gold,g,size*.12,size*.9,0);loop2.rotation.y=-.5;g.position.set(x,.48,z);g.rotation.y=.3;return g}
gift(-1.9,-1.15,.72,0x59415d);gift(1.85,-1.2,.58,0x38516b);
// Floating warm dust
const dustGeo=new THREE.BufferGeometry(), dust=[];for(let i=0;i<180;i++)dust.push((Math.random()-.5)*11,Math.random()*5,(Math.random()-.5)*9);dustGeo.setAttribute('position',new THREE.Float32BufferAttribute(dust,3));const dustPoints=new THREE.Points(dustGeo,new THREE.PointsMaterial({color:0xe6c98f,size:.035,transparent:true,opacity:.65}));scene.add(dustPoints);
// Floor
const floor=mesh(new THREE.CircleGeometry(7,96),mat(0x101426,.8),scene,0,.02,0);floor.rotation.x=-Math.PI/2;floor.receiveShadow=true;
// Halo rings
for(let i=0;i<2;i++){const ring=mesh(new THREE.TorusGeometry(3.5+i*.45,.012,8,120),mat(0x8a78a9,.3,.6),scene,0,.08-i*.01,0);ring.rotation.x=Math.PI/2}
let targetY=0,dragging=false,lastX=0,lit=false;
function resize(){const w=host.clientWidth,h=host.clientHeight;camera.aspect=w/h;camera.updateProjectionMatrix();renderer.setSize(w,h,false)}new ResizeObserver(resize).observe(host);resize();
canvas.addEventListener('pointerdown',e=>{dragging=true;lastX=e.clientX;canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{if(!dragging)return;targetY+=(e.clientX-lastX)*.012;lastX=e.clientX});canvas.addEventListener('pointerup',()=>dragging=false);canvas.addEventListener('pointercancel',()=>dragging=false);
document.querySelector('#rotateScene').addEventListener('click',()=>{targetY+=Math.PI/2;status.textContent='SCENE ROTATING'});
document.querySelector('#candles').addEventListener('click',e=>{lit=!lit;flames.forEach(f=>f.visible=lit);warm.intensity=lit?28:18;e.currentTarget.textContent=lit?'✧ Candles are glowing':'✦ Light the candles';status.textContent=lit?'WISH LIGHTS ON':'SCENE READY'});
flames.forEach(f=>f.visible=false);
const fireworksCanvas=document.createElement('canvas');fireworksCanvas.id='fireworkCanvas';document.body.append(fireworksCanvas);const fctx=fireworksCanvas.getContext('2d');let particles=[];function fsize(){fireworksCanvas.width=innerWidth*devicePixelRatio;fireworksCanvas.height=innerHeight*devicePixelRatio;fireworksCanvas.style.width='100%';fireworksCanvas.style.height='100%';fctx.setTransform(devicePixelRatio,0,0,devicePixelRatio,0,0)}fsize();addEventListener('resize',fsize);
function burst(x,y){for(let i=0;i<70;i++){let a=Math.random()*Math.PI*2,s=1+Math.random()*4;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:55,h:35+Math.random()*45})}}
function animateFireworks(){fctx.clearRect(0,0,innerWidth,innerHeight);particles=particles.filter(p=>p.life>0);for(const p of particles){p.x+=p.vx;p.y+=p.vy;p.vy+=.025;p.life--;fctx.fillStyle=`hsla(${p.h},75%,72%,${p.life/55})`;fctx.fillRect(p.x,p.y,2,2)}if(particles.length)requestAnimationFrame(animateFireworks)}
function launch(){burst(innerWidth*.35,innerHeight*.35);burst(innerWidth*.68,innerHeight*.28);burst(innerWidth*.5,innerHeight*.18);animateFireworks();status.textContent='THE SKY IS ALIVE'}
document.querySelector('#fireworks').addEventListener('click',launch);document.querySelector('#wishButton').addEventListener('click',()=>{launch();const b=document.querySelector('#wishButton');b.textContent='✧ Your wish is on its way';setTimeout(()=>b.textContent='Send the wish into the sky ↗',2600)});
const clock=new THREE.Clock();function tick(){requestAnimationFrame(tick);const t=clock.getElapsedTime();root.rotation.y+=(targetY-root.rotation.y)*.045;flames.forEach((f,i)=>{f.scale.y=1.35+Math.sin(t*12+i)*.18;f.rotation.z=Math.sin(t*8+i)*.12});dustPoints.rotation.y=t*.025;renderer.render(scene,camera)}tick();
