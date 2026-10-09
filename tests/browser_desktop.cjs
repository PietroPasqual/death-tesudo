/* Verify the desktop intro against the real authenticated desktop server. */
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const { chromium } = require('playwright');

const server = spawn(process.env.PANEL_PYTHON || 'python', ['-u', '-c',
  'from desktop import DesktopServer; import sys; server=DesktopServer(demo=True); print(server.start(), flush=True); sys.stdin.read(); server.stop()'],
{ cwd: path.resolve(__dirname, '..'), stdio: ['pipe', 'pipe', 'pipe'] });
let output = '';
let errors = '';
server.stderr.on('data', data => { errors += data; });
const ready = new Promise((resolve, reject) => {
  const timeout = setTimeout(() => reject(new Error(`Desktop não iniciou. ${errors}`)), 15000);
  server.stdout.on('data', data => {
    output += data;
    const match = output.match(/http:\/\/127\.0\.0\.1:\d+\/#[^\s]+/);
    if (match) { clearTimeout(timeout); resolve(match[0]); }
  });
  server.once('error', error => { clearTimeout(timeout); reject(error); });
  server.once('exit', code => { clearTimeout(timeout); reject(new Error(`Desktop encerrou: ${code}. ${errors}`)); });
});
let browser;
(async () => {
  const url = await ready;
  browser = await chromium.launch({ headless: true, ...(process.env.PANEL_CHROMIUM ? { executablePath: process.env.PANEL_CHROMIUM } : {}), args: ['--no-sandbox'] });
  for (const mode of ['complete', 'compact', 'skip', 'escape', 'reduced-motion', 'motion-change', 'disabled', 'failed-intro', 'invalid-intro', 'slow-panel', 'skip-pending', 'early-frame']) {
    const viewport = mode === 'compact' ? { width: 624, height: 441 } : { width: 944, height: 641 };
    const context = await browser.newContext({ viewport, reducedMotion: mode === 'reduced-motion' ? 'reduce' : 'no-preference' });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const scriptErrors = [];
    page.on('pageerror', error => { scriptErrors.push(error.message); console.error(error.message); });
    if (mode === 'early-frame') await page.addInitScript(() => {
      // A frame timestamp can precede the time the fetch callback starts playback.
      const original = window.requestAnimationFrame;
      window.requestAnimationFrame = callback => original.call(window, timestamp => callback(timestamp - 100));
    });
    if (mode === 'failed-intro') await page.route('**/api/desktop-intro', route => route.fulfill({ status: 503, body: '{}' }));
    if (mode === 'invalid-intro') await page.route('**/api/desktop-intro', route => route.fulfill({ json: { frames: [], duration_ms: 0 } }));
    let release;
    if (['slow-panel', 'skip-pending'].includes(mode)) {
      const held = new Promise(resolve => { release = resolve; });
      await page.route(mode === 'slow-panel' ? '**/api/state' : '**/api/desktop-intro', async route => {
        const response = await route.fetch();
        await held;
        await route.fulfill({ response }).catch(() => {}); // Skipping aborts the pending intro request.
      });
    }
    await page.goto(mode === 'disabled' ? url.replace('intro=1', 'intro=0') : url);
    const overlay = page.locator('#desktopIntro');
    if (['complete', 'compact', 'skip', 'escape', 'motion-change', 'slow-panel', 'early-frame'].includes(mode)) {
      await overlay.waitFor({ state: 'visible' });
      assert.equal(await page.locator('#appShell').evaluate(el => el.inert), true);
      await page.waitForFunction(() => document.querySelector('#desktopIntroProgress').value > 0);
      const skipBounds = await page.locator('#desktopIntroSkip').boundingBox();
      assert.ok(skipBounds.y >= 0 && skipBounds.y + skipBounds.height <= viewport.height, 'Pular deve caber na janela');
      await page.keyboard.press('Tab');
      assert.equal(await page.evaluate(() => document.activeElement.id), 'desktopIntroSkip');
      if (mode === 'skip') await page.locator('#desktopIntroSkip').click();
      if (mode === 'escape') await page.keyboard.press('Escape');
      if (mode === 'motion-change') await page.emulateMedia({ reducedMotion: 'reduce' });
      if (mode === 'slow-panel') {
        await page.waitForFunction(() => document.querySelector('#desktopIntroStatus').textContent === 'Carregando o painel…');
        assert.equal(await overlay.isVisible(), true, 'A transição deve aguardar os dados do painel');
        assert.ok(await page.locator('#desktopIntroProgress').evaluate(el => el.value < 100));
        release();
      }
    }
    if (mode === 'skip-pending') { await page.locator('#desktopIntroSkip').click(); release(); }
    await overlay.waitFor({ state: 'hidden' });
    await page.locator('.message-row').first().waitFor();
    assert.equal(await page.locator('#appShell').evaluate(el => el.inert), false);
    assert.equal(await page.locator('#appShell').evaluate(el => getComputedStyle(el).opacity), '1');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    assert.equal(new URL(page.url()).hash, '');
    if (['complete', 'compact', 'early-frame', 'slow-panel'].includes(mode)) {
      assert.equal(await page.locator('#desktopIntroProgress').evaluate(el => el.value), 100);
      assert.equal(await page.evaluate(() => document.activeElement.id), 'mainContent');
    }
    if (mode === 'complete') {
      const frames = await (await context.request.get(new URL('/api/desktop-intro', url).href)).json();
      const last = frames.frames[frames.frames.length - 1];
      assert.equal(await page.locator('#desktopIntroEye').textContent(), last.eye, 'As cores devem preservar cada caractere do olho original');
      assert.equal(await page.locator('#desktopIntroTitle').textContent(), last.title, 'As cores devem preservar cada caractere do letreiro original');
      await page.reload();
      await page.locator('.message-row').first().waitFor();
      assert.equal(await overlay.isHidden(), true, 'Recarregar não deve repetir a abertura');
    }
    assert.deepEqual(scriptErrors, []);
    await context.close();
    console.log(`OK desktop: ${mode}`);
  }
})().catch(error => { console.error(error); process.exitCode = 1; }).finally(async () => {
  if (browser) await browser.close();
  server.stdin.end();
  await new Promise(resolve => {
    if (server.exitCode !== null) return resolve();
    const timeout = setTimeout(() => { server.kill('SIGKILL'); resolve(); }, 10000);
    server.once('exit', () => { clearTimeout(timeout); resolve(); });
  });
});
