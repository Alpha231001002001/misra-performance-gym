import { useEffect, useRef, useState, type MutableRefObject } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { createGym } from './scene';

export function GymScene({progress,reduced,sceneIndex}:{progress:MutableRefObject<number>;reduced:boolean;sceneIndex:number}) {
  const host=useRef<HTMLDivElement>(null);
  const [fallback,setFallback]=useState(reduced);
  useEffect(()=>{
    const el=host.current;if(!el||reduced)return;
    let renderer:THREE.WebGLRenderer;
    try { renderer=new THREE.WebGLRenderer({antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:true}); }
    catch {setFallback(true);return;}
    renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));
    renderer.outputColorSpace=THREE.SRGBColorSpace;
    renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
    renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true;
    el.appendChild(renderer.domElement);
    const gym=createGym(), camera=new THREE.PerspectiveCamera(65,1,.08,100);
    const pmrem=new THREE.PMREMGenerator(renderer), room=new RoomEnvironment();
    const env=pmrem.fromScene(room,.04);gym.scene.environment=env.texture;gym.scene.environmentIntensity=.38;
    room.dispose();pmrem.dispose();
    let frame=0,current=progress.current,last=-1,visible=true,dirty=true,roofVisible=true,lastTime=performance.now();
    const resize=()=>{
      const w=el.clientWidth,h=el.clientHeight;if(!w||!h)return;
      camera.aspect=w/h;camera.fov=w<700?72:65;camera.updateProjectionMatrix();
      renderer.setSize(w,h,false);dirty=true;
    };
    const observer=new ResizeObserver(resize);observer.observe(el);resize();
    const intersection=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;if(visible)dirty=true;});
    intersection.observe(el);
    const render=(now:number)=>{
      frame=requestAnimationFrame(render);
      const dt=Math.min(1,Math.max(0,(now-lastTime)/1000));lastTime=now;
      if(!visible)return;
      const target=progress.current;
      current=reduced?target:current+(target-current)*(1-Math.exp(-dt*12));
      if(Math.abs(target-current)<.00015)current=target;
      if(!dirty&&Math.abs(current-last)<.00008)return;
      gym.position(camera,current);
      const nextRoof=current<.83;
      if(nextRoof!==roofVisible){roofVisible=nextRoof;renderer.shadowMap.needsUpdate=true;}
      renderer.render(gym.scene,camera);last=current;dirty=false;el.dataset.renderedProgress=String(current);
    };
    frame=requestAnimationFrame(render);
    const lost=(e:Event)=>{e.preventDefault();setFallback(true);};
    renderer.domElement.addEventListener('webglcontextlost',lost);
    return()=>{
      cancelAnimationFrame(frame);observer.disconnect();intersection.disconnect();
      renderer.domElement.removeEventListener('webglcontextlost',lost);
      gym.dispose();env.dispose();renderer.dispose();renderer.domElement.remove();
    };
  },[progress,reduced]);
  const stills=['entrance','strength','upper','cardio','overview'];
  return <div ref={host} className={`gym-canvas ${fallback?'fallback':''}`} style={fallback?{backgroundImage:`url('/assets/gym-${stills[sceneIndex]}.webp')`}:undefined} aria-hidden="true"/>;
}
