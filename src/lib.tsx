import { useEffect, useState, type AnchorHTMLAttributes } from 'react';
import type { CartItem } from './types';

let profile = localStorage.getItem('copperline-profile');
if (!profile) { profile=crypto.randomUUID(); localStorage.setItem('copperline-profile',profile); }
export async function api<T>(path:string, options:RequestInit = {}):Promise<T> {
  const res=await fetch(`/api${path}`,{...options,headers:{'Content-Type':'application/json','X-Profile-Id':profile!,...options.headers}});
  const body=await res.json(); if (!res.ok) throw new Error(body.error||'Something went wrong.'); return body as T;
}
export const send = <T,>(path:string, method:string, body:unknown) => api<T>(path,{method,body:JSON.stringify(body)});
export const money = (paise:number) => new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits: paise%100 ? 2 : 0}).format(paise/100);
export const date = (s:string) => new Intl.DateTimeFormat('en',{dateStyle:'medium'}).format(new Date(s));
export function navigate(to:string, replace=false) {
  if (replace) history.replaceState(null,'',to); else history.pushState(null,'',to);
  window.dispatchEvent(new Event('copperline-route')); if (!replace) window.scrollTo({top:0,behavior:'instant'});
}
export function useRoute() {
  const [route,setRoute]=useState(location.pathname+location.search);
  useEffect(()=>{const update=()=>setRoute(location.pathname+location.search); window.addEventListener('popstate',update); window.addEventListener('copperline-route',update); return()=>{window.removeEventListener('popstate',update);window.removeEventListener('copperline-route',update);};},[]);
  return route;
}
export function Link({href='',onClick,...props}:AnchorHTMLAttributes<HTMLAnchorElement>) {
  return <a href={href} {...props} onClick={e=>{onClick?.(e); if (!e.defaultPrevented && e.button===0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && href.startsWith('/')) {e.preventDefault();navigate(href);} }} />;
}
export function useCart() {
  const [cart,setCart]=useState<CartItem[]>([]);
  useEffect(()=>{const load=()=>api<CartItem[]>('/cart').then(setCart).catch(()=>{}); load(); window.addEventListener('cart-change',load); return()=>window.removeEventListener('cart-change',load);},[]);
  async function update(variant:string,quantity:number) { const next=await send<CartItem[]>(`/cart/${variant}`,'PUT',{quantity}); setCart(next); window.dispatchEvent(new Event('cart-change')); return next; }
  return {cart,update};
}
export const refreshCart=()=>window.dispatchEvent(new Event('cart-change'));
export function useLoad<T>(path:string) {
  const [data,setData]=useState<T|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true);
  useEffect(()=>{let active=true;setLoading(true);setError('');api<T>(path).then(v=>{if(active)setData(v);}).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);}); return()=>{active=false;};},[path]);
  return {data,error,loading};
}
export function Notice({children,error=false}:{children:React.ReactNode;error?:boolean}) { return <div className={`notice ${error?'error':''}`} role={error?'alert':'status'}>{children}</div>; }
