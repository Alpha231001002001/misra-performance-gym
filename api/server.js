import express from 'express';
import Stripe from 'stripe';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createDatabase } from './db.js';
import { migrate } from './migrate.js';
import { seed } from './seed.js';
import { AppError, id, now, email, requireText, ensureProfile, getCart, setCartItem, reserveOrder, finishOrder, getOrder } from './commerce.js';

const parse = value => { if (!value) return {}; try { return JSON.parse(value); } catch { return {}; } };
const wrap = fn => (req,res,next) => Promise.resolve(fn(req,res,next)).catch(next);
export async function createApp(db, config = {}) {
  const app=express(); app.use(express.json({limit:'100kb'}));
  const stripeKey=config.stripeKey ?? process.env.STRIPE_SECRET_KEY;
  if (stripeKey?.startsWith('sk_live_') && process.env.ALLOW_LIVE_PAYMENTS!=='true') throw new Error('Live payments are disabled. Use a Stripe test key for development.');
  const stripe=stripeKey ? new Stripe(stripeKey) : null;
  const appUrl=(config.appUrl ?? process.env.APP_URL ?? 'http://localhost:5173').replace(/\/$/,'');
  const demoStaff=config.demoStaff ?? false;
  app.get('/api/health', wrap(async (_,res) => { await db.query('SELECT 1'); res.json({ status:'ok' }); }));
  app.get('/api/config', (_,res) => res.json({ paymentMode:stripe?'stripe':'demo', paymentEnvironment:stripeKey?.startsWith('sk_live_')?'live':stripe?'test':'demo', demoStaff, currency:'USD' }));
  app.get('/api/categories', wrap(async (_,res) => res.json(await db.query('SELECT * FROM categories ORDER BY name'))));
  app.get('/api/products', wrap(async (req,res) => {
    const q=String(req.query.q||'').toLowerCase(), category=String(req.query.category||''), sort=String(req.query.sort||'featured');
    const max=Number(req.query.max||10000000), available=req.query.available==='true';
    let rows=await db.query(`SELECT p.*,c.name AS category,c.slug AS category_slug,
      (SELECT MIN(price) FROM product_variants WHERE product_id=p.id) AS price,
      (SELECT SUM(stock) FROM product_variants WHERE product_id=p.id) AS stock,
      (SELECT url FROM product_images WHERE product_id=p.id ORDER BY position LIMIT 1) AS image
      FROM products p JOIN categories c ON c.id=p.category_id WHERE p.status='active'`);
    rows=rows.filter(r=>(!q || `${r.name} ${r.description} ${r.category}`.toLowerCase().includes(q)) && (!category || r.category_slug===category) && r.price<=max && (!available || r.stock>0));
    rows.sort((a,b)=>sort==='price-asc'?a.price-b.price:sort==='price-desc'?b.price-a.price:sort==='name'?a.name.localeCompare(b.name):b.featured-a.featured || a.name.localeCompare(b.name));
    const page=Math.max(1,Math.floor(Number(req.query.page)||1)), size=Math.min(24,Math.max(1,Math.floor(Number(req.query.size)||8)));
    res.json({ items:rows.slice((page-1)*size,page*size), total:rows.length, page, pages:Math.max(1,Math.ceil(rows.length/size)) });
  }));
  app.get('/api/products/:slug', wrap(async (req,res) => {
    const [p]=await db.query('SELECT p.*,c.name AS category,c.slug AS category_slug FROM products p JOIN categories c ON c.id=p.category_id WHERE p.slug=$1 AND p.status=$2',[req.params.slug,'active']);
    if (!p) throw new AppError('Product not found.',404);
    p.specifications=parse(p.specifications); p.variants=(await db.query('SELECT * FROM product_variants WHERE product_id=$1 ORDER BY price',[p.id])).map(v=>({...v,attributes:parse(v.attributes)}));
    p.images=await db.query('SELECT * FROM product_images WHERE product_id=$1 ORDER BY position',[p.id]); res.json(p);
  }));
  app.use('/api', wrap(async (req,_res,next) => { if (req.path.startsWith('/staff') || req.path==='/inquiries/contact' || req.path==='/inquiries/membership') return next(); req.profile=String(req.get('X-Profile-Id')||''); await ensureProfile(db,req.profile); next(); }));
  app.get('/api/cart',wrap(async (req,res)=>res.json(await getCart(db,req.profile))));
  app.put('/api/cart/:variant',wrap(async (req,res)=>res.json(await setCartItem(db,req.profile,req.params.variant,req.body.quantity))));
  app.get('/api/profile',wrap(async (req,res)=>{ const [u]=await db.query('SELECT display_name,email,preferences FROM users WHERE id=$1',[req.profile]); res.json({...u,preferences:parse(u.preferences)}); }));
  app.put('/api/profile',wrap(async (req,res)=>{
    const name=requireText(req.body.display_name,'display name',100), mail=req.body.email?email(req.body.email):null;
    const preferences={unit:req.body.preferences?.unit==='lb'?'lb':'kg',diet:req.body.preferences?.diet==='vegetarian'?'vegetarian':req.body.preferences?.diet==='vegan'?'vegan':'any'};
    await db.query('UPDATE users SET display_name=$1,email=$2,preferences=$3,updated_at=$4 WHERE id=$5',[name,mail,JSON.stringify(preferences),now(),req.profile]); res.json({display_name:name,email:mail,preferences});
  }));
  app.get('/api/orders',wrap(async (req,res)=>res.json(await db.query('SELECT id,status,total,currency,created_at FROM orders WHERE user_id=$1 ORDER BY created_at DESC',[req.profile]))));
  app.get('/api/orders/:id',wrap(async (req,res)=>res.json(await getOrder(db,req.profile,req.params.id))));
  async function reconcile(orderId,reference) {
    if (!stripe || !reference) return;
    const session=await stripe.checkout.sessions.retrieve(reference);
    if (session.payment_status==='paid') await finishOrder(db,orderId,true);
    else if (session.status==='expired') await finishOrder(db,orderId,false);
  }
  app.post('/api/checkout',wrap(async (req,res)=>{
    const order=await reserveOrder(db,req.profile,req.body.requestKey,req.body.delivery,stripe?'stripe':'demo');
    if (order.existing) {
      const [payment]=await db.query('SELECT * FROM payments WHERE order_id=$1',[order.id]);
      if (stripe && payment.provider_reference && order.status==='pending') {
        const session=await stripe.checkout.sessions.retrieve(payment.provider_reference); return res.json({orderId:order.id,url:session.url,status:order.status});
      }
      return res.json({orderId:order.id,status:order.status,mode:stripe?'stripe':'demo'});
    }
    if (!stripe) { await finishOrder(db,order.id,req.body.demoResult!=='failure'); return res.json({orderId:order.id,status:req.body.demoResult==='failure'?'failed':'confirmed',mode:'demo'}); }
    try {
      const full=await getOrder(db,req.profile,order.id);
      const line_items=full.items.map(i=>({quantity:i.quantity,price_data:{currency:'usd',unit_amount:i.unit_price,product_data:{name:i.name}}}));
      if (order.shipping) line_items.push({quantity:1,price_data:{currency:'usd',unit_amount:order.shipping,product_data:{name:'Delivery'}}});
      const session=await stripe.checkout.sessions.create({mode:'payment',payment_method_types:['card'],line_items,success_url:`${appUrl}/checkout?order=${order.id}`,cancel_url:`${appUrl}/checkout?cancel=${order.id}`,client_reference_id:order.id,metadata:{orderId:order.id}},{idempotencyKey:order.id});
      await db.query('UPDATE payments SET provider_reference=$1 WHERE order_id=$2',[session.id,order.id]);
      res.json({orderId:order.id,url:session.url,status:'pending'});
    } catch (error) { await finishOrder(db,order.id,false); throw new AppError('Checkout could not start. Your items remain in the cart.',502); }
  }));
  app.post('/api/orders/:id/refresh',wrap(async (req,res)=>{
    const order=await getOrder(db,req.profile,req.params.id);
    if (order.status==='pending' && order.provider==='stripe') await reconcile(order.id,order.provider_reference);
    res.json(await getOrder(db,req.profile,req.params.id));
  }));
  app.post('/api/orders/:id/cancel',wrap(async (req,res)=>{
    const order=await getOrder(db,req.profile,req.params.id);
    if (stripe && order.status==='pending' && order.provider_reference) {
      const session=await stripe.checkout.sessions.retrieve(order.provider_reference);
      if (session.status==='open') { await stripe.checkout.sessions.expire(session.id); await finishOrder(db,order.id,false); }
      else await reconcile(order.id,order.provider_reference);
    }
    res.json(await getOrder(db,req.profile,req.params.id));
  }));
  app.get('/api/plans',wrap(async (req,res)=>res.json((await db.query('SELECT * FROM nutrition_plans WHERE user_id=$1 ORDER BY created_at DESC',[req.profile])).map(p=>({...p,inputs:parse(p.inputs),content:parse(p.content)})))));
  app.post('/api/plans',wrap(async (req,res)=>{
    const goal=requireText(req.body.goal,'goal',30); if (!['bulk','shred','build'].includes(goal)) throw new AppError('Choose a supported goal.');
    if (!Array.isArray(req.body.content?.meals) || req.body.content.meals.length>12) throw new AppError('Add a valid meal plan.');
    const planId=id(),t=now(); await db.query('INSERT INTO nutrition_plans(id,user_id,goal,unit,inputs,content,rule_version,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$8)',[planId,req.profile,goal,req.body.unit==='lb'?'lb':'kg',req.body.saveInputs?JSON.stringify(req.body.inputs||{}):null,JSON.stringify(req.body.content),'educational-v1',t]); res.status(201).json({id:planId});
  }));
  app.delete('/api/plans/:id',wrap(async (req,res)=>{ await db.query('DELETE FROM nutrition_plans WHERE id=$1 AND user_id=$2',[req.params.id,req.profile]); res.json({ok:true}); }));
  app.post('/api/inquiries/membership',wrap(async (req,res)=>{
    const plan=requireText(req.body.plan,'membership',20); if (!['Core','Pro','Elite'].includes(plan)) throw new AppError('Choose a membership.');
    const inquiry=id(); await db.query('INSERT INTO membership_inquiries(id,plan,name,email,preferred_time,status,created_at) VALUES($1,$2,$3,$4,$5,$6,$7)',[inquiry,plan,requireText(req.body.name,'name',100),email(req.body.email),String(req.body.preferred_time||'').slice(0,100),'new',now()]); res.status(201).json({id:inquiry});
  }));
  app.post('/api/inquiries/contact',wrap(async (req,res)=>{
    const inquiry=id(); await db.query('INSERT INTO contact_inquiries(id,name,email,message,status,created_at) VALUES($1,$2,$3,$4,$5,$6)',[inquiry,requireText(req.body.name,'name',100),email(req.body.email),requireText(req.body.message,'message',2000),'new',now()]); res.status(201).json({id:inquiry});
  }));
  app.use('/api/staff',(req,_res,next)=>{ if (!demoStaff) return next(new AppError('Staff demo is unavailable.',403)); next(); });
  app.get('/api/staff',wrap(async (_,res)=>res.json({
    products:await db.query('SELECT p.id,p.name,p.description,p.status,p.specifications,p.category_id,v.id AS variant_id,v.sku,v.price,v.stock FROM products p JOIN product_variants v ON v.product_id=p.id ORDER BY p.name,v.price'),
    orders:await db.query('SELECT id,status,total,created_at FROM orders ORDER BY created_at DESC'),
    memberships:await db.query('SELECT * FROM membership_inquiries ORDER BY created_at DESC'), contacts:await db.query('SELECT * FROM contact_inquiries ORDER BY created_at DESC'),
  })));
  app.post('/api/staff/products',wrap(async (req,res)=>{
    const name=requireText(req.body.name,'product name',120), description=requireText(req.body.description,'description',2000), sku=requireText(req.body.sku,'SKU',40);
    const {price,stock,category}=req.body;
    if (!Number.isInteger(price)||price<0||!Number.isInteger(stock)||stock<0) throw new AppError('Enter a valid price and stock count.');
    const [cat]=await db.query('SELECT id FROM categories WHERE id=$1',[category]);
    const [duplicate]=await db.query('SELECT id FROM product_variants WHERE sku=$1',[sku]);
    if (!cat || duplicate) throw new AppError('Choose a category and a unique SKU.');
    const productId=`${name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')||'product'}-${id().slice(0,8)}`;
    await db.transaction(async tx=>{
      await tx.query('INSERT INTO products(id,category_id,name,slug,description,status,specifications,featured) VALUES($1,$2,$3,$1,$4,$5,$6,0)',[productId,category,name,description,'active',JSON.stringify(['See product description'])]);
      await tx.query('INSERT INTO product_variants(id,product_id,sku,attributes,price,currency,stock) VALUES($1,$2,$3,$4,$5,$6,$7)',[id(),productId,sku,JSON.stringify({name:'Standard'}),price,'USD',stock]);
      await tx.query('INSERT INTO product_images(id,product_id,url,alt,position) VALUES($1,$2,$3,$4,0)',[id(),productId,'/assets/products/power-rack.webp',`Illustrative placeholder for ${name}`]);
    }); res.status(201).json({id:productId});
  }));
  app.put('/api/staff/products/:id',wrap(async (req,res)=>{
    const name=requireText(req.body.name,'product name',120),description=requireText(req.body.description,'description',2000);
    if (!['active','archived'].includes(req.body.status)) throw new AppError('Choose a product status.');
    const specs=Array.isArray(req.body.specifications)?req.body.specifications.map(s=>requireText(s,'specification',150)).slice(0,20):[];
    await db.query('UPDATE products SET name=$1,description=$2,status=$3,specifications=$4 WHERE id=$5',[name,description,req.body.status,JSON.stringify(specs),req.params.id]); res.json({ok:true});
  }));
  app.put('/api/staff/variants/:id',wrap(async (req,res)=>{
    const {stock,price}=req.body; if (!Number.isInteger(stock)||stock<0||!Number.isInteger(price)||price<0) throw new AppError('Enter a valid price and stock count.');
    await db.query('UPDATE product_variants SET stock=$1,price=$2 WHERE id=$3',[stock,price,req.params.id]); res.json({ok:true});
  }));
  app.put('/api/staff/inquiries/:type/:id',wrap(async (req,res)=>{
    const table=req.params.type==='membership'?'membership_inquiries':req.params.type==='contact'?'contact_inquiries':null;
    if (!table || !['new','contacted','closed'].includes(req.body.status)) throw new AppError('Invalid inquiry update.');
    await db.query(`UPDATE ${table} SET status=$1 WHERE id=$2`,[req.body.status,req.params.id]); res.json({ok:true});
  }));
  app.put('/api/staff/orders/:id',wrap(async (req,res)=>{
    if (!['confirmed','shipped','delivered'].includes(req.body.status)) throw new AppError('Invalid order status.');
    await db.query("UPDATE orders SET status=$1 WHERE id=$2 AND status IN ('confirmed','shipped','delivered')",[req.body.status,req.params.id]); res.json({ok:true});
  }));
  app.use(express.static(fileURLToPath(new URL('../dist',import.meta.url))));
  app.use((req,res,next)=>{ if (req.method==='GET' && !req.path.startsWith('/api') && req.accepts('html')) return res.sendFile(fileURLToPath(new URL('../dist/index.html',import.meta.url)),error=>{if(error) next(error);}); next(); });
  app.use((error,_req,res,_next)=>{ if (!(error instanceof AppError)) console.error(error); res.status(error.status||500).json({error:error instanceof AppError?error.message:'Something went wrong. Please try again.'}); });
  async function reconcilePending() {
    if (!stripe) return;
    const pending=await db.query("SELECT order_id,provider_reference FROM payments WHERE provider='stripe' AND status='pending' AND provider_reference IS NOT NULL");
    for (const p of pending) { try { await reconcile(p.order_id,p.provider_reference); } catch (e) { console.error('Payment reconciliation deferred:',e.message); } }
  }
  return { app,reconcilePending };
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const db=createDatabase(); await migrate(db);
  if (db.kind==='sqlite' || process.env.SEED_SAMPLE_CATALOG==='true') await seed(db);
  const {app,reconcilePending}=await createApp(db);
  const server=app.listen(Number(process.env.PORT||3001),()=>console.log(`Misra API listening on ${process.env.PORT||3001} (${db.kind})`));
  const timer=setInterval(()=>reconcilePending().catch(console.error),60000); timer.unref();
  const close=()=>{clearInterval(timer); server.close(()=>db.close());}; process.on('SIGINT',close); process.on('SIGTERM',close);
}
