import { randomUUID } from 'node:crypto';
export const id = () => randomUUID();
export const now = () => new Date().toISOString();
export class AppError extends Error { constructor(message, status = 400) { super(message); this.status = status; } }
export function requireText(value, label, max = 250) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) throw new AppError(`Enter a valid ${label}.`);
  return value.trim();
}
export function email(value) {
  const v = requireText(value, 'email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) throw new AppError('Enter a valid email address.');
  return v;
}
export async function ensureProfile(db, user) {
  if (!/^[a-f0-9-]{36}$/i.test(user || '')) throw new AppError('A browser profile is required.');
  await db.transaction(async tx => {
    const t = now();
    await tx.query('INSERT INTO users(id,display_name,role,preferences,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$5) ON CONFLICT(id) DO NOTHING', [user,'Guest','customer','{}',t]);
    await tx.query('INSERT INTO carts(id,user_id,updated_at) VALUES($1,$2,$3) ON CONFLICT(user_id) DO NOTHING', [id(),user,t]);
  });
}
export async function getCart(db, user) {
  return db.query(`SELECT ci.quantity,v.id AS variant_id,v.sku,v.price,v.currency,v.stock,v.attributes,p.name,p.slug,
    (SELECT url FROM product_images WHERE product_id=p.id ORDER BY position LIMIT 1) AS image
    FROM cart_items ci JOIN carts c ON c.id=ci.cart_id JOIN product_variants v ON v.id=ci.variant_id JOIN products p ON p.id=v.product_id WHERE c.user_id=$1 ORDER BY p.name`, [user]);
}
export async function setCartItem(db, user, variant, quantity) {
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 20) throw new AppError('Quantity must be between 0 and 20.');
  await db.transaction(async tx => {
    await tx.query('UPDATE users SET updated_at=updated_at WHERE id=$1 RETURNING id', [user]);
    const [cart] = await tx.query('SELECT id FROM carts WHERE user_id=$1', [user]);
    const [v] = await tx.query("SELECT v.stock FROM product_variants v JOIN products p ON p.id=v.product_id WHERE v.id=$1 AND p.status='active'", [variant]);
    if (!cart || !v) throw new AppError('Product unavailable.', 404);
    if (quantity > v.stock) throw new AppError('That quantity is no longer in stock.');
    if (!quantity) await tx.query('DELETE FROM cart_items WHERE cart_id=$1 AND variant_id=$2', [cart.id,variant]);
    else await tx.query('INSERT INTO cart_items(cart_id,variant_id,quantity) VALUES($1,$2,$3) ON CONFLICT(cart_id,variant_id) DO UPDATE SET quantity=excluded.quantity', [cart.id,variant,quantity]);
  });
  return getCart(db,user);
}
export const shippingFor = subtotal => subtotal >= 500000 ? 0 : 19900;
export async function reserveOrder(db, user, key, delivery, provider) {
  requireText(key,'checkout reference',100);
  const address = { name:requireText(delivery?.name,'name',100), email:email(delivery?.email), address:requireText(delivery?.address,'street address',200), city:requireText(delivery?.city,'city',100), postal:requireText(delivery?.postal,'postal code',30), country:requireText(delivery?.country,'country',80) };
  return db.transaction(async tx => {
    await tx.query('UPDATE users SET updated_at=updated_at WHERE id=$1 RETURNING id', [user]);
    const [existing] = await tx.query('SELECT * FROM orders WHERE user_id=$1 AND request_key=$2', [user,key]);
    if (existing) return { ...existing, existing:true };
    const rows = await getCart(tx,user);
    if (!rows.length) throw new AppError('Your cart is empty.');
    let subtotal=0;
    for (const row of rows) {
      const changed = await tx.query('UPDATE product_variants SET stock=stock-$1 WHERE id=$2 AND stock >= $1 RETURNING id', [row.quantity,row.variant_id]);
      if (!changed.length) throw new AppError(`${row.name} has insufficient stock.`);
      subtotal += row.price*row.quantity;
    }
    const order = id(), t=now(), shipping=shippingFor(subtotal), total=subtotal+shipping;
    await tx.query('INSERT INTO orders(id,user_id,request_key,status,currency,subtotal,shipping,total,delivery,created_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)', [order,user,key,'pending','INR',subtotal,shipping,total,JSON.stringify(address),t]);
    for (const r of rows) await tx.query('INSERT INTO order_items(id,order_id,variant_id,name,sku,unit_price,quantity) VALUES($1,$2,$3,$4,$5,$6,$7)', [id(),order,r.variant_id,r.name,r.sku,r.price,r.quantity]);
    await tx.query('INSERT INTO payments(id,order_id,provider,amount,currency,status,created_at) VALUES($1,$2,$3,$4,$5,$6,$7)', [id(),order,provider,total,'INR','pending',t]);
    return { id:order, user_id:user, subtotal, shipping, total, currency:'INR', status:'pending' };
  });
}
export async function finishOrder(db, orderId, success) {
  return db.transaction(async tx => {
    const changed = await tx.query("UPDATE orders SET status=$1 WHERE id=$2 AND status='pending' RETURNING id,user_id", [success?'confirmed':'failed',orderId]);
    if (!changed.length) return;
    await tx.query('UPDATE payments SET status=$1 WHERE order_id=$2', [success?'paid':'failed',orderId]);
    const items=await tx.query('SELECT variant_id,quantity FROM order_items WHERE order_id=$1', [orderId]);
    if (!success) for (const item of items) await tx.query('UPDATE product_variants SET stock=stock+$1 WHERE id=$2', [item.quantity,item.variant_id]);
    else {
      for (const item of items) {
        const [cart] = await tx.query('SELECT id FROM carts WHERE user_id=$1', [changed[0].user_id]);
        await tx.query('DELETE FROM cart_items WHERE cart_id=$1 AND variant_id=$2 AND quantity=$3', [cart.id,item.variant_id,item.quantity]);
      }
    }
  });
}
export async function getOrder(db, user, orderId) {
  const [order] = await db.query('SELECT o.*,p.status AS payment_status,p.provider,p.provider_reference FROM orders o JOIN payments p ON p.order_id=o.id WHERE o.id=$1 AND o.user_id=$2', [orderId,user]);
  if (!order) throw new AppError('Order not found.',404);
  order.items=await db.query('SELECT * FROM order_items WHERE order_id=$1', [orderId]); return order;
}
