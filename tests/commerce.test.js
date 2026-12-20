import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createDatabase } from '../api/db.js';
import { migrate } from '../api/migrate.js';
import { seed } from '../api/seed.js';
import { createApp } from '../api/server.js';
import { toKg, fromKg } from '../shared/nutrition.js';
let db,server,base;
const profile=randomUUID();
const delivery={name:'Test Customer',email:'customer@example.com',address:'10 Test Street',city:'Test City',postal:'12345',country:'India'};
async function request(path,method='GET',body) {
  const r=await fetch(base+path,{method,headers:{'Content-Type':'application/json','X-Profile-Id':profile},body:body===undefined?undefined:JSON.stringify(body)});
  return {status:r.status,body:await r.json()};
}
before(async()=>{
  db=createDatabase(process.env.TEST_DATABASE_URL||'',':memory:'); await migrate(db); await migrate(db); await seed(db); await seed(db);
  console.log(`Database adapter checked: ${db.kind}`);
  const {app}=await createApp(db,{stripeKey:'',demoStaff:true}); server=app.listen(0,'127.0.0.1'); await new Promise(r=>server.once('listening',r));base=`http://127.0.0.1:${server.address().port}/api`;
});
after(async()=>{await new Promise(r=>server.close(r));await db.close();});
test('catalog search, category, availability, sorting and pagination',async()=>{
  const all=await request('/products?size=4&page=2&sort=price-asc');assert.equal(all.body.total,11);assert.equal(all.body.items.length,4);
  const filtered=await request('/products?q=power&category=racks-benches&available=true');assert.equal(filtered.body.items[0].slug,'power-rack');
  const detail=await request('/products/power-rack');assert.equal(detail.body.variants[0].price,129900);assert.ok(detail.body.images.length);
});
test('failed payment releases stock, successful purchase persists and retries are idempotent',async()=>{
  assert.equal((await request('/cart/power-rack-0','PUT',{quantity:2})).status,200);
  const failure=await request('/checkout','POST',{requestKey:randomUUID(),delivery,demoResult:'failure',total:1});assert.equal(failure.body.status,'failed');
  assert.equal((await request('/products/power-rack')).body.variants[0].stock,8);
  const key=randomUUID(),paid=await request('/checkout','POST',{requestKey:key,delivery,demoResult:'success',total:1});assert.equal(paid.body.status,'confirmed');
  const order=(await request(`/orders/${paid.body.orderId}`)).body;assert.equal(order.total,259800);assert.equal(order.payment_status,'paid');assert.equal(order.items[0].quantity,2);
  const again=await request('/checkout','POST',{requestKey:key,delivery});assert.equal(again.body.orderId,paid.body.orderId);
  assert.equal((await request('/products/power-rack')).body.variants[0].stock,6);assert.deepEqual((await request('/cart')).body,[]);
});
test('stock limits and profile preferences',async()=>{
  assert.equal((await request('/cart/power-rack-0','PUT',{quantity:20})).status,400);
  const p=await request('/profile','PUT',{display_name:'Tester',email:'tester@example.com',preferences:{unit:'lb',diet:'vegan'}});assert.equal(p.body.preferences.unit,'lb');
});
test('concurrent checkout retries reserve stock only once',async()=>{
  await request('/cart/adjustable-bench-0','PUT',{quantity:1});
  const key=randomUUID();
  const results=await Promise.all([1,2,3].map(()=>request('/checkout','POST',{requestKey:key,delivery})));
  assert.ok(results.every(r=>r.status===200));assert.equal(new Set(results.map(r=>r.body.orderId)).size,1);
  assert.equal((await request('/products/adjustable-bench')).body.variants[0].stock,13);
});
test('nutrition units, saving without sensitive inputs and deletion',async()=>{
  assert.ok(Math.abs(toKg(fromKg(70,'lb'),'lb')-70)<1e-9);
  const saved=await request('/plans','POST',{goal:'build',unit:'lb',saveInputs:false,inputs:{weight:154},content:{meals:[{label:'Lunch',idea:'Lentil bowl',serving:'Usual portion'}]}});
  const plans=(await request('/plans')).body;assert.equal(plans.length,1);assert.deepEqual(plans[0].inputs,{});
  await request(`/plans/${saved.body.id}`,'DELETE');assert.equal((await request('/plans')).body.length,0);
});
test('membership and contact inquiries appear in demo operations',async()=>{
  const m=await request('/inquiries/membership','POST',{plan:'Pro',name:'Tester',email:'tester@example.com',preferred_time:'Saturday'});
  const c=await request('/inquiries/contact','POST',{name:'Tester',email:'tester@example.com',message:'Tour request'});
  assert.equal(m.status,201);assert.equal(c.status,201);
  await request(`/staff/inquiries/membership/${m.body.id}`,'PUT',{status:'contacted'});
  const staff=(await request('/staff')).body;assert.equal(staff.memberships[0].status,'contacted');assert.equal(staff.contacts.length,1);
  assert.equal((await request('/staff/variants/power-rack-0','PUT',{stock:4,price:120000})).status,200);
  assert.equal((await request('/products/power-rack')).body.variants[0].price,120000);
});
