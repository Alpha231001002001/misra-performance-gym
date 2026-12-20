import { createRoot } from 'react-dom/client';
import '@fontsource/montserrat/800.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/outfit/400.css';
import '@fontsource/outfit/500.css';
import '@fontsource/outfit/600.css';
import '@fontsource/outfit/700.css';
import { useCart, useRoute, Link } from './lib';
import { Header, Footer } from './components';
import Home from './Home';
import { Shop, ProductDetail, Cart, Checkout } from './Shop';
import Nutrition from './Nutrition';
import { Account, Memberships, Visit, Staff } from './Services';
import './style.css';

function App() {
  const route=useRoute(),path=route.split('?')[0]; const {cart,update}=useCart();
  let page;
  if(path==='/')page=<Home/>;
  else if(path==='/shop')page=<Shop route={route}/>;
  else if(path.startsWith('/product/'))page=<ProductDetail key={path} slug={decodeURIComponent(path.slice(9))} update={update} cart={cart}/>;
  else if(path==='/cart')page=<Cart cart={cart} update={update}/>;
  else if(path==='/checkout')page=<Checkout cart={cart} route={route}/>;
  else if(path==='/nutrition')page=<Nutrition key={route}/>;
  else if(path==='/memberships')page=<Memberships/>;
  else if(path==='/visit')page=<Visit/>;
  else if(path==='/account')page=<Account/>;
  else if(path==='/staff')page=<Staff/>;
  else page=<main className="container page"><h1>Page not found</h1><Link href="/">Return home</Link></main>;
  return <><a className="skip-link" href="#main-content">Skip to content</a><Header cart={cart} route={route}/><div id="main-content">{page}</div><Footer/></>;
}
createRoot(document.getElementById('root')!).render(<App/>);
