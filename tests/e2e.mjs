// Fluxos principais no Chromium, sobre o build de produção. Uso: npm run build && npm run test:e2e
import assert from 'node:assert/strict';
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { preview } from 'vite';

const server = await preview({ preview: { port: 4317, strictPort: true }, logLevel: 'error' });
const base = 'http://localhost:4317/';
const shots = process.env.HUB_SCREENSHOTS;
if (shots) mkdirSync(shots, { recursive: true });
const tmp = join(tmpdir(), `hub-e2e-${process.pid}`);
mkdirSync(tmp, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ acceptDownloads: true, viewport: { width: 1280, height: 820 }, deviceScaleFactor: shots ? 2 : 1 });
const problems = [];
const external = [];
// Abrir um link é uma navegação pedida pelo usuário; qualquer outra requisição externa é vazamento.
const monitor = (target) => {
  target.on('request', (r) => { if (!r.isNavigationRequest() && !/^(http:\/\/localhost:4317|blob:|data:)/.test(r.url())) external.push(r.url()); });
  target.on('page', (p) => {
    p.on('pageerror', (e) => problems.push(e.message));
    p.on('console', (m) => m.type() === 'error' && problems.push(m.text()));
  });
};
monitor(context);

const step = async (name, fn) => { try { await fn(); console.log(`ok  ${name}`); } catch (e) { console.log(`FALHOU  ${name}`); throw e; } };
const shot = async (page, name) => shots && page.screenshot({ path: join(shots, `${name}.png`) });
const openSettings = async (page, tab) => {
  await page.getByRole('button', { name: 'Configurações' }).click();
  await page.getByRole('tab', { name: tab }).click();
};
const close = (page) => page.getByRole('button', { name: 'Fechar' }).click();
const must = (ok, message) => { if (!ok) throw new Error(message); };
/** Espera a animação de troca de tela terminar, como faria quem usa. */
const settled = (page) => page.waitForFunction(() => !document.documentElement.dataset.move && !document.querySelector('dialog[open]'));
const tile = (page, name) => page.locator('.tile-main', { hasText: name }).first();

