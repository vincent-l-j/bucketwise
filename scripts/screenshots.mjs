// Regenerate the README screenshots in docs/screenshots/ from the sample data.
//   npm run screenshots
// Builds the static app, serves it on a spare port and drives Chromium with fixed settings, so the
// shots don't change with today's date. Real data/txns.csv and rates.csv are hidden from the page.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { chromium } from 'playwright';

const port = 8091;
const out = 'docs/screenshots';
const settings = {
  start: '2024-01-01', end: '2026-06-30', showTotal: true, interestOn: true,
  buckets: [{ toCat: 'Kids', fromCat: 'Savings' }],
};

execFileSync('node', ['build.mjs'], { stdio: 'inherit' });
const server = spawn('node', ['serve.mjs'], { env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'inherit'] });
await new Promise((resolve, reject) => {
  server.stdout.on('data', d => String(d).includes('Bucketwise:') && resolve());
  server.on('exit', code => reject(new Error(`serve.mjs exited (${code})`)));
});

const browser = await chromium.launch();
try {
  fs.mkdirSync(out, { recursive: true });
  for (const colorScheme of ['light', 'dark']) {
    const page = await browser.newPage({ viewport: { width: 1400, height: 1000 }, deviceScaleFactor: 2, colorScheme });
    await page.route(/\/data\/(txns|rates)\.csv$/, route => route.fulfill({ status: 404 }));
    await page.addInitScript(s => localStorage.setItem('bucketwise.v1', s), JSON.stringify(settings));
    await page.goto(`http://localhost:${port}/`);
    await page.waitForFunction(() => document.getElementById('status').textContent.includes('categories'));
    await page.screenshot({ path: `${out}/overview${colorScheme === 'dark' ? '-dark' : ''}.png` });
    if (colorScheme === 'light') {
      // Start the statement in 2025 so the clipped shot includes the first rate changes.
      await page.$$eval('#statements tbody tr', rows => rows.forEach(r => r.cells[0].textContent < '2025-01' && r.remove()));
      const panel = await page.$('#interest-panel');
      const box = await panel.boundingBox();
      await page.screenshot({ path: `${out}/interest.png`, fullPage: true, clip: { ...box, height: Math.min(box.height, 700) } });
    }
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}
console.log(`wrote ${out}/`);
