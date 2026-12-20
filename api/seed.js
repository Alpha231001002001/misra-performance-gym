import { pathToFileURL } from 'node:url';
import { createDatabase } from './db.js';
import { migrate } from './migrate.js';
import { categories, products } from './catalog.js';
export async function seed(db) {
  await db.transaction(async tx => {
    for (const [slug,name] of categories) await tx.query('INSERT INTO categories(id,name,slug) VALUES($1,$2,$3) ON CONFLICT(id) DO NOTHING', [slug,name,slug]);
    for (const [slug,sku,name,category,price,stock,description,specs,variants,featured] of products) {
      await tx.query('INSERT INTO products(id,category_id,name,slug,description,status,specifications,featured) VALUES($1,$2,$3,$4,$5,$6,$7,$8) ON CONFLICT(id) DO NOTHING', [slug,category,name,slug,description,'active',JSON.stringify(specs),featured]);
      for (let i=0;i<variants.length;i++) await tx.query('INSERT INTO product_variants(id,product_id,sku,attributes,price,currency,stock) VALUES($1,$2,$3,$4,$5,$6,$7) ON CONFLICT(id) DO UPDATE SET sku=excluded.sku,attributes=excluded.attributes,price=excluded.price,currency=excluded.currency', [`${slug}-${i}`,slug,`${sku}${i ? '-B' : ''}`,JSON.stringify({name:variants[i]}),price+(i*100000),'INR',stock]);
      await tx.query('INSERT INTO product_images(id,product_id,url,alt,position) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING', [`${slug}-image`,slug,`/assets/products/${slug}.webp`,`Illustration of ${name}`,0]);
      await tx.query('INSERT INTO product_images(id,product_id,url,alt,position) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING', [`${slug}-detail`,slug,`/assets/products/${slug}-detail.webp`,`Alternate view of ${name}`,1]);
    }
  });
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = createDatabase(); await migrate(db); await seed(db); await db.close(); console.log('Sample catalog seeded.');
}
