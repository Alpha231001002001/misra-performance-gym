import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
const vite=await createServer({server:{host:'127.0.0.1',port:5188,strictPort:true}});await vite.listen();
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
  const page=await browser.newPage({viewport:{width:1440,height:900},deviceScaleFactor:1});
  page.on('pageerror',e=>console.error(e.message));
  await page.route('**/api/**',r=>r.fulfill({json:r.request().url().includes('products')?{items:[]}:r.request().url().includes('cart')?[]:{demoStaff:true}}));
  await page.goto('http://127.0.0.1:5188/',{waitUntil:'networkidle'});
  await page.waitForSelector('.gym-canvas canvas');
  await page.waitForTimeout(1500);
  await mkdir('test-results',{recursive:true});await mkdir('public/assets',{recursive:true});
  await page.screenshot({path:'test-results/misra-home.png'});
  const raw=await page.locator('.gym-canvas canvas').evaluate(c=>c.toDataURL('image/png'));
  await writeFile('test-results/gym-entrance.png',Buffer.from(raw.split(',')[1],'base64'));
  for(const [i,p] of [0.24,0.59,0.75,1].entries()){
    await page.evaluate(p=>{const t=document.querySelector('.tour-track');const s=document.querySelector('.gym-hero');const h=document.querySelector('.header').clientHeight;window.scrollTo({top:t.offsetTop-h+(t.offsetHeight-s.offsetHeight)*p,behavior:'instant'});},p);
    await page.waitForFunction(p=>Math.abs(Number(document.querySelector('.gym-canvas')?.dataset.renderedProgress)-p)<.002,p,{timeout:90000});
    const shot=await page.locator('.gym-canvas canvas').evaluate(c=>c.toDataURL('image/png'));
    await writeFile(`test-results/gym-view-${i+1}.png`,Buffer.from(shot.split(',')[1],'base64'));
  }
} finally {await browser.close();await vite.close();}
