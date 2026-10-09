/* End-to-end checks against the actual local server, using fictitious data only. */
const assert = require('node:assert/strict');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const screenshotDir = process.env.PANEL_SCREENSHOTS;
if (screenshotDir) fs.mkdirSync(screenshotDir, { recursive: true });
const server = spawn(process.env.PANEL_PYTHON || 'python', ['dashboard.py', '--demo', '--no-browser', '--port', '0'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] });
let serverOutput = '';
let serverErrors = '';
server.stderr.on('data', data => { serverErrors += data; });
const serverUrl = new Promise((resolve, reject) => {
  const timer = setTimeout(() => reject(new Error('O painel não iniciou em 15 segundos.')), 15000);
  server.stdout.on('data', data => {
    serverOutput += data;
    const match = serverOutput.match(/http:\/\/127\.0\.0\.1:\d+\/#session=[\w-]+/);
    if (match) { clearTimeout(timer); resolve(match[0]); }
  });
  server.on('error', error => { clearTimeout(timer); reject(error); });
  server.on('exit', code => { clearTimeout(timer); reject(new Error(`Servidor encerrou antes de abrir: ${code}. ${serverErrors}`)); });
});
let browser;
let activePage;
let checks = 0;
async function checkpoint(name) { checks++; console.log(`OK ${name}`); }
async function modalClosed(page) { await page.locator('#actionDialog').waitFor({ state: 'hidden' }); }
async function visibleText(page, selector, text) {
  await page.waitForFunction(({ selector, text }) => document.querySelector(selector)?.textContent.includes(text), { selector, text });
}
async function screenshot(page, name) {
  if (screenshotDir) await page.screenshot({ path: path.join(screenshotDir, `${name}.png`), fullPage: true, animations: 'disabled' });
}
(async () => {
  const url = await serverUrl;
  browser = await chromium.launch({ headless: true, ...(process.env.PANEL_CHROMIUM ? { executablePath: process.env.PANEL_CHROMIUM } : {}), args: ['--no-sandbox'] });
  const context = await browser.newContext({ viewport: { width: 1440, height: 960 } });
  const page = await context.newPage();
  activePage = page;
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
  await page.goto(url);
  await page.locator('.message-row').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  assert.equal(await page.locator('#homeButton img').evaluate(img => img.complete && img.naturalWidth > 0), true, 'O ícone local deve carregar');
  for (const family of ['Space Grotesk', 'IBM Plex Mono']) {
    assert.equal(await page.evaluate(name => [...document.fonts].some(font => font.family.replaceAll('"', '') === name && font.status === 'loaded'), family), true, `A fonte local ${family} deve carregar`);
  }
  assert.equal(new URL(page.url()).hash, '', 'Link de acesso deve sair da barra de endereço');
  assert.equal(await page.locator('.server-button').count(), 3);
  await visibleText(page, '#channelName', 'geral');
  await screenshot(page, 'dashboard-desktop');
  await checkpoint('Autenticação, servidores, canais e conversa inicial');

  const second = await context.newPage();
  await second.goto(new URL('/', url).href);
  await second.locator('.message-row').first().waitFor();
  const content = '<img src=x onerror="window.xss=true"> teste de mensagem 👋';
  await page.locator('#messageInput').fill(content);
  await page.locator('#messageInput').press('Enter');
  await visibleText(page, '#messageList', content);
  await visibleText(second, '#messageList', content);
  assert.equal(await page.locator('.message-content').filter({ hasText: content }).count(), 1, 'SSE e POST não devem duplicar mensagens');
  assert.equal(await page.evaluate(() => Boolean(window.xss)), false);
  assert.equal(await page.locator('.message-content img').count(), 0);
  await checkpoint('Envio, atualização ao vivo em outra aba e texto sem execução de HTML');

  const sent = page.locator('.message-row').filter({ has: page.locator('.message-content').filter({ hasText: content }) });
  await sent.hover();
  await sent.getByRole('button', { name: 'Responder a 1984 Central' }).click();
  await page.locator('#messageInput').fill('Resposta pela interface');
  await page.locator('#messageInput').press('Shift+Enter');
  await page.locator('#messageInput').press('End');
  await page.locator('#messageInput').type('segunda linha');
  await page.locator('#sendMessage').click();
  await visibleText(page, '#messageList', 'Resposta pela interface');
  assert.ok(await page.locator('.message-reply').count());
  await sent.hover();
  await sent.getByRole('button', { name: 'Excluir mensagem', exact: true }).click();
  await page.locator('#cancelAction').click();
  assert.equal(await sent.count(), 1, 'Cancelar exclusão deve preservar mensagem');
  await sent.hover();
  await sent.getByRole('button', { name: 'Excluir mensagem', exact: true }).click();
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await page.waitForFunction(text => ![...document.querySelectorAll('.message-content')].some(el => el.textContent === text), content);
  await checkpoint('Resposta, quebra de linha e exclusão com cancelamento/confirmação');

  // A delayed history snapshot must not resurrect a message deleted via SSE.
  const deletedDuringHistory = await page.locator('.message-row').first().getAttribute('data-message-id');
  let releaseHistory, historyRequested;
  const holdHistory = new Promise(resolve => { releaseHistory = resolve; });
  const requestStarted = new Promise(resolve => { historyRequested = resolve; });
  const historyPattern = '**/api/channels/*/messages?limit=50';
  await page.route(historyPattern, async route => {
    const response = await route.fetch();
    historyRequested();
    await holdHistory;
    await route.fulfill({ response });
  });
  await page.evaluate(id => {
    window.observedDelete = false;
    app.stream.addEventListener('message', event => {
      const update = JSON.parse(event.data);
      if (update.type === 'message_delete' && update.data.id === id) window.observedDelete = true;
    });
    window.pendingHistory = selectChannel(app.channelId);
  }, deletedDuringHistory);
  await requestStarted;
  await page.evaluate(id => api(`/channels/${app.channelId}/messages/${id}`, { method: 'DELETE', body: { confirmed: true } }), deletedDuringHistory);
  await page.waitForFunction(() => window.observedDelete);
  releaseHistory();
  await page.evaluate(() => window.pendingHistory);
  assert.equal(await page.locator(`[data-message-id="${deletedDuringHistory}"]`).count(), 0);
  await page.unroute(historyPattern);
  await checkpoint('Histórico atrasado não recupera mensagens apagadas em tempo real');

  await page.getByRole('button', { name: 'Criar canal', exact: true }).click();
  await page.locator('#field-name').fill('Categoria de teste');
  await page.locator('#field-type').selectOption('category');
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await page.getByRole('button', { name: 'Editar categoria Categoria de teste', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Criar canal', exact: true }).click();
  await page.locator('#field-name').fill('canal-painel');
  await page.locator('#field-category_id').selectOption({ label: 'Categoria de teste' });
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await visibleText(page, '#channelName', 'canal-painel');
  await page.locator('#channelSettings').click();
  await page.locator('#field-name').fill('canal-renomeado');
  await page.locator('#field-topic').fill('Assunto configurado pelo painel');
  await page.locator('#field-slowmode_delay').fill('15');
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await visibleText(page, '#channelName', 'canal-renomeado');
  await visibleText(page, '#channelTopic', 'Assunto configurado pelo painel');
  await visibleText(page, '#detailSlowmode', '15 s');
  await page.getByRole('button', { name: 'Editar categoria Categoria de teste', exact: true }).click();
  await page.getByRole('button', { name: 'Excluir este canal', exact: true }).click();
  await page.locator('#actionFields input[type=checkbox]').check();
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await page.locator('.channel-button').filter({ hasText: 'canal-renomeado' }).waitFor();
  await checkpoint('Categoria vazia, criação de canal, edição e exclusão de categoria preservando filhos');

  await page.locator('#messageInput').fill('Mensagem para limpeza');
  await page.locator('#sendMessage').click();
  await visibleText(page, '#messageList', 'Mensagem para limpeza');
  await page.locator('#purgeMessages').click();
  await page.locator('#field-count').fill('1');
  await page.locator('#actionFields input[type=checkbox]').check();
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await page.waitForFunction(() => !document.querySelector('.message-row'));
  await page.locator('#channelSettings').click();
  await page.getByRole('button', { name: 'Excluir este canal', exact: true }).click();
  await page.locator('#actionFields input[type=checkbox]').check();
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await page.locator('.channel-button').filter({ hasText: 'canal-renomeado' }).waitFor({ state: 'hidden' });
  await checkpoint('Limpeza de mensagens e exclusão de canal');

  await page.locator('#membersTab').click();
  await page.locator('#memberSearch').fill('Caio');
  await page.getByRole('button', { name: 'Gerenciar Caio Oliveira', exact: true }).click();
  await page.locator('#field-action').selectOption('nickname');
  await page.locator('#field-nickname').fill('Caio Painel');
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await page.getByRole('button', { name: 'Gerenciar Caio Painel', exact: true }).click();
  await page.locator('#field-action').selectOption('timeout');
  await page.locator('#field-minutes').fill('5');
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await page.getByRole('button', { name: 'Gerenciar Caio Painel', exact: true }).click();
  await page.locator('.timeout-label').waitFor();
  await page.locator('#field-action').selectOption('add_role');
  await page.locator('#field-role_id').selectOption({ label: 'Moderação' });
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await visibleText(page, '#memberList', 'Moderação');
  await checkpoint('Busca de membro, apelido, tempo limite e atribuição de cargo');

  await page.getByRole('button', { name: 'Gerenciar Caio Painel', exact: true }).click();
  const targetId = (await page.locator('.target-card small').textContent()).replace('ID: ', '');
  await page.locator('#field-action').selectOption('ban');
  await page.locator('#actionFields input[type=checkbox]').check();
  await screenshot(page, 'dashboard-confirmacao');
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await page.getByRole('button', { name: 'Gerenciar Caio Painel', exact: true }).waitFor({ state: 'hidden' });
  await page.locator('#unbanMember').click();
  await page.locator('#field-member_id').fill(targetId);
  await page.locator('#actionFields input[type=checkbox]').check();
  await page.locator('#actionSubmit').click();
  await modalClosed(page);
  await page.locator('#activityTab').click();
  await visibleText(page, '#activityList', 'Banimento removido');
  await screenshot(page, 'dashboard-atividade');
  await checkpoint('Banimento, remoção por ID exato e registro de atividade');

  await page.getByRole('button', { name: 'Selecionar servidor Comunidade Dev', exact: true }).click();
  await visibleText(page, '#serverName', 'Comunidade Dev');
  await page.locator('.message-row').first().waitFor();
  await page.locator('.channel-button').filter({ hasText: 'Sala de criação' }).click();
  assert.equal(await page.locator('#messageInput').isDisabled(), true);
  await page.locator('.channel-button').filter({ hasText: 'geral' }).click();
  await page.locator('.message-row').first().waitFor();
  await page.reload();
  await page.locator('.message-row').first().waitFor();
  await checkpoint('Troca de servidor, canal de voz e recarga com sessão preservada');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('#openNavigation').click();
  await page.getByRole('button', { name: 'Selecionar servidor Laboratório', exact: true }).click();
  await visibleText(page, '#serverName', 'Laboratório');
  await page.locator('.channel-button').filter({ hasText: 'feedback' }).click();
  await visibleText(page, '#channelName', 'feedback');
  assert.equal(await page.locator('#openNavigation').getAttribute('aria-expanded'), 'false');
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true, 'Não deve haver rolagem horizontal');
  await screenshot(page, 'dashboard-mobile');
  await page.locator('#membersTab').click();
  await page.locator('.member-row').first().waitFor();
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
  await screenshot(page, 'dashboard-mobile-membros');
  await checkpoint('Navegação e lista de membros em celular sem transbordamento horizontal');

  await page.locator('#connectionButton').click();
  await page.locator('#disconnectBot').click();
  await page.locator('#setupView').waitFor({ state: 'visible' });
  if (await page.locator('#connectionDialog').isVisible()) await page.locator('#closeConnection').click();
  await page.locator('#setupDemo').click();
  await page.locator('.message-row').first().waitFor();
  await page.setViewportSize({ width: 1440, height: 960 });
  await screenshot(page, 'dashboard-final');
  await checkpoint('Desconexão e reinicialização da demonstração');
  assert.deepEqual(errors, [], 'Não deve haver erros JavaScript, HTTP ou CSP no console');
  await second.close();
  await context.close();
  console.log(`${checks} fluxos de navegador passaram.`);
})().catch(async error => {
  console.error(error);
  if (activePage && !activePage.isClosed()) {
    console.error('Mensagem do diálogo:', await activePage.locator('#actionError').textContent().catch(() => 'indisponível'));
    await screenshot(activePage, 'dashboard-falha').catch(() => {});
  }
  process.exitCode = 1;
}).finally(async () => {
  if (browser) await browser.close();
  server.kill('SIGINT');
  await new Promise(resolve => {
    if (server.exitCode !== null) return resolve();
    const timer = setTimeout(() => { server.kill('SIGKILL'); resolve(); }, 7000);
    server.once('exit', () => { clearTimeout(timer); resolve(); });
  });
});
