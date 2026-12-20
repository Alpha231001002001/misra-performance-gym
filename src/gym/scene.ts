import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// The building is modelled in metres. The roof can be lifted for the final plan view.
export function createGym() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#101d2b');
  scene.fog = new THREE.FogExp2('#142335', .014);
  const building = new THREE.Group(), roof = new THREE.Group();
  scene.add(building, roof);
  const materials: THREE.Material[] = [];
  const make = (color: string, metalness = 0, roughness = .65, extra: THREE.MeshStandardMaterialParameters = {}) => {
    const m = new THREE.MeshStandardMaterial({ color, metalness, roughness, ...extra });
    materials.push(m); return m;
  };
  const concrete = make('#526778', .08, .85), dark = make('#202f3d', .18, .68);
  const steel = make('#263540', .72, .3), edge = make('#53616b', .7, .34);
  const rubber = make('#141d25', .05, .85), pad = make('#303e49', .05, .82);
  const lime = make('#b7eb52', .35, .4), chrome = make('#a9bbc2', .9, .23);
  const strip = make('#e6f7ff', .15, .3, { emissive:'#c6eaff', emissiveIntensity: 3 });
  const glow = make('#b7eb52', .1, .4, { emissive:'#98d52b', emissiveIntensity: 1.3 });
  const glass = make('#6d9aad', .1, .18, { transparent:true, opacity:.25, side:THREE.DoubleSide, depthWrite:false });

  function textureFloor() {
    const c = document.createElement('canvas'); c.width = c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle='#647480'; ctx.fillRect(0,0,512,512);
    let seed=27;
    const rand=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    for(let i=0;i<26000;i++){const v=rand()>.5?255:0;ctx.fillStyle=`rgba(${v},${v},${v},${rand()*.075})`;ctx.fillRect(rand()*512,rand()*512,1+rand()*2,1+rand()*2);}
    ctx.fillStyle='#3b4b57';ctx.fillRect(0,0,512,3);ctx.fillRect(0,0,3,512);
    ctx.fillStyle='#81919b';ctx.fillRect(3,3,509,1);ctx.fillRect(3,3,1,509);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(12,24);return t;
  }
  const floor = make('#b3c1cb', .19, .4, { map:textureFloor() });
  function skylineTexture() {
    const c=document.createElement('canvas');c.width=2048;c.height=256;const ctx=c.getContext('2d')!;
    const sky=ctx.createLinearGradient(0,0,0,256);sky.addColorStop(0,'#243c52');sky.addColorStop(.58,'#55758b');sky.addColorStop(1,'#30495b');
    ctx.fillStyle=sky;ctx.fillRect(0,0,2048,256);
    let seed=92;const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
    for(let layer=0;layer<2;layer++){
      let x=0;while(x<2048){const w=18+random()*58,h=24+random()*(layer?100:135),y=256-h;
        ctx.fillStyle=layer?'#203546':'#3a566b';ctx.fillRect(x,y,w,h);
        if(random()>.6)ctx.fillRect(x+w*.45,y-10,2,10);
        for(let yy=y+8;yy<250;yy+=10)for(let xx=x+5;xx<x+w-3;xx+=8)if(random()>.55){ctx.fillStyle=random()>.7?'#91adb8':'#577384';ctx.fillRect(xx,yy,3,4);}
        x+=w+3;
      }
    }
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t;
  }
  const city=new THREE.MeshBasicMaterial({map:skylineTexture(),side:THREE.DoubleSide,color:'#b7ccd8'});materials.push(city);
  const shadowCanvas=document.createElement('canvas');shadowCanvas.width=shadowCanvas.height=128;
  const sx=shadowCanvas.getContext('2d')!,gradient=sx.createRadialGradient(64,64,8,64,64,64);
  gradient.addColorStop(0,'rgba(4,12,20,.65)');gradient.addColorStop(.55,'rgba(4,12,20,.32)');gradient.addColorStop(1,'rgba(4,12,20,0)');
  sx.fillStyle=gradient;sx.fillRect(0,0,128,128);
  const contact=new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(shadowCanvas),transparent:true,depthWrite:false,opacity:.8,side:THREE.DoubleSide});materials.push(contact);
  function add(geo: THREE.BufferGeometry, mat: THREE.Material, x:number,y:number,z:number, parent:THREE.Group=building) {
    const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  function box(x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material,parent:THREE.Group=building) {
    return add(new THREE.BoxGeometry(w,h,d),mat,x,y,z,parent);
  }
  function round(x:number,y:number,z:number,w:number,h:number,d:number,mat:THREE.Material) {
    return add(new RoundedBoxGeometry(w,h,d,2,Math.min(.055,w/4,h/4,d/4)),mat,x,y,z);
  }
  function cylinder(x:number,y:number,z:number,r:number,len:number,mat:THREE.Material,axis:'x'|'y'|'z'='y',sides=16) {
    const m=add(new THREE.CylinderGeometry(r,r,len,sides),mat,x,y,z);
    if(axis==='x')m.rotation.z=Math.PI/2;if(axis==='z')m.rotation.x=Math.PI/2;return m;
  }
  function beam(a:number[],b:number[],w:number,mat:THREE.Material,parent:THREE.Group=building) {
    const v=new THREE.Vector3(a[0],a[1],a[2]), end=new THREE.Vector3(b[0],b[1],b[2]), dir=end.clone().sub(v);
    const m=box(0,0,0,w,dir.length(),w,mat,parent);
    m.position.copy(v.add(end).multiplyScalar(.5));m.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize());return m;
  }
  function sign(lines:string[],w:number,h:number,x:number,y:number,z:number,rotation=0) {
    const c=document.createElement('canvas');c.width=1024;c.height=512;const ctx=c.getContext('2d')!;
    ctx.textAlign='center';ctx.textBaseline='middle';
    lines.forEach((line,i)=>{ctx.font=`800 ${lines.length===1?116:100}px Arial, sans-serif`;ctx.fillStyle=i===0?'#e3eff4':'#b7eb52';ctx.fillText(line,512,256+(i-(lines.length-1)/2)*112,950);});
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
    const m=new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.DoubleSide,depthWrite:false});materials.push(m);
    const mesh=add(new THREE.PlaneGeometry(w,h),m,x,y,z);mesh.rotation.y=rotation;mesh.castShadow=false;
  }
  // Ground floor, running lane and perimeter.
  box(0,-.16,0,18,.32,36,floor);
  box(0,.008,0,2.75,.015,30,rubber);
  for(const x of [-1.4,1.4])box(x,.022,0,.035,.018,30,lime);
  for(let z=-14;z<15;z+=1.2) for(const x of [-1.13,1.13])box(x,.023,z,.28,.015,.025,edge);
  for(const x of [-9,9]) {
    box(x,4,0,.24,8,36,concrete);
    const inward=x>0?-1:1;
    box(x+inward*.15,.25,0,.13,.5,36,dark);
    // Repeating acoustic fins and tall steel columns.
    for(let z=-17.5;z<18;z+=.42)box(x+inward*.16,2.05,z,.09,3.25,.06,dark);
    for(let z=-17;z<18;z+=3.5) {
      box(x+inward*.26,4,z,.36,8,.25,steel);
      box(x+inward*.46,4.5,z,.055,5.6,.055,glow);
    }
    // Upper glazing, with a fine structural grid.
    for(let z=-15.25;z<16;z+=3.5) {
      box(x+inward*.14,5.7,z,.04,2.55,3.1,glass);
      box(x+inward*.19,5.7,z,.08,.045,3.1,edge);
    }
    const view=add(new THREE.PlaneGeometry(35.5,2.55),city,x+inward*.2,5.7,0);
    view.rotation.y=inward*Math.PI/2;view.castShadow=false;
  }
  box(0,4,-18,18,8,.3,concrete);
  for(let x=-8.7;x<9;x+=.38)box(x,3.9,-17.8,.055,7.8,.07,dark);
  box(0,4.8,-17.63,7.2,2.3,.12,dark);
  sign(['MISRA','PERFORMANCE'],7,3.3,0,4.8,-17.54);
  sign(['STRENGTH ZONE'],5,2.3,-8.72,2.45,1,Math.PI/2);
  sign(['CARDIO DECK'],4.5,2,8.72,6.1,-7,-Math.PI/2);
  // Mezzanines and a connecting rear balcony.
  box(-6.9,4.03,-1.8,4.1,.27,27.5,concrete);
  box(6.95,4.03,-9.2,4.0,.27,15.5,concrete);
  box(0,4.03,-15.5,17.8,.27,4.6,concrete);
  function railing(x:number,z1:number,z2:number) {
    box(x,4.2,(z1+z2)/2,.08,.12,z2-z1,lime);
    box(x,5.23,(z1+z2)/2,.065,.065,z2-z1,chrome);
    for(let z=z1;z<=z2;z+=1.5)box(x,4.72,z,.055,1.06,.055,steel);
    box(x,4.72,(z1+z2)/2,.025,.92,z2-z1,glass);
  }
  railing(-4.86,-13.2,11.8);railing(4.95,-13.2,-1.5);
  box(0,5.23,-13.15,9.8,.065,.065,chrome);
  box(0,4.72,-13.15,9.8,.92,.025,glass);
  for(let x=-4.8;x<=4.9;x+=1.6)box(x,4.72,-13.15,.055,1.06,.055,steel);
  for(let z=-13;z<12;z+=3.5) {
    box(-5.03,3.87,z,.07,.06,3.1,strip);
    box(-5.15,2,z,.16,4,.16,steel);
  }
  // Staircase rising to the second floor.
  const steps=24, zStart=11.8, run=13.3, rise=4.16;
  for(let i=0;i<steps;i++){
    const z=zStart-(i+.5)*run/steps, y=(i+1)*rise/steps;
    box(6.65,y-.08,z,2.15,.16,run/steps+.015,steel);
    box(6.65,y+.005,z+run/steps/2-.035,2.1,.015,.045,lime);
  }
  for(const x of [5.57,7.73]) {
    beam([x,.05,zStart],[x,4.1,zStart-run],.14,steel);
    beam([x,1.13,zStart],[x,5.27,zStart-run],.055,chrome);
    for(let i=0;i<=steps;i+=4) {
      const z=zStart-i*run/steps,y=i*rise/steps;
      box(x,y+.57,z,.045,1.14,.045,steel);
    }
  }
  // Ceiling trusses and suspended linear lights.
  const ceiling=box(0,8.15,0,18,.22,36,dark,roof);ceiling.castShadow=false;
  for(let z=-17;z<18;z+=3.5) {
    box(0,7.83,z,17.8,.25,.19,steel,roof).castShadow=false;
    for(const x of [-6,0,6])box(x,7.7,z,.08,.24,.08,edge,roof).castShadow=false;
    const a=beam([-3.9,7.48,z+.2],[0,7.7,z+.2],.09,strip,roof);a.castShadow=false;
    const b=beam([0,7.7,z+.2],[3.9,7.48,z+.2],.09,strip,roof);b.castShadow=false;
  }
  for(const x of [-5.5,5.5]) {
    const duct=add(new THREE.CylinderGeometry(.28,.28,35,20),edge,x,7.53,0,roof);duct.rotation.x=Math.PI/2;
    for(let z=-16;z<17;z+=2.2){
      const band=add(new THREE.CylinderGeometry(.3,.3,.055,20),steel,x,7.53,z,roof);band.rotation.x=Math.PI/2;
    }
  }
  // Strength equipment, built from frames, plates, pads and chrome bars.
  function plate(x:number,y:number,z:number,r=.32) {
    cylinder(x,y,z,r,.12,rubber,'x',32);cylinder(x,y,z,.085,.14,chrome,'x');
    cylinder(x+.065,y,z,r*.72,.012,edge,'x',32);
    cylinder(x+.074,y,z,r*.52,.014,rubber,'x',32);
  }
  function floorContact(x:number,z:number,w:number,d:number,y=0) {
    const m=add(new THREE.PlaneGeometry(w,d),contact,x,y+.032,z);
    m.rotation.x=-Math.PI/2;m.castShadow=false;
  }
  function rack(x:number,z:number) {
    floorContact(x,z,3.2,3.1);
    for(const dx of [-.94,.94]) {
      box(x+dx,.1,z,.19,.18,1.9,steel);box(x+dx,.2,z,.2,.025,1.7,lime);
      for(const dz of [-.66,.66]) {
        box(x+dx,1.6,z+dz,.14,2.85,.14,steel);
        box(x+dx,3.05,z+dz,.17,.055,.17,lime);
        for(let y=.5;y<2.95;y+=.19)cylinder(x+dx,y,z+dz+.075,.021,.012,rubber,'z',10);
      }
      box(x+dx,2.93,z,.13,.13,1.5,steel);
      box(x+dx,1.5,z+.7,.2,.12,.22,lime);
    }
    box(x,2.94,z-.66,1.9,.14,.14,steel);
    cylinder(x,1.59,z+.8,.045,2.85,chrome,'x');
    for(const dx of [-1.27,1.27]){plate(x+dx,1.59,z+.8);plate(x+dx*1.12,1.59,z+.8,.27);}
  }
  function bench(x:number,z:number) {
    floorContact(x,z,1.65,2.8);
    for(const dz of [-.72,.78]){box(x,.09,z+dz,.83,.15,.17,steel);beam([x,.15,z+dz],[x,.62,z+dz*.55],.11,steel);}
    box(x,.62,z,.16,.15,1.65,steel);
    round(x,.73,z+.43,.56,.15,.53,pad);
    const back=round(x,1.01,z-.31,.59,.17,1.12,pad);back.rotation.x=.47;
  }
  function dumbbell(x:number,y:number,z:number,r=.2) {
    cylinder(x,y,z,.035,.56,chrome,'x');
    for(const dx of [-.29,.29])cylinder(x+dx,y,z,r,.19,rubber,'x',6);
  }
  for(const z of [7.8,2,-3.8,-9.6]) {rack(-6.55,z);bench(-3.55,z-.15);}
  for(const z of [9.3,6.9]) {
    // Compact dumbbell racks under the balcony.
    for(const x of [-3.6,-1.8])box(x,.53,z,.11,1.05,.65,steel);
    for(const y of [.4,.94]){
      box(-2.7,y-.1,z,2.05,.12,.55,steel);
      for(let x=-3.45;x<=-1.9;x+=.51)dumbbell(x,y+.15,z,.16);
    }
  }
  function treadmill(x:number,z:number,y:number) {
    floorContact(x,z,1.8,3.1,y);
    round(x,y+.15,z,1.15,.2,2.18,steel);box(x,y+.26,z+.1,.87,.03,1.84,rubber);
    for(const dx of [-.51,.51])beam([x+dx,y+.26,z-.8],[x+dx,y+1.4,z-1.0],.1,edge);
    box(x,y+1.4,z-.95,1.2,.12,.29,steel);
    const screen=box(x,y+1.53,z-.96,.65,.09,.34,glow);screen.rotation.x=.3;
  }
  function bike(x:number,z:number,y:number) {
    floorContact(x,z,1.5,2.5,y);
    for(const dz of [-.7,.7])box(x,y+.1,z+dz,.8,.16,.18,steel);
    beam([x,y+.15,z-.7],[x,y+.65,z],.14,steel);beam([x,y+.15,z+.7],[x,y+.65,z],.14,steel);
    cylinder(x,y+.61,z,.43,.28,steel,'x',32);cylinder(x+.15,y+.61,z,.28,.025,lime,'x',32);
    beam([x,y+.65,z],[x,y+1.17,z+.28],.1,edge);round(x,y+1.18,z+.3,.4,.12,.47,pad);
    beam([x,y+.4,z-.58],[x,y+1.45,z-.67],.1,steel);box(x,y+1.48,z-.67,.65,.08,.12,rubber);
  }
  for(const z of [-3.8,-7,-10.2])treadmill(6.8,z,4.18);
  for(const z of [7.5,4.5,1.5,-1.5,-4.5])treadmill(-6.8,z,4.18);
  for(const z of [-8,-11])bike(-6.8,z,4.18);
  for(const z of [-10,-6])bike(3.4,z,0);
  // Reception at the far end of the aisle.
  round(0,.52,-15.4,3.1,1.02,.85,dark);
  box(0,1.05,-15.4,3.25,.12,.95,edge);box(0,.82,-14.96,2.9,.035,.03,glow);
  const hemi=new THREE.HemisphereLight('#c5e1ff','#445465',2.0);scene.add(hemi);
  const sun=new THREE.DirectionalLight('#e1efff',2.4);sun.position.set(5,12,7);sun.castShadow=true;
  sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-16;sun.shadow.camera.right=16;sun.shadow.camera.top=20;sun.shadow.camera.bottom=-20;
  sun.shadow.normalBias=.035;sun.shadow.bias=-.0002;scene.add(sun);
  for(const z of [-12,-5,2,9,16]) {
    const light=new THREE.PointLight('#c1e4ff',45,12,2);light.position.set(0,6.9,z);scene.add(light);
  }
  const accent=new THREE.PointLight('#b7eb52',32,9,2);accent.position.set(0,3,-15);scene.add(accent);
  // Batch static geometry by material to keep the tour smooth on laptops.
  function batch(group:THREE.Group) {
    group.updateMatrixWorld(true);
    const bins=new Map<THREE.Material,THREE.BufferGeometry[]>();
    for(const obj of [...group.children]) {
      if(!(obj instanceof THREE.Mesh)||Array.isArray(obj.material))continue;
      const g=obj.geometry.index?obj.geometry.toNonIndexed():obj.geometry.clone();
      g.applyMatrix4(obj.matrix);
      if(!g.getAttribute('uv'))g.setAttribute('uv',new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count*2),2));
      const bin=bins.get(obj.material)||[];bin.push(g);bins.set(obj.material,bin);group.remove(obj);obj.geometry.dispose();
    }
    for(const [mat,geos] of bins) {
      const merged=mergeGeometries(geos,false);for(const g of geos)g.dispose();
      if(!merged)continue;
      const m=new THREE.Mesh(merged,mat);m.castShadow=mat!==strip&&mat!==glow&&mat!==glass&&mat!==contact&&mat!==city;m.receiveShadow=true;group.add(m);
    }
  }
  batch(building);batch(roof);
  roof.traverse(o=>{if(o instanceof THREE.Mesh)o.castShadow=false;});
  const path=new THREE.CatmullRomCurve3([
    new THREE.Vector3(2.1,1.72,16.3),new THREE.Vector3(.2,1.72,10.8),
    new THREE.Vector3(2.7,1.72,8),new THREE.Vector3(6.65,1.85,11.9),
    new THREE.Vector3(6.65,3.65,6.2),new THREE.Vector3(6.65,5.83,-1.7),
    new THREE.Vector3(4.1,5.9,-6.5),new THREE.Vector3(2.2,12,-5.5),
    new THREE.Vector3(4,30,4)
  ],false,'catmullrom',.25);
  const look=new THREE.CatmullRomCurve3([
    new THREE.Vector3(0,2.1,-9),new THREE.Vector3(-5,1.7,0),
    new THREE.Vector3(-5,1.8,2),new THREE.Vector3(6.5,2.8,0),
    new THREE.Vector3(6.5,4.8,-2),new THREE.Vector3(-3,5,-6),
    new THREE.Vector3(0,4.4,-10),new THREE.Vector3(0,1,-3),new THREE.Vector3(0,0,0)
  ],false,'catmullrom',.25);
  function position(camera:THREE.PerspectiveCamera,progress:number) {
    const p=THREE.MathUtils.clamp(progress,0,1);
    camera.position.copy(path.getPoint(p));
    const roll=THREE.MathUtils.smoothstep(p,.82,1)*Math.PI/2;
    camera.up.set(Math.sin(roll),Math.cos(roll),0);
    camera.lookAt(look.getPoint(p));
    roof.visible=p<.83;
  }
  function dispose() {
    scene.traverse(o=>{if(o instanceof THREE.Mesh)o.geometry.dispose();});
    for(const m of materials){if(m instanceof THREE.MeshStandardMaterial)m.map?.dispose();else if(m instanceof THREE.MeshBasicMaterial)m.map?.dispose();m.dispose();}
  }
  return {scene,position,dispose};
}
