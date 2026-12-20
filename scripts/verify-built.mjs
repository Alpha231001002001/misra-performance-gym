import { chromium } from 'playwright-core';
import { createDatabase } from '../api/db.js';
import { migrate } from '../api/migrate.js';
import { seed } from '../api/seed.js';
import { createApp } from '../api/server.js';
const db=createDatabase('',':memory:');await migrate(db);await seed(db);
const {app}=await createApp(db,{demoStaff:true});
const server=app.listen(0,'127.0.0.1');await new Promise(r=>server.once('listening',r));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const errors=[],page=await browser.newPage({viewport:{width:1365,height:850}});
  page.on('pageerror',e=>errors.push(e.message));
  const response=await page.goto(`http://127.0.0.1:${server.address().port}/`,{waitUntil:'networkidle'});
  if(response?.status()!==200)throw new Error(`Built page returned HTTP ${response?.status()}`);
  await page.getByRole('heading',{name:/Stronger Starts Here/}).waitFor();
  await page.locator('.gym-canvas canvas').waitFor();
  await page.getByRole('button',{name:'Strength floor'}).click();
  await page.getByRole('heading',{name:/Strength Floor/}).waitFor();
  await page.getByRole('link',{name:'Shop Equipment',exact:true}).first().click();
  await page.getByPlaceholder('Search equipment').waitFor();
  await page.setViewportSize({width:390,height:844});
  await page.reload({waitUntil:'networkidle'});
  await page.getByRole('button',{name:'Open menu'}).waitFor();
  await page.emulateMedia({reducedMotion:'reduce'});await page.reload({waitUntil:'networkidle'});
  if(await page.locator('.gym-canvas canvas').count())throw new Error('Reduced-motion production page rendered the animated canvas');
  if(errors.length)throw new Error(errors.join('\n'));
  console.log('Built production preview passed: served API shell, split 3D tour, scene navigation, mobile menu and reduced-motion fallback.');
} finally {await browser.close();await new Promise(r=>server.close(r));await db.close();}
