import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const ops = {
  'só OPFS': `await (await navigator.storage.getDirectory()).getFileHandle('v', { create: true }); return 'ok';`,
  queryPermission: `const h = await (await navigator.storage.getDirectory()).getFileHandle('v', { create: true }); return h.queryPermission({ mode: 'readwrite' });`,
  createWritable: `const h = await (await navigator.storage.getDirectory()).getFileHandle('v', { create: true }); const w = await h.createWritable(); await w.write('x'); await w.close(); return 'ok';`,
  'handle no IndexedDB (gravar)': `const h = await (await navigator.storage.getDirectory()).getFileHandle('v', { create: true }); const db = await open(); await done(db.transaction('s', 'readwrite').objectStore('s').put(h, 'k')); return 'ok';`,
  'handle no IndexedDB (gravar e ler)': `const h = await (await navigator.storage.getDirectory()).getFileHandle('v', { create: true }); const db = await open(); await done(db.transaction('s', 'readwrite').objectStore('s').put(h, 'k')); const back = await done(db.transaction('s').objectStore('s').get('k')); return back.name;`,
};
const helpers = `const done = (r) => new Promise((ok, no) => { r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const open = () => { const r = indexedDB.open('d'); r.onupgradeneeded = () => r.result.createObjectStore('s'); return done(r); };`;

for (const channel of [undefined, 'chromium']) {
  for (const [name, body] of Object.entries(ops)) {
    const browser = await chromium.launch({ channel });
    const page = await browser.newPage();
    await page.route('http://localhost:4999/', (r) => r.fulfill({ contentType: 'text/html', body: '<p>x</p>' }));
    await page.goto('http://localhost:4999/');
    const result = await page.evaluate(`(async () => { ${helpers} ${body} })()`).catch((e) => `FALHOU: ${e.message.split('\n')[0]}`);
    await new Promise((r) => setTimeout(r, 1500));
    console.log(`DIAG ${channel ?? 'headless-shell'} | ${name} | ${result} | navegador ${browser.isConnected() ? 'vivo' : 'CAIU'}`);
    await browser.close().catch(() => {});
  }
}

for (const channel of [undefined, 'chromium']) {
  const context = await chromium.launchPersistentContext(mkdtempSync(join(tmpdir(), 'perfil-')), { channel });
  const page = await context.newPage();
  await page.route('http://localhost:4999/', (r) => r.fulfill({ contentType: 'text/html', body: '<p>x</p>' }));
  await page.goto('http://localhost:4999/');
  const body = ops['handle no IndexedDB (gravar e ler)'];
  const first = await page.evaluate(`(async () => { ${helpers} ${body} })()`).catch((e) => `FALHOU: ${e.message.split('\n')[0]}`);
  console.log(`DIAG perfil normal ${channel ?? 'headless-shell'} | gravar e ler | ${first}`);
  await context.close().catch(() => {});
}
