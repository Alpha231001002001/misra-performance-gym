import { useEffect, useState, type ReactNode } from 'react';
import { ArrowRight, Menu, Search, ShoppingBag, UserRound, X, Github, Linkedin, Phone, Mail, PackageCheck, Dumbbell, Truck } from 'lucide-react';
import { api, Link, money } from './lib';
import type { CartItem, Product } from './types';

export function Brand() {
  return <Link href="/" className="brand" aria-label="Misra Performance Gym home"><svg viewBox="0 0 44 44" aria-hidden="true"><path fill="currentColor" d="M3 5h9l10 15L32 5h9v34H30V20l-8 12-8-12v19H3z"/></svg><span>MISRA<small>PERFORMANCE GYM</small></span></Link>;
}
const nav=[['/','Home'],['/shop','Shop Equipment'],['/nutrition','Nutrition'],['/memberships','Memberships'],['/visit','Visit']];
export function Header({cart,route}:{cart:CartItem[];route:string}) {
  const [open,setOpen]=useState(false); const path=route.split('?')[0];
  return <header className="header"><div className="header-inner"><Brand/><nav className={open?'nav open':'nav'} aria-label="Main navigation">{nav.map(([href,label])=><Link key={href} href={href} onClick={()=>setOpen(false)} className={path===href || (href==='/shop'&&path.startsWith('/product/'))?'active':''}>{label}</Link>)}</nav><div className="header-actions"><Link href="/shop?search=1" className="icon-link search-link" aria-label="Search equipment"><Search size={20}/></Link><Link href="/account" className="icon-link" aria-label="Account"><UserRound size={20}/></Link><Link href="/cart" className="cart-link" aria-label={`Cart, ${cart.reduce((n,c)=>n+c.quantity,0)} items`}><ShoppingBag size={19}/><span>Cart</span><b>{cart.reduce((n,c)=>n+c.quantity,0)}</b></Link><button className="menu-button" aria-label={open?'Close menu':'Open menu'} aria-expanded={open} onClick={()=>setOpen(!open)}>{open?<X/>:<Menu/>}</button></div></div></header>;
}
export function ButtonLink({href,children,secondary=false}:{href:string;children:ReactNode;secondary?:boolean}) { return <Link href={href} className={`button ${secondary?'secondary':'primary'}`}>{children}<ArrowRight size={18}/></Link>; }
export function SectionHead({eyebrow,title,aside}:{eyebrow:string;title:string;aside?:ReactNode}) { return <div className="section-head"><div><div className="eyebrow"><span/>{eyebrow}</div><h2>{title}</h2></div>{aside}</div>; }
export function ProductCard({product:p}:{product:Product}) {
  return <Link href={`/product/${p.slug}`} className="product-card"><div className="product-art"><img src={p.image} alt={`Illustration of ${p.name}`} loading="lazy"/><span className="art-arrow"><ArrowRight size={18}/></span></div><div className="product-info"><div className="category-label">{p.category}</div><h3>{p.name}</h3><div className="product-meta"><strong>{money(p.price)}</strong><span className={p.stock?'stock':'stock out'}><i/>{p.stock?'In stock':'Out of stock'}</span></div></div></Link>;
}
export function Footer() {
  const [demoStaff,setDemoStaff]=useState(false);
  useEffect(()=>{api<{demoStaff:boolean}>('/config').then(c=>setDemoStaff(c.demoStaff)).catch(()=>{});},[]);
  return <footer className="footer">
    <div className="container creator-panel">
      <div><div className="eyebrow"><span/> ABOUT THE CREATOR</div><h2>Dipanko Misra</h2><p className="creator-role">Creative developer · ECE undergraduate</p></div>
      <div className="creator-story"><p>I’m Dipanko, an Electronics and Communication Engineering undergraduate who builds interactive web experiences. My interests include full-stack development, Java and real-time 3D graphics.</p><p>For this project, I brought together a React and TypeScript storefront, a Node.js API, a relational database and a scroll-controlled Three.js gym tour.</p><div className="skill-tags">{['React','TypeScript','Node.js','PostgreSQL','Three.js'].map(s=><span key={s}>{s}</span>)}</div></div>
    </div>
    <div className="container footer-grid"><div><Brand/><p>Equipment, training and an interactive view of the Misra Performance Gym.</p></div><div><h4>Explore</h4>{nav.slice(1).map(([h,l])=><Link key={h} href={h}>{l}</Link>)}</div><div><h4>Contact</h4><a href="mailto:misradipanko@gmail.com"><Mail size={15}/> misradipanko@gmail.com</a><a href="tel:+918240753063"><Phone size={15}/> +91 82407 53063</a><Link href="/visit">Visit & inquiries</Link></div><div><h4>Connect</h4><a href="https://www.linkedin.com/in/dipanko-misra-a06257354" target="_blank" rel="noreferrer"><Linkedin size={15}/> LinkedIn</a><a href="https://github.com/Alpha231001002001" target="_blank" rel="noreferrer"><Github size={15}/> GitHub</a><a href="https://alpha231001002001.github.io/JS-Projects/dipanko-portfolio/" target="_blank" rel="noreferrer">Portfolio <ArrowRight size={15}/></a></div></div>
    <div className="container footer-bottom"><span>© {new Date().getFullYear()} Misra Performance Gym</span><span>Sample catalog · Illustrative product imagery</span>{demoStaff&&<Link href="/staff">Store management</Link>}</div>
  </footer>;
}
export function Benefits() { return <div className="benefits"><div><Dumbbell/><span><b>Built for performance</b><small>Training essentials, curated</small></span></div><div><Truck/><span><b>Equipment delivery</b><small>Clear checkout estimates</small></span></div><div><PackageCheck/><span><b>Gym & coaching</b><small>Explore membership options</small></span></div></div>; }
