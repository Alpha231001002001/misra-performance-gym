import { createDatabase } from '../api/db.js';
import { migrate } from '../api/migrate.js';
import { seed } from '../api/seed.js';
import { createApp } from '../api/server.js';
const port=Number(process.env.PREVIEW_PORT||4317);
const db=createDatabase(); await migrate(db); await seed(db);
const {app,reconcilePending}=await createApp(db,{demoStaff:true,appUrl:`http://localhost:${port}`});
const server=app.listen(port,'127.0.0.1',async()=>{
  try {
    const [page,config]=await Promise.all([fetch(`http://127.0.0.1:${port}/`),fetch(`http://127.0.0.1:${port}/api/config`)]);
    console.log(`Misra preview: http://localhost:${port} (page ${page.status}, API ${config.status})`);
  } catch(error) { console.error(error); }
});
const timer=setInterval(()=>reconcilePending().catch(console.error),60000);timer.unref();
async function close(){clearInterval(timer);await new Promise(r=>server.close(r));await db.close();}
process.once('SIGINT',()=>close().then(()=>process.exit()));process.once('SIGTERM',()=>close().then(()=>process.exit()));
