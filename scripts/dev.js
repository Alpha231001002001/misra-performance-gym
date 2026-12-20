import { createServer } from 'vite';
import { createDatabase } from '../api/db.js';
import { migrate } from '../api/migrate.js';
import { seed } from '../api/seed.js';
import { createApp } from '../api/server.js';
const db=createDatabase(); await migrate(db); await seed(db);
const apiPort=Number(process.env.PORT||3001);
const vite=await createServer({server:{host:'127.0.0.1',port:5173,strictPort:false,proxy:{'/api':`http://127.0.0.1:${apiPort}`}}});
await vite.listen();
const webPort=vite.httpServer.address().port;
const {app,reconcilePending}=await createApp(db,{demoStaff:true,appUrl:process.env.APP_URL||`http://localhost:${webPort}`});
const server=app.listen(apiPort,'127.0.0.1',()=>console.log(`Misra Performance API on http://127.0.0.1:${apiPort} (${db.kind})`));
vite.printUrls();
const timer=setInterval(()=>reconcilePending().catch(console.error),60000); timer.unref();
async function close(){clearInterval(timer);await vite.close();await new Promise(r=>server.close(r));await db.close();}
process.once('SIGINT',()=>close().then(()=>process.exit())); process.once('SIGTERM',()=>close().then(()=>process.exit()));