try {
  const page = await context.newPage();
  await page.goto(base);

  await step('onboarding cria o hub', async () => {
    const rooms = page.locator('.l-janela[data-on="true"]');
    await rooms.first().waitFor();
    must((await rooms.count()) === 1, 'só a primeira gaveta começa acesa');
    await page.getByLabel('Estudo').check();
    must((await rooms.count()) === 2, 'a gaveta marcada não acendeu a janela');
    await page.locator('.l-janela[data-on="true"]').first().click();
    must(!(await page.getByLabel('Estudo').isChecked()), 'tocar na janela não desmarcou a gaveta');
    await page.getByRole('heading', { name: 'Regras da casa' }).waitFor();
    // Em qualquer largura o convite fica por cima do céu.
    for (const width of [360, 820, 1280]) {
      await page.setViewportSize({ width, height: 800 });
      const covered = await page.locator('.mudanca > h1, .mudanca > p').evaluateAll((all) => all.filter((el) => { const r = el.getBoundingClientRect(); return document.elementFromPoint(r.x + 20, r.y + r.height / 2) !== el; }).length);
      must(covered === 0, `texto da entrada coberto em ${width}px`);
      if (width === 360) {
        const enter = await page.getByRole('button', { name: 'Entrar na Kabin' }).boundingBox();
        must(enter.y + enter.height <= 740, 'o botão de entrar ficou fora da primeira tela do celular');
      }
    }
    await shot(page, '00-entrada');
    await page.getByRole('button', { name: 'Entrar na Kabin' }).click();
    await tile(page, 'GitHub').waitFor();
    await shot(page, '01-bento');
  });

  const other = await context.newPage();
  await other.goto(base);
  await tile(other, 'GitHub').waitFor();

  await step('criar tile aparece na outra aba sem recarregar', async () => {
    await page.bringToFront();
    await page.keyboard.press('e');
    await page.getByRole('button', { name: 'App', exact: true }).first().click();
    await page.getByLabel('Endereço').fill('javascript:alert(1)');
    await page.getByRole('dialog').getByRole('button', { name: 'Adicionar' }).click();
    await page.getByRole('alert').waitFor();
    await page.getByLabel('Endereço').fill('figma.com');
    await page.getByLabel('Nome', { exact: true }).fill('Figma');
    await page.getByRole('dialog').getByRole('button', { name: 'Adicionar' }).click();
    await tile(page, 'Figma').waitFor();
    await tile(other, 'Figma').waitFor({ timeout: 2000 });
    await settled(page);
  });

  await step('arrastar reordena só no modo edição e persiste', async () => {
    const titles = () => page.locator('section').first().locator('.tile-title').allTextContents();
    const drag = async (from, to) => {
      const a = await tile(page, from).boundingBox();
      const b = await tile(page, to).boundingBox();
      await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
      await page.mouse.down();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2, { steps: 12 });
      await page.mouse.up();
    };
    await drag('npm', 'MDN');
    assert.deepEqual((await titles()).map((t) => t.trim()).slice(0, 4), ['GitHub', 'npm', 'MDN', 'Stack Overflow']);
    await page.keyboard.press('e');
    await settled(page);
    const before = await titles();
    await drag('npm', 'MDN');
    await page.waitForTimeout(300);
    // fora do modo edição o gesto não reordena (o clique pode abrir o link)
    assert.deepEqual(await titles(), before);
    for (const p of context.pages()) if (p !== page && p !== other) await p.close();
    await page.reload();
    await tile(page, 'npm').waitFor();
    assert.deepEqual(await titles(), before);
  });

  await step('abrir tile, ambiente e rotina em novas abas', async () => {
    await context.route(/^(?!http:\/\/localhost:4317)https?:/, (r) => r.fulfill({ body: 'ok', contentType: 'text/html' }));
    const opened = async (act) => {
      const [popup] = await Promise.all([context.waitForEvent('page'), act()]);
      await popup.waitForURL((u) => u.href !== 'about:blank');
      const url = popup.url();
      assert.equal(await popup.evaluate(() => window.opener), null);
      await popup.close();
      return url;
    };
    assert.equal(await opened(() => tile(page, 'GitHub').click()), 'https://github.com/');
    assert.equal(await opened(() => page.getByRole('button', { name: 'PRs' }).click()), 'https://github.com/pulls');
    await page.getByRole('button', { name: 'Staging' }).click();
    await page.keyboard.press('Control+k');
    await page.locator('[cmdk-input]').fill('app local');
    assert.equal(await opened(() => page.keyboard.press('Enter')), 'https://staging.example.com/');
    await page.keyboard.press('e');
    await page.getByRole('button', { name: 'Mais opções do grupo Deploy' }).click();
    await page.getByRole('menuitem', { name: 'Marcar como rotina' }).click();
    await page.keyboard.press('e');
    const before = context.pages().length;
    await page.getByRole('button', { name: 'Abrir rotina' }).click();
    await page.waitForTimeout(800);
    assert.equal(context.pages().length - before, 3);
    for (const p of context.pages()) if (p !== page && p !== other) await p.close();
  });

  await step('remover e desfazer', async () => {
    await page.getByRole('button', { name: 'Menu de Figma' }).click();
    await page.getByRole('menuitem', { name: 'Remover' }).click();
    await tile(page, 'Figma').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: 'Desfazer' }).click();
    await tile(page, 'Figma').waitFor();
  });

  await step('palette: atalho, conta, bang', async () => {
    await page.keyboard.press('Control+k');
    const input = page.locator('[cmdk-input]');
    await input.fill('gh pr');
    assert.match(await page.locator('[cmdk-item]').first().innerText(), /GitHub › PRs[\s\S]*atalho/);
    await input.fill('= 100 * 1.15');
    assert.match(await page.locator('[cmdk-item]').first().innerText(), /^›?\s*115/);
    await input.fill('!gh hub local');
    assert.match(await page.locator('[cmdk-item]').first().innerText(), /GitHub: hub local/);
    await shot(page, '02-palette');
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({ state: 'detached' });
  });

  await step('tema persiste e é aplicado antes do app (sem FOUC)', async () => {
    await page.getByRole('button', { name: 'Personalizar' }).click();
    await page.getByRole('button', { name: 'Paper Light' }).click();
    await page.getByRole('tab', { name: 'Peças' }).click();
    await page.getByLabel('Cor dos ícones').selectOption('monogram');
    await close(page);
    await shot(page, '03-paper-monograma');
    const probe = await context.newPage();
    await probe.route('**/assets/*.js', (r) => r.abort());
    await probe.goto(base);
    assert.equal(await probe.evaluate(() => document.documentElement.dataset.preset), 'paper');
    await probe.close();
    problems.length = 0; // o abort acima gera erros esperados
  });

  await step('widgets: inbox vira tile, nota aparece na busca', async () => {
    await page.getByRole('button', { name: 'Widgets' }).click();
    await page.getByLabel('URL para a Inbox').fill('linear.app');
    await page.getByRole('button', { name: 'Guardar' }).click();
    await page.getByRole('button', { name: 'Adicionar ao grupo' }).click();
    await page.getByRole('dialog').getByLabel('Bloco de notas').fill('# Ideia abacaxi');
    await page.getByRole('button', { name: 'Iniciar' }).click();
    await page.waitForFunction(() => /Foco — Kabin/.test(document.title));
    await page.getByRole('button', { name: 'Pausar' }).click();
    assert.equal(await page.title(), 'Kabin');
    await shot(page, '04-widgets');
    await close(page);
    await tile(page, 'linear.app').waitFor();
    await page.keyboard.press('/');
    await page.locator('[cmdk-input]').fill('abacaxi');
    assert.match(await page.locator('[cmdk-item]').first().innerText(), /Ideia abacaxi/);
    await page.keyboard.press('Escape');
  });

  let backup;
  await step('exportar criptografado, apagar e restaurar', async () => {
    await openSettings(page, 'Portabilidade & Vault');
    await page.getByLabel('Senha (opcional, gera .hub.enc)').fill('s3nha-forte');
    await page.getByLabel('Repita a senha').fill('s3nha-forte');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Baixar backup' }).click()]);
    backup = join(tmp, download.suggestedFilename());
    await download.saveAs(backup);
    assert.match(backup, /\.hub\.enc$/);
    assert.doesNotMatch(readFileSync(backup, 'utf8'), /github|Figma/i);
    await page.getByRole('button', { name: 'Apagar todos os dados locais' }).click();
    await page.getByRole('button', { name: 'Clique de novo para apagar tudo' }).click();
    await page.getByRole('button', { name: 'Começar do zero' }).click();
    await openSettings(page, 'Portabilidade & Vault');
    await page.getByLabel('Backup (.json, .hub.enc) ou favoritos (.html)').setInputFiles(backup);
    await page.getByLabel('Senha (se criptografado)').fill('errada');
    await page.getByRole('button', { name: 'Mesclar', exact: true }).click();
    await page.getByText('Senha incorreta').waitFor();
    await page.getByLabel('Senha (se criptografado)').fill('s3nha-forte');
    await page.getByRole('button', { name: 'Substituir tudo' }).click();
    await page.getByRole('button', { name: 'Clique de novo para apagar e substituir' }).click();
    await page.getByText(/Importados \d+ workspaces/).waitFor();
    await close(page);
    await tile(page, 'Figma').waitFor();
    problems.length = 0;
  });

  await step('importar favoritos HTML vira grupo', async () => {
    const file = join(tmp, 'bookmarks.html');
    writeFileSync(file, '<DL><p><DT><H3>Leituras</H3><DL><p><DT><A HREF="https://example.org/a">Artigo</A><DT><A HREF="data:text/html,x">ruim</A></DL><p></DL>');
    await openSettings(page, 'Portabilidade & Vault');
    await page.getByLabel('Backup (.json, .hub.enc) ou favoritos (.html)').setInputFiles(file);
    await page.getByRole('button', { name: 'Importar favoritos' }).click();
    await page.getByText(/1 favoritos importados/).waitFor();
    await close(page);
    await page.getByRole('heading', { name: /Leituras/ }).waitFor();
  });

  await step('vault grava no arquivo e detecta alteração externa', async () => {
    // Perfil normal: no perfil temporário o Chromium oficial cai ao reler do IndexedDB um arquivo do OPFS.
    const profile = await chromium.launchPersistentContext(join(tmp, 'vault-profile'), { viewport: { width: 1280, height: 820 }, serviceWorkers: 'block' });
    monitor(profile);
    const page = await profile.newPage();
    await page.goto(base);
    await page.getByRole('button', { name: 'Entrar na Kabin' }).click();
    await tile(page, 'GitHub').waitFor();
    // O seletor nativo não é automatizável: usa um arquivo real do OPFS.
    await page.evaluate(() => {
      window.showSaveFilePicker = async () => {
        const handle = await (await navigator.storage.getDirectory()).getFileHandle('vault.json', { create: true });
        return handle;
      };
    });
    const read = () => page.evaluate(async () => (await (await (await navigator.storage.getDirectory()).getFileHandle('vault.json')).getFile()).text());
    await openSettings(page, 'Portabilidade & Vault');
    await page.getByRole('button', { name: 'Criar arquivo' }).click();
    await page.getByText('Salvando em vault.json.').waitFor();
    assert.match(await read(), /"app": "hub"/);
    await close(page);
    await page.getByRole('button', { name: 'Menu de MDN' }).click();
    await page.getByRole('menuitem', { name: 'Duplicar' }).click();
    await page.waitForTimeout(1800);
    assert.match(await read(), /MDN \(cópia\)/);
    await page.waitForTimeout(50);
    await page.evaluate(async () => {
      const h = await (await navigator.storage.getDirectory()).getFileHandle('vault.json');
      const w = await h.createWritable();
      await w.write('alterado por fora');
      await w.close();
    });
    await page.getByRole('button', { name: 'Menu de MDN', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Duplicar' }).click();
    await page.waitForTimeout(1800);
    assert.equal(await read(), 'alterado por fora');
    await openSettings(page, 'Portabilidade & Vault');
    await page.getByText('foi alterado fora da Kabin').waitFor();
    await page.getByRole('button', { name: 'Desvincular' }).click();
    await profile.close();
  });

  await step('plaqueta mostra o estado e abre os dados', async () => {
    await page.getByRole('button', { name: /Salvo neste dispositivo.*backup hoje/ }).click();
    await page.getByRole('heading', { name: 'Armazenamento local' }).waitFor();
    await close(page);
  });

  const second = async (opts) => {
    const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 }, ...opts });
    const p = await c.newPage();
    await p.goto(base);
    await p.getByRole('button', { name: 'Entrar na Kabin' }).click();
    await p.locator('.tile-main').first().waitFor();
    return [c, p];
  };
  const openEditor = async (p) => {
    await p.getByRole('button', { name: 'Menu de MDN' }).click();
    await p.getByRole('menuitem', { name: 'Editar' }).click();
    await p.getByLabel('Nota curta').waitFor();
  };

  await step('digitar numa aba não apaga o que a outra salvou', async () => {
    const [c, a] = await second();
    const b = await c.newPage();
    await b.goto(base);
    await b.getByRole('button', { name: 'Widgets' }).click();
    await a.getByRole('button', { name: 'Widgets' }).click();
    const links = (async () => {
      for (let i = 0; i < 25; i++) {
        await b.getByLabel('URL para a Inbox').fill(`a${i}.com`);
        await b.getByLabel('URL para a Inbox').press('Enter');
        await b.waitForTimeout(15);
      }
    })();
    await a.getByRole('dialog').getByLabel('Bloco de notas').pressSequentially('x'.repeat(120), { delay: 8 });
    await links;
    await a.waitForTimeout(800);
    await a.reload();
    await a.getByRole('button', { name: 'Widgets' }).click();
    await a.getByRole('button', { name: 'Descartar', exact: true }).first().waitFor();
    const saved = await a.getByRole('button', { name: 'Descartar', exact: true }).count();
    must(saved === 25, `restaram ${saved} de 25 links`);
    await c.close();
  });

  await step('apagar tudo atualiza as outras abas', async () => {
    const [c, a] = await second();
    const b = await c.newPage();
    await b.goto(base);
    await b.locator('.tile-main').first().waitFor();
    await a.getByRole('button', { name: 'Configurações' }).click();
    await a.getByRole('tab', { name: 'Portabilidade & Vault' }).click();
    await a.getByRole('button', { name: 'Apagar todos os dados locais' }).click();
    await a.getByRole('button', { name: 'Clique de novo para apagar tudo' }).click();
    await b.getByRole('button', { name: 'Começar do zero' }).waitFor({ timeout: 5000 });
    await c.close();
  });

  await step('diálogo não perde o que foi digitado; aviso aparece; foco volta', async () => {
    const [c, p] = await second();
    await openEditor(p);
    await p.getByLabel('Nota curta').fill('importante');
    const box = await p.getByLabel('Nome', { exact: true }).boundingBox();
    await p.mouse.move(box.x + 100, box.y + 18);
    await p.mouse.down();
    await p.mouse.move(20, 400, { steps: 8 });
    await p.mouse.up();
    await p.keyboard.press('Control+k');
    await p.waitForTimeout(300);
    must((await p.getByLabel('Nota curta').inputValue().catch(() => '')) === 'importante', 'o editor foi fechado');
    await p.getByRole('button', { name: 'Cancelar' }).click();
    await p.getByRole('button', { name: 'Widgets' }).click();
    await p.getByLabel('URL para a Inbox').fill('javascript:x');
    await p.getByRole('button', { name: 'Guardar' }).click();
    const notice = p.getByText('URL inválida.');
    await notice.waitFor();
    const at = await notice.boundingBox();
    must(await p.evaluate(([x, y]) => !!document.elementFromPoint(x, y)?.closest('.toasts'), [at.x + 3, at.y + 3]), 'aviso escondido');
    await p.keyboard.press('Escape');
    await settled(p);
    await p.getByRole('button', { name: 'Menu de MDN' }).focus();
    await p.keyboard.press('Enter');
    await p.keyboard.press('Escape');
    must((await p.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Menu de MDN', 'foco perdido');
    await c.close();
  });

  await step('falha ao carregar uma tela não derruba o app', async () => {
    const [c, p] = await second();
    await p.route('**/assets/Palette-*.js', (r) => r.abort());
    await p.reload(); // com o bloqueio já ativo desde o começo da página
    await p.locator('.tile-main').first().waitFor();
    await p.keyboard.press('Control+k');
    await p.getByText('Não foi possível carregar esta tela.').waitFor({ timeout: 5000 });
    must((await p.locator('.tile-main').count()) > 0, 'tela em branco');
    await c.close();
  });

  await step('muitos workspaces não criam rolagem lateral', async () => {
    const [c, p] = await second({ viewport: { width: 360, height: 700 } });
    for (let i = 0; i < 6; i++) {
      await p.getByRole('button', { name: 'Novo workspace' }).click();
      await p.getByLabel('Nome do workspace').fill(`Um workspace comprido ${i}`);
      await p.getByLabel('Nome do workspace').press('Enter');
    }
    const extra = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    must(extra <= 0, `sobram ${extra}px`);
    await c.close();
  });

  await step('gaveta fecha, guarda o estado e tira os apps do teclado', async () => {
    const [c, p] = await second();
    const pull = p.getByRole('button', { name: /Código/, expanded: true });
    await pull.click();
    await p.getByRole('button', { name: /Código/, expanded: false }).waitFor();
    await p.waitForTimeout(400);
    const front = await p.locator('.gaveta').first().boundingBox();
    must(front.height < 80, `gaveta fechada com ${front.height}px`);
    must((await p.getByRole('button', { name: 'Menu de MDN' }).count()) === 0, 'app acessível com a gaveta fechada');
    await p.reload();
    await p.getByRole('button', { name: /Código/, expanded: false }).press('Enter');
    await p.locator('.tile-main', { hasText: 'MDN' }).click({ trial: true });
    await c.close();
  });

  await step('dock segue a ordem do hub; excluir workspace pede confirmação', async () => {
    const c = await browser.newContext({ serviceWorkers: 'block', viewport: { width: 1280, height: 800 } });
    const p = await c.newPage();
    await p.goto(base);
    for (const name of ['Estudo', 'Pessoal']) await p.getByRole('checkbox', { name }).check();
    await p.getByRole('button', { name: 'Entrar na Kabin' }).click();
    await p.locator('.dock-item').first().waitFor();
    const dock = () => p.locator('.dock-item').evaluateAll((all) => all.map((e) => e.title).join());
    must((await dock()) === 'GitHub,YouTube,Gmail', `dock: ${await dock()}`);
    await p.keyboard.press('3');
    await p.keyboard.press('e');
    await p.getByRole('button', { name: 'Mais opções do workspace Pessoal' }).press('Enter');
    const menu = await p.locator('.menu').boundingBox();
    must(menu.x > 200, 'menu aberto pelo teclado foi para o canto');
    await p.getByRole('menuitem', { name: 'Excluir workspace' }).press('Enter');
    must((await p.getByRole('tab').count()) === 3, 'excluiu sem confirmar');
    await p.getByRole('button', { name: 'Excluir workspace' }).click();
    await settled(p);
    must((await p.getByRole('tab').count()) === 2, 'não excluiu');
    await c.close();
  });

  await step('só teclado: buscar, trocar de guia, editar e sair', async () => {
    const [c, p] = await second();
    const guide = (name) => p.getByRole('tab', { name, selected: true }).waitFor({ timeout: 2000 });
    await p.getByRole('button', { name: 'Novo workspace' }).click();
    await p.getByLabel('Nome do workspace').fill('Casa');
    await p.keyboard.press('Enter');
    await guide('Casa');
    await p.waitForFunction(() => document.activeElement.textContent === 'Casa', null, { timeout: 2000 });
    await p.keyboard.press('Home');
    await settled(p);
    must(!(await p.getByRole('tab', { name: 'Casa' }).getAttribute('aria-selected')).includes('true'), 'Home não trocou a guia');
    await p.keyboard.press('Control+k');
    await p.locator('dialog[open]').waitFor();
    await p.keyboard.type('casa');
    await p.locator('[cmdk-item][data-selected="true"]', { hasText: 'Casa' }).waitFor({ timeout: 2000 });
    await p.keyboard.press('Enter');
    await guide('Casa');
    await settled(p);
    for (let i = 0; i < 3; i++) {
      await p.keyboard.press('e');
      await p.locator('[data-editing="true"]').waitFor();
      must((await p.locator('.workspace-tools').count()) === 1, 'barra de edição duplicada');
      await p.keyboard.press('Escape');
      await p.locator('[data-editing="false"]').waitFor();
    }
    await p.getByRole('button', { name: /Adicionar app/ }).click();
    await p.locator('dialog[open]').waitFor();
    await p.keyboard.type('figma.com');
    await p.keyboard.press('Enter');
    await tile(p, 'figma.com').waitFor({ timeout: 2000 });
    await settled(p);
    await c.close();
  });

  await step('clique no meio da troca de tela não se perde; movimento reduzido troca na hora', async () => {
    const [c, p] = await second();
    // Uma ida e volta garante que o módulo de arraste já carregou.
    await p.keyboard.press('e');
    await p.locator('.tile[aria-roledescription]').first().waitFor();
    await p.keyboard.press('Escape');
    await p.locator('[data-editing="false"]').waitFor();
    await settled(p);
    const box = await p.getByRole('button', { name: 'Widgets' }).boundingBox();
    // Animação esticada, para o clique cair no meio dela em qualquer máquina.
    await p.addStyleTag({ content: '::view-transition-group(*), ::view-transition-old(*), ::view-transition-new(*) { animation-duration: 3s !important; }' });
    await p.keyboard.press('e');
    await p.locator('[data-editing="true"]').waitFor();
    must(await p.evaluate(() => !!document.documentElement.dataset.move), 'a troca de tela não animou');
    await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await p.locator('dialog[open]').waitFor({ timeout: 2000 });
    await c.close();
    const [c2, q] = await second({ reducedMotion: 'reduce' });
    const moved = await q.evaluate(() => {
      dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
      return document.documentElement.dataset.move ?? null;
    }).catch((e) => e.message);
    must(moved === null, `animou com movimento reduzido: ${moved}`);
    await q.locator('[data-editing="true"]').waitFor({ timeout: 2000 });
    await c2.close();
  });

  const settingsTab = async (p, name) => {
    await p.getByRole('button', { name: 'Configurações' }).click();
    await p.getByRole('tab', { name }).click();
  };

  await step('editor avisa antes de descartar alterações', async () => {
    const [c, p] = await second();
    await openEditor(p);
    await p.getByLabel('Nota curta').fill('rascunho');
    await p.keyboard.press('Escape');
    await p.keyboard.press('Escape');
    await p.getByRole('button', { name: 'Continuar editando' }).click();
    must((await p.getByLabel('Nota curta').inputValue()) === 'rascunho', 'perdeu o texto');
    await p.getByRole('button', { name: 'Fechar' }).click();
    await p.getByRole('button', { name: 'Descartar' }).click();
    await settled(p);
    await openEditor(p);
    await p.keyboard.press('Escape');
    await settled(p);
    await c.close();
  });

  await step('ajustes: prazo editável, senha confirmada, erro visível', async () => {
    const [c, p] = await second({ viewport: { width: 360, height: 640 } });
    await settingsTab(p, 'Geral');
    const days = p.getByLabel(/Lembrar de fazer backup/);
    await days.fill('');
    await days.pressSequentially('30');
    must((await days.inputValue()) === '30', `prazo virou ${await days.inputValue()}`);
    await p.getByRole('tab', { name: 'Portabilidade & Vault' }).click();
    await p.getByLabel('Senha (opcional, gera .hub.enc)').fill('abc12345');
    must(await p.getByRole('button', { name: 'Baixar backup' }).isDisabled(), 'exporta sem confirmar a senha');
    await p.getByLabel(/Backup \(\.json/).setInputFiles({ name: 'ruim.json', mimeType: 'application/json', buffer: Buffer.from('{oi') });
    await p.getByRole('button', { name: 'Mesclar', exact: true }).click();
    const message = p.getByText('não é um backup da Kabin');
    await message.waitFor();
    const box = await message.boundingBox();
    must(box.y >= 0 && box.y + box.height <= 640, 'erro fora da tela');
    await c.close();
  });

  await step('card mostra o ambiente, busca vai à web, exclusões têm desfazer', async () => {
    const [c, p] = await second();
    const tile = p.locator('.tile', { hasText: 'App local' });
    await tile.getByRole('button', { name: 'Prod' }).click();
    await tile.locator('.tile-host', { hasText: 'example.com' }).waitFor();
    await p.keyboard.press('Control+k');
    await p.locator('[cmdk-input]').fill('receita de bolo');
    await p.locator('[cmdk-item]', { hasText: 'Buscar “receita de bolo”' }).waitFor();
    await p.keyboard.press('Escape');
    await p.getByRole('button', { name: 'Widgets' }).click();
    await p.getByLabel('URL para a Inbox').fill('x.com');
    await p.getByRole('button', { name: 'Guardar' }).click();
    await p.getByRole('button', { name: 'Descartar', exact: true }).click();
    await p.getByRole('button', { name: 'Desfazer' }).click();
    await p.getByRole('button', { name: 'Descartar', exact: true }).waitFor();
    await c.close();
  });

  await step('pomodoro avisa quando termina', async () => {
    const [c, p] = await second();
    await p.clock.install();
    await p.reload();
    await p.getByRole('button', { name: 'Widgets' }).click();
    await p.getByRole('button', { name: 'Iniciar' }).click();
    await p.getByRole('button', { name: 'Fechar' }).click();
    await p.clock.runFor(25 * 60_000 + 5_000);
    await p.getByText('Foco concluído.').waitFor();
    await c.close();
  });

  await step('no toque, deslizar rola e segurar arrasta', async () => {
    const [c, p] = await second({ viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true });
    await p.getByRole('button', { name: 'Modo de edição' }).click();
    await p.locator('.tile-edit').first().waitFor();
    const cdp = await c.newCDPSession(p);
    // O conteúdo, e não o texto pintado: fora da tela o navegador ainda não pintou os nomes.
    const order = async () => (await p.locator('.tile-title').allTextContents()).join();
    const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const gesture = async (from, to, hold) => {
      await touch('touchStart', from.x, from.y);
      if (hold) await p.waitForTimeout(400);
      for (let i = 1; i <= 12; i++) {
        await touch('touchMove', from.x + ((to.x - from.x) * i) / 12, from.y + ((to.y - from.y) * i) / 12);
        await p.waitForTimeout(16);
      }
      await touch('touchEnd', to.x, to.y);
      await p.waitForTimeout(600);
    };
    const center = async (n) => {
      const b = await p.locator('.tile').nth(n).boundingBox();
      return { x: b.x + 80, y: b.y + 25 };
    };
    const before = await order();
    const start = await center(1);
    await gesture(start, { x: start.x, y: start.y - 240 }, false);
    must((await p.evaluate(() => scrollY)) > 0, 'não rolou');
    must((await order()) === before, 'rolar reordenou');
    await gesture(await center(1), await center(2), true);
    must((await order()) !== before, 'segurar e arrastar não reordenou');
    await c.close();
  });

  await step('guias: presas ao rolar, cor escolhida persiste, busca cabe no celular', async () => {
    const [c, p] = await second({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true });
    await p.getByRole('button', { name: 'Novo workspace' }).click();
    await p.getByLabel('Nome do workspace').fill('Casa');
    await p.keyboard.press('Enter');
    await p.getByRole('tab', { name: 'Casa', selected: true }).waitFor();
    await settled(p);
    await p.getByRole('tab').first().click();
    await settled(p);
    must(await p.locator('.search-hint:visible').evaluate((e) => e.scrollWidth <= e.clientWidth), 'texto da busca cortado');
    await p.evaluate(() => scrollTo(0, 9999));
    const top = await p.locator('.guides').evaluate((e) => e.getBoundingClientRect().top);
    must((await p.evaluate(() => scrollY)) > 60 && top === 0, `guias não ficaram presas: ${top}`);
    await p.getByRole('tab').last().click();
    await settled(p);
    must((await p.getByRole('tab').last().getAttribute('aria-selected')) === 'true', 'guia presa não trocou');
    await p.getByRole('button', { name: 'Modo de edição' }).click();
    await p.getByRole('button', { name: /^Mais opções do workspace/ }).click();
    await p.getByRole('menuitem', { name: 'Mudar cor da guia' }).click();
    await p.getByRole('button', { name: 'Rosa' }).click();
    must((await p.locator('.arquivo').getAttribute('data-tab')) === 'rosa', 'cor não aplicada');
    await p.getByRole('button', { name: 'Pronto' }).click();
    await p.waitForTimeout(500);
    await p.reload();
    await p.locator('.guide[data-tab="rosa"]').waitFor();
    await c.close();
  });

  await step('celular: adicionar app sem entrar na edição', async () => {
    const [c, p] = await second({ viewport: { width: 360, height: 640 }, isMobile: true, hasTouch: true, permissions: ['clipboard-read', 'clipboard-write'] });
    const add = p.getByRole('button', { name: 'Novo app' });
    const box = await add.boundingBox();
    must(box.width >= 44 && box.height >= 44 && box.y + box.height <= 640, 'botão pequeno ou fora da tela');
    await p.locator('.pull').first().tap();
    await add.tap();
    await p.getByLabel('Endereço').fill('spot');
    await p.getByRole('group', { name: 'Apps conhecidos' }).getByRole('button', { name: 'Spotify' }).tap();
    await p.getByRole('dialog').getByRole('button', { name: 'Adicionar' }).tap();
    await p.locator('.gaveta[data-open="true"] .tile-title', { hasText: /^Spotify$/ }).waitFor();
    await settled(p);
    await add.tap();
    await p.evaluate(() => navigator.clipboard.writeText('sem link aqui'));
    await p.getByRole('button', { name: 'Colar' }).tap();
    await p.getByRole('alert').waitFor();
    await p.evaluate(() => navigator.clipboard.writeText('Veja isto: https://exemplo.com/pagina.'));
    await p.getByRole('button', { name: 'Colar' }).tap();
    await p.waitForFunction(() => document.querySelector('.address input').value === 'https://exemplo.com/pagina');
    must((await p.getByRole('alert').count()) === 0, 'erro antigo continuou na tela');
    await p.getByRole('dialog').getByRole('button', { name: 'Adicionar' }).tap();
    await p.locator('.tile-title', { hasText: /^exemplo\.com$/ }).waitFor();
    must((await p.evaluate(() => document.documentElement.scrollWidth)) <= 360, 'rolagem lateral');
    await c.close();
  });

  await step('versão nova não espera fechar as abas', async () => {
    const sw = await page.evaluate(() => fetch('./sw.js').then((r) => r.text()));
    must(sw.includes('skipWaiting()') && !sw.includes('SKIP_WAITING'), 'o service worker novo ficaria esperando');
  });

  await step('mesa no computador, busca com usados por último e rodapé do celular', async () => {
    const [c, p] = await second();
    const desk = p.getByRole('complementary', { name: 'Notas e checklist' });
    await desk.getByLabel('Bloco de notas').fill('ligar para o cliente');
    await desk.getByLabel('Novo item do checklist').fill('Conferir domínio');
    await p.keyboard.press('Enter');
    await desk.getByText('Conferir domínio').waitFor();
    await p.keyboard.press('Control+k');
    await p.locator('[cmdk-group-heading]', { hasText: 'Ações' }).waitFor();
    await p.locator('[cmdk-item]', { hasText: 'Abrir notas' }).click();
    const notes = p.getByRole('dialog').getByLabel('Bloco de notas');
    must((await notes.inputValue()) === 'ligar para o cliente', 'a nota da mesa não é a mesma dos widgets');
    must(await notes.evaluate((e) => e === document.activeElement), 'não focou a nota');
    await p.keyboard.press('Escape');
    await p.getByRole('button', { name: 'Configurações' }).click();
    await p.getByRole('tab', { name: 'Geral' }).click();
    await p.getByLabel(/Mostrar notas e checklist/).uncheck();
    await p.keyboard.press('Escape');
    await desk.waitFor({ state: 'detached' });
    // A tela muda antes de a gravação terminar; recarregar no mesmo instante perderia a mudança.
    await p.waitForFunction(() => new Promise((r) => { const q = indexedDB.open('hub'); q.onsuccess = () => { const g = q.result.transaction('settings').objectStore('settings').get('singleton'); g.onsuccess = () => { q.result.close(); r(g.result.behavior.showDesk === false); }; }; }));
    await p.reload();
    await tile(p, 'npm').waitFor();
    await p.waitForTimeout(500);
    must(!(await desk.count()), 'a mesa voltou depois de desligada');
    await c.close();
    const [c2, m] = await second({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true });
    must(!(await m.locator('.mesa').count()), 'a mesa apareceu no celular');
    must(await m.locator('.dock').evaluate((d) => d.scrollWidth <= d.clientWidth), 'o Dock ficou cortado');
    await m.getByRole('button', { name: /nenhum backup ainda/ }).click();
    await m.getByRole('dialog', { name: 'Configurações' }).waitFor();
    await c2.close();
  });

  await step('personalizar: cada hub com a sua cara, com volta e código', async () => {
    const [c, p] = await second({ serviceWorkers: 'allow', permissions: ['clipboard-read', 'clipboard-write'] });
    const fonts = [];
    c.on('request', (r) => /\/(special-elite|patrick-hand|zilla-slab)/.test(r.url()) && fonts.push(r.url()));
    const css = (name) => p.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);
    const pick = (group, name) => p.getByRole('group', { name: group }).getByRole('button', { name, exact: true }).click();
    const panel = p.getByRole('dialog', { name: 'Personalizar' });
    const tab = (name) => panel.getByRole('tab', { name }).click();
    await p.getByRole('button', { name: 'Novo workspace' }).click();
    await p.getByLabel('Nome do workspace').fill('Casa');
    await p.getByLabel('Nome do workspace').press('Enter');
    await p.getByRole('tab', { name: 'Casa', selected: true }).waitFor();
    await settled(p);
    await p.keyboard.press('1');
    await p.locator('.tile-main').first().waitFor();
    await settled(p);
    const original = await css('--s2');
    await p.keyboard.press('Control+k');
    await p.locator('[cmdk-input]').fill('Aparência');
    await p.keyboard.press('Enter');
    await panel.waitFor();
    must((await panel.boundingBox()).x >= (await p.locator('.movel').evaluate((m) => m.getBoundingClientRect().right)), 'o painel cobre o móvel');
    await tab('Cores');
    await pick('Cor do móvel', 'Vinho');
    await pick('Papel da etiqueta', 'Kraft');
    await tab('Peças');
    await pick('Formato do puxador', 'Botão');
    await pick('Metal', 'Cobre');
    await panel.getByLabel(/Sua placa/).fill('Oficina da Bia');
    must(!fonts.length, 'baixou uma letra que ninguém escolheu');
    await pick('Letra dos títulos', 'Manuscrita');
    await p.waitForFunction(() => document.fonts.check('600 16px "Patrick Hand"'));
    must(new Set(fonts).size === 1, 'baixou mais letras do que a escolhida');
    await tab('Estilo');
    await p.getByRole('button', { name: 'Copiar link deste visual' }).click();
    await p.getByText('Link copiado').waitFor();
    const code = await p.evaluate(() => navigator.clipboard.readText());
    must(!code.includes('Bia'), 'o link leva a placa, que é pessoal');
    // Dois cliques rápidos são duas mudanças; arrastar uma barra é uma só.
    const undo = p.getByRole('button', { name: 'Desfazer', exact: true });
    await tab('Cores');
    await pick('Cor do móvel', 'Ameixa');
    await pick('Cor do móvel', 'Nogueira');
    await undo.click();
    must((await css('--s2')) === '#3b2a55', 'o desfazer pulou uma cor');
    await undo.click();
    await tab('Ajustes');
    await panel.getByLabel(/Raio da borda/).focus();
    for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowRight');
    await undo.click();
    must((await css('--radius')) === '10px', 'arrastar a barra virou várias mudanças');
    await tab('Estilo');
    await p.getByRole('button', { name: 'Me surpreenda' }).click();
    must((await css('--s2')) !== '#5a1f2b', 'o sorteio não mudou a cor');
    await p.getByRole('button', { name: 'Desfazer', exact: true }).click();
    must((await css('--s2')) === '#5a1f2b', 'desfazer não trouxe a cor de volta');
    const part = (name) => panel.getByRole('group', { name: 'O sorteio pode mudar' }).getByLabel(name, { exact: true });
    const things = p.locator('.niche .piece');
    must((await things.count()) === 0, 'desfazer deixou os enfeites do sorteio');
    await part('Cores').uncheck();
    // A paisagem é escolha de cada pessoa: começa desligada, e a cabana é só uma das opções.
    must((await p.locator('.guides .vista').count()) === 0, 'a paisagem apareceu sem ninguém pedir');
    await tab('Peças');
    const views = panel.getByRole('group', { name: 'Paisagem', exact: true });
    for (const [name, view] of [['Pinheiros', 'pines'], ['Cabana', 'cabin'], ['Montanhas', 'peaks'], ['Mar', 'sea'], ['Cidade', 'city']]) {
      await views.getByRole('button', { name }).click();
      await p.locator(`.guides .vista[data-view="${view}"]`).waitFor();
    }
    await views.getByRole('button', { name: 'Nenhuma' }).click();
    must((await p.locator('.guides .vista').count()) === 0, 'a paisagem não desligou');
    await panel.getByRole('group', { name: 'Letra dos títulos' }).getByRole('button', { name: 'Trilha' }).click();
    await panel.getByRole('group', { name: 'Letra dos títulos' }).getByRole('button', { name: 'Entalhada' }).click();
    for (const face of ['National Park', 'Kabin Entalhada']) must((await p.evaluate((f) => document.fonts.load(`600 16px "${f}"`).then((all) => all.length), face)) === 1, `a letra ${face} não carregou`);
    await tab('Estilo');
    await p.getByRole('button', { name: 'Me surpreenda' }).click();
    await things.nth(3).waitFor();
    must((await css('--s2')) === '#5a1f2b', 'o sorteio mudou a cor que estava protegida');
    must(/^Saiu .{4,}/.test(await panel.locator('.scene').innerText()), 'não disse qual ambiente saiu');
    await tab('Enfeites');
    await panel.getByLabel('Enfeite para ajustar').selectOption({ index: 1 });
    await panel.getByRole('button', { name: 'Virar' }).click();
    await tab('Estilo');
    must(!(await part('Enfeites').isChecked()), 'o sorteio trocaria um enfeite ajustado à mão');
    await p.getByRole('button', { name: 'Visual original' }).click();
    must((await things.count()) === 1, 'visual original não separou o enfeite da pessoa dos do sorteio');
    for (let i = 0; i < 3; i++) await p.getByRole('button', { name: 'Desfazer', exact: true }).click();
    must((await things.count()) === 0 && (await css('--s2')) === '#5a1f2b', 'desfazer não voltou ao começo');
    await p.getByRole('button', { name: 'Guardar o atual' }).click();
    await panel.getByRole('button', { name: 'Visual 1', exact: true }).waitFor();
    await p.getByRole('button', { name: 'Visual original' }).click();
    must((await css('--s2')) === original, 'não voltou ao visual original');
    await panel.getByLabel('Link de um visual').fill('oi');
    await p.keyboard.press('Enter');
    await panel.getByRole('alert').waitFor();
    await panel.getByLabel('Link de um visual').fill(code);
    await p.keyboard.press('Enter');
    await p.waitForFunction(() => document.documentElement.dataset.metal === 'copper');
    // Só um workspace com outra cor; os demais seguem o geral.
    await panel.getByLabel('Aplicar em').selectOption('workspace');
    await tab('Cores');
    await pick('Cor do móvel', 'Menta');
    must((await p.locator('html').getAttribute('data-theme')) === 'light', 'cor clara não deixou o móvel claro');
    await p.keyboard.press('Escape');
    await settled(p);
    await p.keyboard.press('2');
    await p.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--s2').trim() === '#5a1f2b');
    await p.getByText('Oficina da Bia').waitFor();
    await p.keyboard.press('1');
    await p.evaluate(() => navigator.serviceWorker.ready);
    await p.waitForTimeout(300);
    await p.reload();
    await p.locator('.plaque').waitFor();
    must((await css('--s2')) === '#cfe0d6', 'a cor do workspace não ficou guardada');
    await p.evaluate(() => document.fonts.load('600 16px "Patrick Hand"'));
    await c.setOffline(true);
    await p.reload();
    await p.locator('.plaque').waitFor();
    await p.evaluate(() => document.fonts.load('600 16px "Patrick Hand"'));
    must(await p.evaluate(() => [...document.fonts].some((f) => f.family.includes('Patrick') && f.status === 'loaded')), 'a letra escolhida não abre sem internet');
    await c.close();
  });

  await step('personalizar: gavetas, foto, dia e noite e visual recebido por link', async () => {
    const [c, p] = await second({ permissions: ['clipboard-read', 'clipboard-write'], colorScheme: 'light' });
    const css = (name, on = 'html') => p.locator(on).first().evaluate((el, n) => getComputedStyle(el).getPropertyValue(n).trim(), name);
    const pick = (group, name) => p.getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: true }).click();
    const panel = p.getByRole('dialog', { name: 'Personalizar' });
    const tab = (name) => panel.getByRole('tab', { name }).click();
    const undo = p.getByRole('button', { name: 'Desfazer', exact: true });
    // A gaveta certa chega escolhida quando se vem pelo menu dela.
    await p.keyboard.press('e');
    await p.getByRole('button', { name: 'Mais opções do grupo Deploy' }).click();
    await p.getByRole('menuitem', { name: 'Personalizar gaveta' }).click();
    await panel.waitFor();
    await pick('Cor da gaveta', 'Manteiga');
    await pick('Símbolo da gaveta', 'Viagem');
    const deploy = 'section[aria-label="Deploy"] .front';
    must((await css('--front', deploy)) === '#efe2bf' && (await p.locator(`${deploy} .symbol`).count()) === 1, 'a gaveta não ganhou cor e símbolo');
    must((await css('--front', 'section[aria-label="Código"] .front')) !== '#efe2bf', 'pintou a gaveta errada');
    // Escolhe outra gaveta pelo desenho dela e troca uma peça só ali.
    await pick('Gavetas de “Dev”', 'Código');
    await panel.locator('summary', { hasText: 'Material' }).click();
    await pick('Material da gaveta', 'Linho');
    must((await p.locator('section[aria-label="Código"] .front').getAttribute('data-material')) === 'linen' && !(await p.locator(deploy).getAttribute('data-material')), 'o material não ficou só na gaveta escolhida');
    await undo.click();
    await pick('Gavetas de “Dev”', 'Deploy');
    await p.getByRole('button', { name: 'Uma cor para cada' }).click();
    await undo.click();
    must((await css('--front', deploy)) === '#efe2bf', 'desfazer não devolveu a cor da gaveta');

    await tab('Cores');
    const photo = await p.evaluate(() => {
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 80;
      const g = canvas.getContext('2d');
      g.fillStyle = '#143c5a'; g.fillRect(0, 0, 80, 80);
      g.fillStyle = '#f09628'; g.fillRect(0, 0, 80, 20);
      return canvas.toDataURL('image/png').split(',')[1];
    });
    await panel.getByLabel('Escolher foto').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: Buffer.from(photo, 'base64') });
    await p.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--s2').trim() === '#143c5a');
    must((await css('--accent')) === '#f09628', 'o destaque não veio da foto');
    await panel.getByLabel('Escolher foto').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('nada') });
    await p.getByText('Não foi possível ler essa imagem.').waitFor();

    // O painel mostra a noite enquanto ela é montada, mesmo de dia.
    await tab('Estilo');
    await panel.getByLabel('Trocar o visual sozinho').selectOption('system');
    must((await panel.getByLabel('Aplicar em').inputValue()) === 'night', 'não passou a editar a noite');
    await tab('Cores');
    await pick('Cor do móvel', 'Ameixa');
    must((await css('--s2')) === '#3b2a55', 'não mostrou o visual da noite');
    await p.keyboard.press('Escape');
    await p.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--s2').trim() === '#143c5a');
    await p.emulateMedia({ colorScheme: 'dark' });
    await p.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--s2').trim() === '#3b2a55');
    await p.emulateMedia({ colorScheme: 'light' });
    await p.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--s2').trim() === '#143c5a');

    // Link recebido: mostra e pergunta; quem lê com texto maior continua com ele.
    await settled(p);
    await p.getByRole('button', { name: 'Personalizar' }).click();
    await tab('Ajustes');
    await pick('Tamanho do texto', 'Grande');
    await p.keyboard.press('Escape');
    await settled(p);
    await p.evaluate(() => { location.hash = 'visual=gaveta1.paper.2c4f8f.6.comfortable.solid.color.5a1f2b.ring.copper.-.condensed.-.0.50.wood.round.hands'; });
    await panel.getByText('Mandaram um visual para você').waitFor();
    must((await css('--s2')) === '#143c5a' && !p.url().includes('visual='), 'aplicou sem perguntar, ou o link ficou no endereço');
    await panel.getByRole('button', { name: 'Usar este visual' }).click();
    const look = await p.evaluate(() => ({ ...document.documentElement.dataset }));
    must(look.handle === 'ring' && look.material === 'wood' && look.shape === 'round' && look.scale === 'large', 'o visual do link não foi aplicado inteiro');
    must((await p.locator('.clock-face').count()) === 1, 'o relógio de ponteiros não apareceu');
    await p.waitForTimeout(100);
    await p.reload();
    await p.locator('.tile-main').first().waitFor();
    must((await css('--front', deploy)) === '#efe2bf' && (await css('--s2')) === '#5a1f2b', 'não ficou guardado');
    await p.goto(`${base}#visual=gaveta1.quebrado`);
    await p.getByText('Esse link de visual não vale').waitFor();
    await c.close();
  });

  await step('personalizar: nicho e adesivos no lugar em que se quer', async () => {
    const [c, p] = await second();
    const panel = p.getByRole('dialog', { name: 'Personalizar' });
    const tab = (name) => panel.getByRole('tab', { name }).click();
    const press = (group, name) => p.getByRole('group', { name: group, exact: true }).getByRole('button', { name, exact: true }).click();
    const undo = p.getByRole('button', { name: 'Desfazer', exact: true });
    const front = (name) => p.locator(`section[aria-label="${name}"] .front`);
    must((await p.locator('.niche, .stickers').count()) === 0, 'enfeite sem ninguém ter pedido');
    await p.getByRole('button', { name: 'Personalizar' }).click();
    await tab('Enfeites');
    await press('Cantos prontos', 'Leitura');
    await p.locator('.niche .piece').nth(4).waitFor();
    await press('Pôr no nicho', 'Porta-retrato');
    const photo = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==', 'base64');
    await panel.getByLabel('Pôr uma foto').setInputFiles({ name: 'foto.png', mimeType: 'image/png', buffer: photo });
    await p.locator('.niche image').waitFor();
    await press('Colar adesivo', 'Foguete');
    await panel.getByLabel('Texto da fita rotuladora').fill('não mexer');
    await p.keyboard.press('Enter');
    const tape = panel.getByRole('button', { name: /^Fita na gaveta/ });
    await tape.waitFor();
    await p.waitForTimeout(400);
    // Arrasta de uma gaveta para a outra, soltando perto do puxador.
    const to = await front('Deploy').boundingBox();
    const from = await tape.boundingBox();
    await p.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
    await p.mouse.down();
    await p.mouse.move(to.x + to.width * 0.5, to.y + to.height / 2, { steps: 5 });
    await p.mouse.move(to.x + to.width * 0.7, to.y + to.height / 2, { steps: 5 });
    await p.mouse.up();
    must((await front('Deploy').getByText('não mexer').count()) === 1 && (await front('Código').getByText('não mexer').count()) === 0, 'a fita não mudou de gaveta');
    const drop = await front('Deploy').locator('.piece').boundingBox();
    must(Math.abs(drop.x + drop.width / 2 - (to.x + to.width * 0.7)) < 12, 'a fita não ficou onde foi solta');
    await undo.click();
    must((await front('Código').getByText('não mexer').count()) === 1, 'desfazer não devolveu a fita ao lugar');
    // Pelo teclado também dá, e apagar também se desfaz.
    await tape.focus();
    const before = (await front('Código').locator('[data-kind="fita"]').boundingBox()).x;
    await p.keyboard.press('ArrowRight');
    await p.keyboard.press('ArrowRight');
    must((await front('Código').locator('[data-kind="fita"]').boundingBox()).x > before + 8, 'as setas não movem o adesivo');
    await p.keyboard.press('Delete');
    must((await front('Código').locator('[data-kind="fita"]').count()) === 0, 'Delete não tirou o adesivo');
    await undo.click();
    must((await front('Código').locator('[data-kind="fita"]').count()) === 1, 'desfazer não trouxe o adesivo');
    await p.keyboard.press('Escape');
    await settled(p);
    // Fora do painel: o adesivo não atrapalha a gaveta, e a luminária e o gato respondem.
    await front('Código').locator('[data-kind="foguete"]').click();
    await p.locator('section[aria-label="Código"][data-open="false"]').waitFor();
    const lamp = p.getByRole('button', { name: 'Luminária acesa' });
    const lit = await lamp.getAttribute('aria-pressed');
    await lamp.click();
    must((await lamp.getAttribute('aria-pressed')) !== lit, 'a luminária não liga e desliga');
    await p.getByRole('button', { name: 'Fazer carinho no gato' }).click();
    await p.locator('[data-happy="true"]').waitFor();
    await p.waitForTimeout(150);
    await p.reload();
    await p.locator('.niche image').waitFor();
    must((await p.locator('.niche .piece').count()) === 6 && (await p.locator('.stickers .piece').count()) === 2, 'os enfeites não ficaram guardados');
    // Na tela estreita nada some nem fica um em cima do outro.
    await p.setViewportSize({ width: 360, height: 740 });
    await p.waitForTimeout(250);
    const spots = await p.locator('.niche .piece').evaluateAll((els) => els.map((el) => el.getBoundingClientRect()).map((r) => [r.left, r.right]).sort((a, b) => a[0] - b[0]));
    must(spots.every(([l, r]) => l >= 0 && r <= 360) && spots.every(([l], i) => !i || l > spots[i - 1][0] + 15), 'os objetos se amontoam no celular');
    await c.close();
  });

  await step('fileiras compridas, textos longos e foco depois de remover', async () => {
    const [c, p] = await second({ viewport: { width: 1280, height: 800 } });
    await p.evaluate(async () => {
      const db = await new Promise((r) => { const q = indexedDB.open('hub'); q.onsuccess = () => r(q.result); });
      const all = (n) => new Promise((r) => { const g = db.transaction(n).objectStore(n).getAll(); g.onsuccess = () => r(g.result); });
      const [[space], [item]] = [await all('workspaces'), await all('items')];
      const t = db.transaction(['workspaces', 'items', 'inboxItems'], 'readwrite');
      for (let i = 0; i < 14; i++) t.objectStore('workspaces').put({ ...space, id: `w${i}`, name: `Projeto número ${i}`, slug: `w${i}`, sortOrder: 10 + i });
      for (let i = 0; i < 16; i++) t.objectStore('items').put({ ...item, id: `d${i}`, title: `Dock ${i}`, isDockPinned: true, sortOrder: 80 + i });
      for (let i = 0; i < 2; i++) t.objectStore('inboxItems').put({ id: `i${i}`, url: `https://exemplo.com/${'caminho-comprido/'.repeat(8)}${i}`, createdAt: i });
      await new Promise((r) => { t.oncomplete = r; });
    });
    await p.reload();
    await tile(p, 'npm').waitFor();
    for (const row of ['.guide-list', '.dock']) {
      await p.locator(row).hover({ position: { x: 80, y: 20 } });
      await p.mouse.wheel(0, 200);
      await p.waitForFunction((s) => document.querySelector(s).scrollLeft > 0, row);
    }
    const desk = p.getByRole('complementary', { name: 'Notas e checklist' });
    const input = desk.getByLabel('Novo item do checklist');
    for (const text of ['um', 'dois']) { await input.fill(text); await p.keyboard.press('Enter'); await desk.getByText(text, { exact: true }).waitFor(); }
    await desk.getByRole('button', { name: 'Remover um' }).click();
    must(await input.evaluate((e) => e === document.activeElement), 'perdeu o foco ao remover do checklist');
    await p.getByRole('button', { name: 'Desfazer' }).click();
    await desk.getByText('um', { exact: true }).waitFor();
    must((await desk.locator('label').allInnerTexts()).map((t) => t.trim()).join() === 'um,dois', 'o item desfeito voltou fora do lugar');
    await p.setViewportSize({ width: 360, height: 740 });
    await p.getByRole('button', { name: 'Widgets' }).click();
    const drawer = p.locator('dialog[open]');
    await drawer.getByLabel('Bloco de notas').fill(`https://exemplo.com/${'x'.repeat(200)}`);
    must(await drawer.evaluate((d) => d.scrollWidth <= d.clientWidth), 'os widgets rolam de lado');
    await drawer.getByRole('button', { name: 'Prévia' }).click();
    must(await drawer.evaluate((d) => d.scrollWidth <= d.clientWidth), 'a prévia da nota rola de lado');
    await c.close();
  });

  await step('telas abrem mesmo sem os arquivos da versão aberta', async () => {
    const [c, p] = await second();
    await p.waitForFunction(() => ['Palette', 'ItemEditor', 'SettingsDialog', 'Widgets', 'serialize'].every((n) => performance.getEntriesByType('resource').some((r) => r.name.includes(`/${n}-`))));
    await c.route('**/assets/**', (r) => r.abort());
    for (const name of ['Widgets', 'Configurações', 'Buscar']) {
      await p.getByRole('button', { name }).click();
      await p.locator('dialog[open]').waitFor();
      await p.keyboard.press('Escape');
      await p.locator('dialog[open]').waitFor({ state: 'detached' });
    }
    must(!(await p.getByText('Não foi possível carregar').count()), 'uma tela dependia de arquivo da versão antiga');
    await c.close();
  });

  await step('endereço duvidoso pede confirmação', async () => {
    const [c, p] = await second();
    const hosts = () => p.locator('.tile-host').allInnerTexts();
    const add = async (url) => {
      await p.keyboard.press('Control+k');
      await p.locator('[cmdk-input]').fill('>novo');
      await p.keyboard.press('Enter');
      await p.getByLabel('Endereço').fill(url);
      await p.getByRole('dialog').getByRole('button', { name: 'Adicionar' }).click();
    };
    await add('githubcom');
    await p.getByText('Esse endereço está certo?').waitFor();
    await p.getByRole('button', { name: 'Corrigir' }).click();
    must(await p.getByLabel('Endereço').evaluate((e) => e === document.activeElement), 'não focou o campo');
    await p.getByRole('dialog').getByRole('button', { name: 'Adicionar' }).click();
    await p.getByRole('button', { name: 'Usar sugestão' }).click();
    await p.locator('.tile-title', { hasText: /^GitHub$/ }).nth(1).waitFor();
    await add('intranet');
    await p.getByRole('button', { name: 'Está certo' }).click();
    await p.locator('.tile-host', { hasText: /^intranet$/ }).waitFor();
    await openEditor(p);
    await p.getByRole('button', { name: '+ Atalho' }).click();
    await p.getByLabel('Atalhos: URL').fill('mozilla.con');
    await p.getByRole('button', { name: 'Salvar' }).click();
    await p.getByRole('button', { name: 'Usar sugestão' }).click();
    await settled(p);
    must(!(await hosts()).includes('githubcom'), 'guardou o endereço errado');
    await p.getByRole('button', { name: 'Widgets' }).click();
    await p.getByLabel('URL para a Inbox').fill('exemplocom');
    await p.getByRole('button', { name: 'Guardar' }).click();
    await p.getByRole('button', { name: 'Usar sugestão' }).click();
    await p.getByText('https://exemplo.com/').waitFor();
    await c.close();
  });

  await step('mobile sem rolagem horizontal', async () => {
    const mobile = await context.newPage();
    await mobile.setViewportSize({ width: 360, height: 740 });
    await mobile.goto(base);
    await tile(mobile, 'GitHub').waitFor();
    assert.ok(await mobile.evaluate(() => document.documentElement.scrollWidth <= 360));
    await shot(mobile, '05-mobile');
    await mobile.close();
  });

  await step('funciona offline depois do primeiro acesso', async () => {
    await page.evaluate(() => navigator.serviceWorker.ready);
    await context.setOffline(true);
    await page.reload();
    await tile(page, 'GitHub').waitFor();
    await page.keyboard.press('Control+k');
    await page.locator('[cmdk-item]').first().waitFor();
    await context.setOffline(false);
  });

  await step('extensão MV3: nova aba funciona e lista abas abertas', async () => {
    const dir = join(tmp, 'profile');
    const path = new URL('../dist-extension', import.meta.url).pathname;
    const ext = await chromium.launchPersistentContext(dir, { channel: 'chromium', args: [`--disable-extensions-except=${path}`, `--load-extension=${path}`] });
    try {
      const tab = await ext.newPage();
      const errors = [];
      tab.on('pageerror', (e) => errors.push(e.message));
      tab.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
      await tab.goto('chrome://newtab/');
      await tab.getByRole('button', { name: 'Começar do zero' }).click();
      await tab.getByRole('button', { name: 'Buscar' }).click();
      await tab.locator('[cmdk-input]').fill('newtab');
      await tab.locator('[cmdk-item]', { hasText: 'aba aberta' }).first().waitFor();
      assert.deepEqual(errors, []);
    } finally {
      await ext.close();
    }
  });

  await step('zero requisições externas e zero erros', async () => {
    assert.deepEqual(external, []);
    assert.deepEqual(problems, []);
  });
} finally {
  await browser.close();
  await server.close();
}
