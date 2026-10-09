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
  for (const mode of ['complete', 'skip', 'escape', 'reduced-motion', 'disabled', 'failed-intro']) {
    const context = await browser.newContext({ viewport: { width: 1440, height: 920 }, reducedMotion: mode === 'reduced-motion' ? 'reduce' : 'no-preference' });
    const page = await context.newPage();
    page.setDefaultTimeout(10000);
    const scriptErrors = [];
    page.on('pageerror', error => scriptErrors.push(error.message));
    if (mode === 'failed-intro') await page.route('**/api/desktop-intro', route => route.fulfill({ status: 503, body: '{}' }));
    await page.goto(mode === 'disabled' ? url.replace('intro=1', 'intro=0') : url);
    const overlay = page.locator('#desktopIntro');
    if (['complete', 'skip', 'escape'].includes(mode)) {
      await overlay.waitFor({ state: 'visible' });
      assert.equal(await page.locator('#appShell').evaluate(el => el.inert), true);
      await page.waitForFunction(() => document.querySelector('#desktopIntroProgress').value > 0);
      if (mode === 'skip') await page.locator('#desktopIntroSkip').click();
      if (mode === 'escape') await page.keyboard.press('Escape');
    }
    await overlay.waitFor({ state: 'hidden' });
    await page.locator('.message-row').first().waitFor();
    assert.equal(await page.locator('#appShell').evaluate(el => el.inert), false);
    assert.equal(new URL(page.url()).hash, '');
    if (mode === 'complete') {
      assert.equal(await page.locator('#desktopIntroProgress').evaluate(el => el.value), 100);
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
