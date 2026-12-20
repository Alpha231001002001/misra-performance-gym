import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowRight, ChevronRight, Mouse, MoveUpRight } from 'lucide-react';
import { api, Link } from './lib';
import { Benefits, ButtonLink, ProductCard, SectionHead } from './components';
import type { Product } from './types';
const GymScene=lazy(()=>import('./gym/GymScene').then(m=>({default:m.GymScene})));

const stops=[
  {name:'Entrance',at:0}, {name:'Strength floor',at:.24}, {name:'Upper deck',at:.59},
  {name:'Cardio zone',at:.75}, {name:'Building overview',at:1},
];
function Hero() {
  const track=useRef<HTMLElement>(null),stage=useRef<HTMLElement>(null);
  const progress=useRef(0), meter=useRef<HTMLDivElement>(null);
  const [scene,setScene]=useState(0);
  const [reduced]=useState(()=>window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(()=>{
    const update=()=>{
      if(reduced||!track.current||!stage.current)return;
      const header=document.querySelector('.header')?.clientHeight||78;
      const distance=track.current.offsetHeight-stage.current.offsetHeight;
      const p=Math.max(0,Math.min(1,(header-track.current.getBoundingClientRect().top)/Math.max(1,distance)));
      progress.current=p;
      meter.current?.style.setProperty('--progress',String(p));
      let index=0;for(let i=1;i<stops.length;i++)if(Math.abs(p-stops[i].at)<Math.abs(p-stops[index].at))index=i;
      setScene(index);
    };
    update();window.addEventListener('scroll',update,{passive:true});window.addEventListener('resize',update);
    return()=>{window.removeEventListener('scroll',update);window.removeEventListener('resize',update);};
  },[reduced]);
  function choose(index:number) {
    if(reduced){progress.current=stops[index].at;setScene(index);meter.current?.style.setProperty('--progress',String(stops[index].at));return;}
    if(!track.current||!stage.current)return;
    const header=document.querySelector('.header')?.clientHeight||78;
    const start=window.scrollY+track.current.getBoundingClientRect().top-header;
    const distance=track.current.offsetHeight-stage.current.offsetHeight;
    window.scrollTo({top:start+distance*stops[index].at,behavior:'smooth'});
  }
  function finish(){track.current?.nextElementSibling?.scrollIntoView({behavior:reduced?'instant':'smooth'});}
  return <section ref={track} className={`tour-track ${reduced?'reduced-tour':''}`} aria-label="Interactive two-storey gym tour">
    <section ref={stage} className={`hero gym-hero scene-${scene}`}>
      <Suspense fallback={<div className="gym-canvas"/>}><GymScene progress={progress} reduced={reduced} sceneIndex={scene}/></Suspense>
      <div className="hero-shade"/>
      <div className="hero-content container" key={scene}>
        {scene===0?<><div className="eyebrow hero-eyebrow"><span/> INTERACTIVE GYM TOUR</div><h1>Stronger<br/>Starts Here<span>.</span></h1><p>Explore the two-storey Misra Performance Gym. Scroll to roam the training floor.</p><div className="hero-actions"><ButtonLink href="/shop">Shop Equipment</ButtonLink><button className="button secondary" onClick={()=>choose(1)}>Start the Tour <MoveUpRight size={17}/></button></div></>:
        scene===1?<><div className="eyebrow"><span/> GROUND FLOOR</div><h1>Strength<br/>Floor<span>.</span></h1><p>Explore the racks, benches and free weights on the training floor.</p><ButtonLink href="/shop?category=racks-benches">Explore Equipment</ButtonLink></>:
        scene===2?<><div className="eyebrow"><span/> SECOND STOREY</div><h1>Upper<br/>Deck<span>.</span></h1><p>Head upstairs for cardio stations and a view across the gym.</p><ButtonLink href="/memberships">View Memberships</ButtonLink></>:
        scene===3?<><div className="eyebrow"><span/> CARDIO ZONE</div><h1>Find Your<br/>Pace<span>.</span></h1><p>Discover the upper-floor cardio deck and training options.</p><ButtonLink href="/shop?category=cardio-machines">Shop Cardio</ButtonLink></>:
        <><div className="eyebrow"><span/> BUILDING OVERVIEW</div><h1>Every Zone<span>.</span></h1><p>See the full layout from above, or arrange a visit to explore in person.</p><ButtonLink href="/visit">Book a Visit</ButtonLink></>}
      </div>
      <div className="tour-bottom container">
        <div className="tour-hint"><Mouse size={19}/><span>Scroll to roam</span><ArrowDown size={15}/></div>
        <div className="tour-controls" ref={meter}>
          <span className="tour-count">0{scene+1} <em>/</em> 05</span>
          <div className="tour-stops" aria-label="Tour locations">{stops.map((stop,i)=><button key={stop.name} onClick={()=>choose(i)} className={scene===i?'selected':''} aria-label={stop.name} aria-current={scene===i?'step':undefined}><span/>{stop.name}</button>)}</div>
        </div>
        <button className="skip-tour" onClick={finish}>Skip tour <ChevronRight size={15}/></button>
      </div>
    </section>
  </section>;
}
export default function Home() {
  const [products,setProducts]=useState<Product[]>([]),[error,setError]=useState('');
  useEffect(()=>{api<{items:Product[]}>('/products?size=4&sort=featured').then(r=>setProducts(r.items)).catch(e=>setError(e.message));},[]);
  return <><Hero/><div className="benefit-wrap"><Benefits/></div><section className="section container"><SectionHead eyebrow="CURATED FOR PERFORMANCE" title="Featured Equipment" aside={<Link href="/shop" className="text-link">View all equipment <ArrowRight size={17}/></Link>}/>{error?<p role="alert">{error}</p>:<div className="product-grid">{products.map(p=><ProductCard key={p.id} product={p}/>)}</div>}</section>
    <section className="section goal-section"><div className="container"><SectionHead eyebrow="TRAIN WITH PURPOSE" title="Choose Your Goal"/><div className="goal-grid">{[['bulk','Build Size','Support gradual weight gain with balanced meals.'],['shred','Fat Loss','Explore sustainable habits and balanced portions.'],['build','Muscular Build','Pair protein-containing meals with strength training.']].map(([id,title,desc],i)=><Link key={id} href={`/nutrition?goal=${id}`} className="goal-card"><span className="goal-number">0{i+1}</span><h3>{title}</h3><p>{desc}</p><span className="text-link">Explore pathway <ChevronRight size={16}/></span></Link>)}</div></div></section>
    <section className="section container"><div className="membership-banner"><div><div className="eyebrow"><span/> MEMBERSHIPS & COACHING</div><h2>Train at Misra.</h2><p>Compare Core, Pro and Elite access and arrange a free trial visit.</p></div><ButtonLink href="/memberships">Explore Memberships</ButtonLink></div></section></>;
}
