// Run manually with Playwright. An optional checkout path makes it possible
// to run the same benchmark against an earlier build without editing it.
const {chromium} = require('playwright');
const assert = require('node:assert/strict');
const path = require('node:path');
const {pathToFileURL} = require('node:url');

async function battle(browser, url, map, speed) {
  const page = await browser.newPage({viewport:{width:1366,height:768}});
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(url);
    await page.evaluate(() => document.fonts.ready);
    if (process.argv[2] && !await page.locator('[data-map="' + map + '"]').count()) return null;
    const result = await page.evaluate(async ({map, speed}) => {
      const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
      document.querySelector('[data-map="' + map + '"]').click();
      document.querySelector('[data-speed="' + speed + '"]').click();
      // Fix the deployment seed, including the storm direction and AI.
      Math.random = () => 12344 / 65535;
      for (const army of document.querySelectorAll('.army')) {
        army.querySelector('.size').click();
        Array.from(document.querySelectorAll('#editor .choices button'))
          .find(button => button.textContent === '500').click();
      }
      let seed = 12345;
      Math.random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
      if (state[27] !== 500 || state[28] !== 500) throw new Error('Expected two full armies');
      // Exercise the real frame loop and compositor, including cold poses,
      // advancing ranks, first contact, night lighting and accumulated debris.
      await nextFrame();
      await nextFrame();
      const times = [];
      const start = performance.now();
      let last = start;
      document.querySelector('#start').click();
      while (state[26] < 1200 && phase === 'running') {
        await nextFrame();
        const now = performance.now();
        times.push(now - last);
        last = now;
        if (now - start > 120000) throw new Error('Benchmark timed out');
      }
      if (state[26] < 1200 && phase !== 'finished') throw new Error('Battle stopped');
      times.sort((a,b) => a - b);
      const seconds = (last - start) / 1000;
      return {
        map, speed, fps: +(times.length / seconds).toFixed(1),
        'p95 ms': +times[Math.ceil(.95 * times.length) - 1].toFixed(1),
        'over 50 ms': times.filter(t => t > 50).length,
        'ticks/s': Math.round(state[26] / seconds)
      };
    }, {map, speed});
    assert.deepEqual(errors, []);
    return result;
  } finally {
    await page.close();
  }
}

async function run() {
  const root = process.argv[2] || path.join(__dirname,'..');
  const url = pathToFileURL(path.resolve(root,'index.html')).href;
  const browser = await chromium.launch({executablePath:process.env.CHROME_PATH});
  try {
    const results = [];
    for (const map of ['desert','winter','city','meadow']) {
      const result = await battle(browser,url,map,4);
      if (result) results.push(result);
    }
    console.table(results);
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
