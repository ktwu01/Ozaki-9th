import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const assets = JSON.parse(await readFile('public/ninth/assets.json', 'utf8')).assets
  .filter(asset => asset.kind === 'Opening photograph');
assert.equal(assets.length, 8);
for (const asset of assets) {
  assert.match(asset.license, /^CC (BY|BY-SA) [\d.]+$/);
  const bytes = await readFile(`public/ninth/${asset.path}`);
  assert.equal(createHash('sha256').update(bytes).digest('hex'), asset.sha256);
  assert.ok(bytes.length < 180000);
}
const browser = await chromium.launch({ channel: 'chrome', headless: true });
const errors = [];
const url = `${process.env.NINTH_URL ?? 'http://127.0.0.1:5174'}/ninth.html`;
await mkdir('output/playwright/ninth/prologue', { recursive: true });
try {
  for (const width of [1440, 375]) {
    for (const reducedMotion of ['no-preference', 'reduce']) {
      const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion });
      page.on('pageerror', error => errors.push(String(error)));
      await page.goto(url);
      await page.locator('#play').click();
      if (reducedMotion === 'no-preference') await page.locator('#pause-intro').click();
      assert.equal(await page.locator('#pause-intro').textContent(), 'Play');
      const photo = page.locator('.opening-earth');
      async function checkPhoto(path) {
        await page.waitForFunction(path => {
          const image = document.querySelector('.opening-earth');
          return image?.getAttribute('src') === `./${path}` && image.complete && image.naturalWidth > 0;
        }, path);
        assert.equal(await photo.getAttribute('alt'), '');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
        if (reducedMotion === 'reduce') {
          assert.equal(await photo.evaluate(image => getComputedStyle(image).animationName), 'none');
          assert.equal(await photo.evaluate(image => getComputedStyle(image).transitionDuration), '0s');
        }
      }
      await checkPhoto('textures/earth-horizon.jpg');
      for (const asset of assets) {
        await page.locator('#next').click();
        await checkPhoto(asset.path);
        await page.waitForTimeout(800);
        await page.screenshot({ path: `output/playwright/ninth/prologue/${width}-${reducedMotion}-${asset.id}.png` });
      }
      await page.locator('#next').click();
      await checkPhoto('textures/earth-horizon.jpg');
      await page.locator('#previous').click();
      await checkPhoto(assets[7].path);
      await page.waitForTimeout(3100);
      assert.equal(await page.locator('.cinema-content h2').textContent(), 'Act of Ultimate Trust');
      assert.equal(await page.locator('.scene-count, #title-back').count(), 0);
      await page.locator('#pause-intro').click();
      await page.waitForFunction(() => document.querySelector('.cinema-content h2')?.textContent === 'Your ninth starts from space.');
      await page.locator('#pause-intro').click();
      await page.locator('#skip').click();
      assert.equal(await page.locator('.opening-earth').count(), 0);
      await page.waitForFunction(() => window.ninthScene?.getMeshByName('starship-hull')?.isEnabled() && getComputedStyle(document.querySelector('#scene')).opacity === '1');
      const arrivalCamera = await page.evaluate(() => window.ninthScene.activeCamera.position.asArray());
      await page.waitForTimeout(1100);
      const laterCamera = await page.evaluate(() => window.ninthScene.activeCamera.position.asArray());
      const movement = Math.hypot(...laterCamera.map((value, index) => value - arrivalCamera[index]));
      assert.ok(reducedMotion === 'reduce' ? movement < 0.001 : movement > 0.1);
      await page.screenshot({ path: `output/playwright/ninth/prologue/${width}-${reducedMotion}-starship-arrival.png` });
      assert.ok(await page.locator('#play').isVisible());
      assert.equal(await page.locator('.boarding h2').textContent(), 'You are now at the Starship.');
      assert.equal(await page.locator('#play').textContent(), 'Enter the airlock');
      assert.equal(await page.locator('.boarding .eyebrow, .boarding .mode-note, .boarding .scene-note').count(), 0);
      assert.equal(await page.locator('#title-back').count(), 0);
      await page.locator('#play').click();
      await page.waitForFunction(() => window.ninthTelemetry.state.stage === 'airlock');
      assert.equal(await page.locator('.starship-arrival').count(), 0);
      assert.ok(await page.locator('#jump').isVisible());
      await page.reload();
      assert.ok(await page.locator('.title-screen').isVisible());
      await page.close();
    }
  }
  const page = await browser.newPage({ reducedMotion: 'reduce' });
  await page.route('**/textures/trials/emerging-force.jpg', async route => {
    await new Promise(resolve => setTimeout(resolve, 800));
    await route.continue();
  });
  await page.route('**/textures/trials/awakening-earth.jpg', route => route.abort());
  await page.goto(url);
  await page.locator('#play').click();
  await page.locator('#next').click();
  assert.equal(await page.locator('.opening-earth').getAttribute('src'), './textures/earth-horizon.jpg');
  await page.locator('#next').click();
  await page.waitForFunction(() => document.querySelector('.opening-earth')?.getAttribute('src')?.includes('birth-of-sky'));
  await page.waitForTimeout(1000);
  assert.ok((await page.locator('.opening-earth').getAttribute('src')).includes('birth-of-sky'));
  await page.locator('#next').click();
  await page.waitForFunction(() => document.querySelector('.opening-earth')?.getAttribute('src') === './textures/earth-horizon.jpg');
  await page.close();
  assert.deepEqual(errors, []);
  console.log('Chrome prologue checks passed: eight photos, desktop/narrow, navigation, pause/play, skip, reduced motion, slow loads and failed-image fallback.');
} finally {
  await browser.close();
}
