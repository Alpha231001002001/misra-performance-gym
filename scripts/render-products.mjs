import { createServer } from 'vite';
import { chromium } from 'playwright-core';
import { mkdir, writeFile } from 'node:fs/promises';
const server = await createServer({ server: { port: 5175, host: '127.0.0.1' } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] });
try {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 } });
  await page.goto('http://127.0.0.1:5175/render.html'); await page.waitForFunction(() => window.renderReady);
  await mkdir('public/assets/products', { recursive: true });
  for (const name of ['power-rack','adjustable-bench','dumbbell-set','barbell-plates','cable-machine','leg-press','treadmill','stationary-bike','rowing-machine','resistance-bands','kettlebells']) {
    for (const angle of [0,1]) {
      const data = await page.evaluate(([n,a]) => window.renderProduct(n,a), [name,angle]);
      await writeFile(`public/assets/products/${name}${angle?'-detail':''}.png`, Buffer.from(data.split(',')[1], 'base64'));
    }
    console.log(name);
  }
} finally { await browser.close(); await server.close(); }
