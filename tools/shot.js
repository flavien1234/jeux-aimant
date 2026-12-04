// Capture d'écran de niveaux avec la solution jouée (trajectoire visible).
//   node tools/shot.js <dossier> <n°> [n° ...]     (n° = index 1..30)
//   node tools/shot.js <dossier> 3 --edit           (vue de préparation)
'use strict';
const path = require('path');
const { chromium } = require('playwright');
(async () => {
  const [out, ...rest] = process.argv.slice(2);
  const edit = rest.includes('--edit');
  const empty = rest.includes('--empty');
  const nums = rest.filter(a => !a.startsWith('--'));
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1180, height: 820 }, deviceScaleFactor: 1 });
  page.on('pageerror', e => console.log('ERREUR', e.message));
  for (const n of nums) {
    const mode = empty ? '' : (edit ? '&solution=1' : '&solution=run');
    await page.goto('file://' + path.join(__dirname, '../index.html') + '?level=' + n + mode);
    if (!edit) {
      await page.evaluate(() => { window.TrajectoiresDebug.G.speed = 4; });
      await page.waitForFunction(() => { const s = window.TrajectoiresDebug.G.sim; return !s || s.status !== 'running'; }, null, { timeout: 30000 }).catch(() => {});
      await page.evaluate(() => { document.querySelector('#modal-win').hidden = true; });
    }
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, 'level-' + n + '.png') });
    console.log('ok', n);
  }
  await browser.close();
})();
