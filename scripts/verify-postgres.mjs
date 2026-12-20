// Optional isolated PostgreSQL verification. Install embedded-postgres locally first.
import EmbeddedPostgres from 'embedded-postgres';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
const port=await new Promise(resolve=>{const s=createServer();s.listen(0,'127.0.0.1',()=>{const p=s.address().port;s.close(()=>resolve(p));});});
const dir=await mkdtemp(join(tmpdir(),'copperline-pg-'));
const pg=new EmbeddedPostgres({databaseDir:join(dir,'cluster'),user:'postgres',password:'local-test',port,persistent:false,autoRehydrateSymlinks:true,onLog:()=>{},onError:console.error});
try {
  await pg.initialise(); await pg.start();
  const result=await new Promise(resolve=>{const child=spawn(process.execPath,['--test','tests/commerce.test.js'],{stdio:'inherit',env:{...process.env,TEST_DATABASE_URL:`postgres://postgres:local-test@127.0.0.1:${port}/postgres`}});child.on('exit',resolve);});
  if(result!==0)process.exitCode=1;
} finally { await pg.stop(); }
