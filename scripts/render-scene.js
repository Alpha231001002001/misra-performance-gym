import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.setSize(900, 700);
renderer.setPixelRatio(1);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const canvas = document.createElement('canvas'); canvas.width = 900; canvas.height = 700;
const ctx = canvas.getContext('2d');
const grad = ctx.createRadialGradient(455, 240, 20, 450, 340, 600);
grad.addColorStop(0, '#526b80'); grad.addColorStop(.48, '#30465b'); grad.addColorStop(1, '#172635');
ctx.fillStyle = grad; ctx.fillRect(0, 0, 900, 700);
scene.background = new THREE.CanvasTexture(canvas); scene.background.colorSpace = THREE.SRGBColorSpace;
const mat = (color, metalness = 0, roughness = .5) => new THREE.MeshStandardMaterial({ color, metalness, roughness });
const steel = mat(0x292a29, .72, .34), edge = mat(0x434440, .7, .32), rubber = mat(0x171918, .08, .8);
const pad = mat(0x252d34, .05, .7), chrome = mat(0xa5b2bd, .9, .24), copper = mat(0xa7df4f, .45, .35);
const floorMaterial=mat(0x384957, .12, .8);
floorMaterial.onBeforeCompile = shader => {
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vStudioPosition;').replace('#include <begin_vertex>','#include <begin_vertex>\nvStudioPosition=(modelMatrix*vec4(position,1.0)).xyz;');
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vStudioPosition;').replace('#include <color_fragment>','#include <color_fragment>\ndiffuseColor.rgb *= mix(0.48, 1.3, exp(-dot(vStudioPosition.xz,vStudioPosition.xz)*0.07));');
};
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), floorMaterial);
floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; floor.position.y = -.015; scene.add(floor);
scene.add(new THREE.HemisphereLight(0xdcefff, 0x45566a, 2.1));
function light(color, intensity, x, y, z, shadow = false) {
  const l = new THREE.DirectionalLight(color, intensity); l.position.set(x, y, z); l.castShadow = shadow;
  if (shadow) { l.shadow.mapSize.set(2048, 2048); l.shadow.camera.left = -6; l.shadow.camera.right = 6; l.shadow.camera.top = 6; l.shadow.camera.bottom = -6; l.shadow.bias = -.0002; l.shadow.normalBias = .015; l.shadow.radius = 4; }
  scene.add(l);
}
light(0xe3f2ff, 3.0, 3, 7, 5, true); light(0xb6df82, 1.5, -4, 4, -3); light(0xc6d7ed, 1.3, 4, 3, -2);
let group = new THREE.Group(); scene.add(group);
function mesh(geo, material, x, y, z) {
  const m = new THREE.Mesh(geo, material); m.position.set(x, y, z); m.castShadow = true; m.receiveShadow = true; group.add(m); return m;
}
function box(x, y, z, a, b, c, material = steel, radius = .025) {
  return mesh(new RoundedBoxGeometry(a, b, c, 2, Math.min(radius, a/3, b/3, c/3)), material, x, y, z);
}
function cyl(x, y, z, r, length, material = steel, axis = 'y', sides = 24, r2 = r) {
  const m = mesh(new THREE.CylinderGeometry(r, r2, length, sides), material, x, y, z);
  if (axis === 'x') m.rotation.z = Math.PI/2;
  if (axis === 'z') m.rotation.x = Math.PI/2;
  return m;
}
function beam(a, b, width = .09, material = steel) {
  const v1 = new THREE.Vector3(...a), v2 = new THREE.Vector3(...b), d = v2.clone().sub(v1);
  const m = box(...v1.clone().add(v2).multiplyScalar(.5).toArray(), width, d.length(), width, material);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); return m;
}
function ring(x,y,z,r,t,material,axis='z') {
  const m = mesh(new THREE.TorusGeometry(r,t,10,40),material,x,y,z);
  if(axis==='x') m.rotation.y=Math.PI/2; if(axis==='y') m.rotation.x=Math.PI/2; return m;
}
function plate(x,y,z,r=.32) {
  cyl(x,y,z,r,.12,rubber,'x',32); cyl(x,y,z,.09,.135,chrome,'x');
  for (const dx of [-.064,.064]) ring(x+dx,y,z,r*.77,.012,edge,'x');
}
function rack() {
  for (const x of [-.95,.95]) {
    box(x,.09,0,.2,.18,1.9); box(x,.18,0,.24,.04,1.75,copper);
    for (const z of [-.68,.68]) {
      box(x,1.62,z,.15,2.9,.15); box(x,3.09,z,.19,.06,.19,copper);
      for(let y=.48;y<2.95;y+=.19) cyl(x,y,z+.078,.024,.012,rubber,'z',12);
    }
    box(x,2.94,0,.13,.14,1.5); box(x,.35,0,.11,.11,1.5);
    box(x*.9,1.52,.67,.18,.12,.27,copper);
  }
  box(0,2.95,-.68,2,.14,.14); cyl(0,2.83,.68,.045,1.9,chrome,'x');
  cyl(0,1.59,.82,.045,2.9,chrome,'x');
  for(const x of [-1.23,1.23]) { plate(x,1.59,.82,.3); plate(x*1.15,1.59,.82,.25); }
}
function bench() {
  box(0,.11,-.78,1.02,.16,.22); box(0,.11,.88,.86,.16,.22);
  beam([0,.17,-.75],[0,.67,-.35],.13); beam([0,.17,.85],[0,.68,.48],.13);
  box(0,.64,0,.17,.17,1.85); box(0,.76,.48,.59,.16,.56,pad,.07);
  const back=box(0,1.08,-.35,.63,.18,1.2,pad,.075); back.rotation.x=.48;
  beam([0,.65,-.65],[0,1.18,-.6],.08,copper);
  for (const z of [-.78,.88]) for(const x of [-.43,.43]) box(x,.1,z,.18,.18,.25,rubber);
}
function dumbbell(x,y,z,r=.26) {
  cyl(x,y,z,.048,.66,chrome,'x');
  for (const dx of [-.34,.34]) { cyl(x+dx,y,z,r,.24,steel,'x',6); cyl(x+dx*1.38,y,z,r*.5,.02,copper,'x',6); }
}
function dumbbells() {
  for(const z of [-.62,.62]) { box(0,.1,z,1.25,.18,.18); beam([-.5,.17,z],[0,.75,z],.11); beam([.5,.17,z],[0,.75,z],.11); }
  for (const x of [-.36,.36]) box(x,.76,0,.11,.14,1.8);
  for (const z of [-.62,0,.62]) dumbbell(0,1.02,z,.25);
}
function barbell() {
  cyl(0,.39,0,.048,4.5,chrome,'x');
  for (const s of [-1,1]) for(let i=0;i<3;i++) plate(s*(1.26+i*.15),.39,0,.39-i*.035);
  for (const x of [-.72,.72]) cyl(x,.39,0,.052,.5,edge,'x');
}
function cable() {
  box(0,.1,0,2.25,.2,1.55);
  for(const x of [-.88,.88]) {
    box(x,1.65,-.3,.19,3.1,.22); box(x,1.65,.3,.11,3.1,.12);
    for(let y=.35;y<1.9;y+=.095) box(x,y,0,.48,.075,.5,rubber,.01);
    cyl(x,2.9,0,.16,.12,edge,'x'); beam([x,.3,-.5],[x,.3,.65],.12);
    box(x,1.8,.36,.23,.18,.18,copper); ring(x,1.56,.42,.13,.025,chrome);
  }
  box(0,3.1,-.3,1.95,.19,.22); cyl(0,3.05,.3,.045,1.8,chrome,'x');
}
function legpress() {
  box(0,.12,0,1.7,.2,2.4);
  for (const x of [-.65,.65]) { beam([x,.2,.9],[x,1.65,-1],.14); beam([x,.2,-.95],[x,1.65,-1],.14); }
  let sled=box(0,1.38,-.65,1.5,.17,.7,edge); sled.rotation.x=.65;
  let back=box(0,.65,.55,.7,.18,.85,pad,.06); back.rotation.x=-.65;
  box(0,.4,.95,.7,.18,.4,pad,.06);
  cyl(0,1.4,-.65,.06,2.2,chrome,'x'); for(const x of [-.92,.92]) plate(x,1.4,-.65,.32);
}
function treadmill() {
  box(0,.18,.1,1.22,.22,2.45,steel,.1); box(0,.31,.15,.94,.055,2.05,rubber,.04);
  for(const x of [-.55,.55]) { box(x,.34,.15,.12,.07,2.05,edge); beam([x,.28,-.9],[x,1.52,-1.12],.12); }
  box(0,1.52,-1.1,1.3,.14,.32,steel); const screen=box(0,1.68,-1.12,.72,.1,.42,pad); screen.rotation.x=.4;
  box(0,1.745,-1.11,.48,.018,.25,copper,.01);
  for(const x of [-.67,.67]) box(x,1.52,-.82,.12,.1,.55,rubber);
}
function bike() {
  for(const z of [-.8,.8]) box(0,.1,z,1,.18,.2);
  beam([0,.16,-.8],[0,.65,0],.17); beam([0,.16,.8],[0,.65,0],.17);
  cyl(0,.63,0,.49,.3,steel,'x'); ring(.16,.63,0,.36,.025,copper,'x');
  beam([0,.6,.2],[0,1.22,.38],.12); box(0,1.25,.38,.45,.12,.55,pad,.06);
  beam([0,.45,-.7],[0,1.52,-.8],.12); box(0,1.55,-.8,.75,.09,.14,rubber);
  cyl(0,.6,0,.05,.65,chrome,'x'); for(const x of [-.36,.36]) box(x,.6,0,.18,.08,.28,rubber);
}
function rower() {
  box(0,.21,.35,.22,.16,2.3,chrome); box(0,.1,1.35,.85,.16,.18);
  box(0,.38,.55,.52,.13,.42,pad,.06); cyl(0,.45,-.85,.42,.42,steel,'x');
  ring(.23,.45,-.85,.32,.026,copper,'x'); box(0,.1,-.85,.9,.17,.22);
  beam([0,.42,-.7],[0,1.03,-1.0],.07); box(0,1.05,-1,.36,.22,.08,pad);
  box(0,.52,-.25,.65,.08,.22,rubber);
}
function bands() {
  const colors=[copper,mat(0x895540,.05,.65),mat(0xd4a275,.05,.65)];
  for(let i=0;i<3;i++) { const m=ring((i-1)*.43,.13+i*.035,0,.48,.045,colors[i],'y'); m.scale.x=.75; m.scale.z=1.3; }
}
function kettlebells() {
  for (const [x,z,r] of [[-.53,.12,.36],[.25,.4,.3],[.52,-.32,.42]]) {
    const body=mesh(new THREE.SphereGeometry(r,32,24),steel,x,r*.85,z); body.scale.y=.9;
    cyl(x,.07,z,r*.62,.12,steel); ring(x,r*1.8,z,r*.62,r*.13,edge);
    cyl(x,r*.85,z+r*.94,r*.19,.025,copper,'z');
  }
}
const models = { 'power-rack':rack, 'adjustable-bench':bench, 'dumbbell-set':dumbbells, 'barbell-plates':barbell, 'cable-machine':cable, 'leg-press':legpress, treadmill, 'stationary-bike':bike, 'rowing-machine':rower, 'resistance-bands':bands, kettlebells };
window.renderProduct = (name,angle=0) => {
  scene.remove(group); group = new THREE.Group(); scene.add(group); models[name]();
  const bounds = new THREE.Box3().setFromObject(group), center = bounds.getCenter(new THREE.Vector3());
  const size = bounds.getSize(new THREE.Vector3()); const extent = Math.max(size.x, size.y, size.z, 1.5);
  const camera = new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
  const h=extent*.77; camera.left=-h*900/700; camera.right=h*900/700; camera.top=h; camera.bottom=-h;
  camera.position.copy(center).add(angle?new THREE.Vector3(-5,2.8,6):new THREE.Vector3(5,3.4,6)); camera.lookAt(center.x,center.y*.88,center.z); camera.updateProjectionMatrix();
  renderer.render(scene,camera); return renderer.domElement.toDataURL('image/png');
};
window.renderReady = true;
