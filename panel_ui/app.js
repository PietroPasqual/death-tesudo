'use strict';

const $ = (id) => document.getElementById(id);
const paths = {
  search: 'm21 21-4.4-4.4M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 0 1 17 0',
  message: 'M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5',
  users: 'M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M23 21v-2a4 4 0 0 0-3-3.9M16 3.1a4 4 0 0 1 0 7.8M13 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
  activity: 'M3 12h4l3-8 4 16 3-8h4',
  shield: 'M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11m-4-11 3 3 5-5',
  lock: 'M5 11h14v10H5V11m3 0V7a4 4 0 0 1 8 0v4',
  unlock: 'M5 11h14v10H5V11m3 0V7a4 4 0 0 1 7.8-1',
  settings: 'm12 2 2 3 3-.2.8 3 2.7 1.5-1 3 1 3-2.7 1.5-.8 3-3-.2-2 3-2-3-3 .2-.8-3L3.5 15l1-3-1-3L6.2 7.5l.8-3 3 .2 2-3M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0',
  plus: 'M12 5v14M5 12h14',
  close: 'm6 6 12 12M6 18 18 6',
  menu: 'M4 6h16M4 12h16M4 18h16',
  hash: 'M4 9h16M3 15h16M10 3 8 21M16 3l-2 18',
  volume: 'm11 5-6 4H2v6h3l6 4V5m4 3a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',
  folder: 'M3 7V4h6l2 3h10v13H3V7',
  'chevron-right': 'm9 5 7 7-7 7',
  'chevron-down': 'm6 9 6 6 6-6',
  'arrow-right': 'M4 12h16m-6-6 6 6-6 6',
  send: 'm22 2-7 20-4-9-9-4 20-7M11 13 22 2',
  reply: 'm9 10-5 5 5 5M4 15h11a5 5 0 0 0 0-10h-3',
  copy: 'M9 9h12v12H9V9M5 15H3V3h12v2',
  trash: 'M3 6h18M8 6V3h8v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
  sweep: 'm14 3-6 8M3 20l3-10 10 7-8 6-5-3m3-10 3-2 10 7-3 2m4 4h4m-2-5h4',
  plug: 'm8 3 0 5m8-5v5M6 8h12v4a6 6 0 0 1-12 0V8m6 10v4',
  command: 'M9 7V4a2 2 0 1 0-2 2h10a2 2 0 1 0-2-2v16a2 2 0 1 0 2-2H7a2 2 0 1 0 2 2V7',
  layers: 'm12 2 10 6-10 6L2 8l10-6M2 12l10 6 10-6M2 16l10 6 10-6',
  chart: 'M4 19h16M6 15V9m6 6V4m6 11v-6',
  sparkles: 'm12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5L12 3M20 2v4m-2-2h4',
  refresh: 'M20 7v5h-5M4 17v-5h5M6.1 6.1A8 8 0 0 1 20 12M4 12a8 8 0 0 0 13.9 5.9',
  check: 'm5 12 4 4L19 6',
  alert: 'm12 3 10 18H2L12 3m0 6v5m0 3v.1',
  clock: 'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M12 6v6l4 2',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
  file: 'M14 2H4v20h16V8l-6-6v6h6',
  external: 'M14 3h7v7m0-7L10 14M10 3H3v18h18v-7',
  bot: 'M12 3v3M4 6h16v14H4V6M1 10v6m22-6v6M8 11h.01M16 11h.01M8 16h8',
};
function icon(name) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  for (const [key, value] of Object.entries({ viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.65', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true' })) svg.setAttribute(key, value);
  const path = document.createElementNS(svg.namespaceURI, 'path');
  path.setAttribute('d', paths[name] || paths.hash);
  svg.append(path);
  return svg;
}
function node(tag, className, text) {
  const result = document.createElement(tag);
  if (className) result.className = className;
  if (text !== undefined && text !== null) result.textContent = text;
  return result;
}
function button(text, className, onClick, iconName) {
  const result = node('button', className);
  result.type = 'button';
  if (iconName) result.append(icon(iconName));
  if (text) result.append(document.createTextNode(text));
  if (onClick) result.addEventListener('click', onClick);
  return result;
}
function iconButton(name, label, handler) {
  const result = button('', 'icon-button', handler, name);
  result.title = label;
  result.setAttribute('aria-label', label);
  return result;
}
function safeUrl(value) {
  if (typeof value !== 'string') return null;
  try { const url = new URL(value); return url.protocol === 'https:' ? url.href : null; } catch { return null; }
}
function avatar(name, url, id, extra = '') {
  const result = node('span', `avatar tone-${String(id || name).split('').reduce((a, c) => a + c.charCodeAt(0), 0) % 6} ${extra}`);
  const initials = String(name || '?').trim().split(/\s+/).slice(0, 2).map((part) => [...part][0] || '').join('').toUpperCase();
  result.textContent = initials;
  const src = safeUrl(url);
  if (src) { const img = node('img'); img.src = src; img.alt = ''; img.loading = 'lazy'; img.addEventListener('error', () => img.remove()); result.append(img); }
  return result;
}
function setAvatar(target, name, url, id, extra = '') {
  const source = avatar(name, url, id, extra);
  target.className = source.className;
  target.replaceChildren(...source.childNodes);
}
function show(id, visible = true) { $(id).hidden = !visible; }
function formatNumber(value) { return new Intl.NumberFormat('pt-BR').format(value || 0); }
function date(value, options = { day: '2-digit', month: 'short' }) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '—' : parsed.toLocaleDateString('pt-BR', options);
}
function time(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
function fullDate(value) {
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? '' : parsed.toLocaleString('pt-BR');
}
function toast(message, error = false) {
  const item = node('div', `toast ${error ? 'toast-error' : ''}`);
  item.append(icon(error ? 'alert' : 'check'), node('span', '', message), iconButton('close', 'Dispensar aviso', () => item.remove()));
  $('toastStack').append(item);
  setTimeout(() => item.remove(), error ? 9000 : 4500);
}
function empty(container, title, description, symbol = 'message') {
  const item = node('div', 'empty-state');
  item.append(icon(symbol), node('h3', '', title), node('p', '', description));
  container.replaceChildren(item);
}

const app = {
  csrf: '', state: null, guildId: null, guild: null, channels: [], roles: [], channelId: null,
  messages: new Map(), members: [], tab: 'chat', reply: null, hasMore: false, messageLoading: false,
  authenticated: false, stream: null, streamReady: false, streamFailed: false, guildSequence: 0,
  channelSequence: 0, memberSequence: 0, actionBusy: false, actionSubmit: null, sending: false,
  stateSequence: 0, refreshTimer: null, searchTimer: null, historyBusy: false, messageRevision: 0, messageVersions: new Map(),
};
const currentChannel = () => app.channels.find((channel) => channel.id === app.channelId);
const ready = () => app.state && ['ready', 'reconnecting'].includes(app.state.status);
const permissions = () => app.guild?.permissions || {};
const can = (name) => Boolean(permissions().administrator || permissions()[name]);
const channelType = (type) => ({ text: 'Texto', voice: 'Voz', category: 'Categoria', forum: 'Fórum', thread: 'Tópico', stage: 'Palco' })[type] || type;
const channelIcon = (type) => ['voice', 'stage'].includes(type) ? 'volume' : type === 'category' ? 'folder' : type === 'forum' ? 'message' : 'hash';

async function api(path, { method = 'GET', body, signal } = {}) {
  const headers = { Accept: 'application/json' };
  if (method !== 'GET') headers['X-CSRF-Token'] = app.csrf;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  let response;
  try { response = await fetch(`/api${path}`, { method, headers, credentials: 'same-origin', body: body === undefined ? undefined : JSON.stringify(body), signal, cache: 'no-store' }); }
  catch (error) { if (error.name === 'AbortError') throw error; throw new Error('Não foi possível alcançar o painel local. Confira se ele continua em execução.'); }
  let result;
  try { result = await response.json(); } catch { throw new Error('O painel recebeu uma resposta inesperada. Tente novamente.'); }
  if (!response.ok) throw new Error(result.error || `Não foi possível concluir a ação (${response.status}).`);
  return result;
}
async function refreshState() {
  const sequence = ++app.stateSequence;
  const state = await api('/state');
  if (sequence === app.stateSequence) applyState(state);
}
function applyState(state) {
  const recoveredGateway = app.state?.status === 'reconnecting' && state.status === 'ready';
  app.state = state;
  const isReady = ready();
  $('connectionLabel').textContent = ({ ready: 'Conectado', connecting: 'Conectando', reconnecting: 'Reconectando', disconnected: 'Desconectado', error: 'Falha na conexão' })[state.status] || 'Aguardando';
  $('connectionBadge').className = `connection-badge is-${state.status}`;
  $('botName').textContent = state.bot?.name || 'Seu bot';
  $('botStatus').textContent = state.mode === 'demo' ? 'Modo demonstração' : $('connectionLabel').textContent;
  setAvatar($('botAvatar'), state.bot?.name || '84', state.bot?.avatar, state.bot?.id || '84', 'bot-avatar');
  $('latencyLabel').textContent = state.mode === 'demo' ? 'Ambiente de demonstração' : state.latency_ms === null ? 'Bot conectado' : `${Math.round(state.latency_ms)} ms de latência`;
  show('demoBadge', state.mode === 'demo');
  show('savedTokenOption', state.has_saved_token);
  show('forgetToken', state.has_saved_token);
  show('disconnectBot', isReady || state.status === 'connecting');
  renderRail();
  renderNotice();
  updateConnectionDialog();
  if (!isReady) {
    ++app.guildSequence; ++app.channelSequence; ++app.memberSequence;
    app.guild = null; app.guildId = null; app.channelId = null; app.channels = []; app.roles = []; app.messages.clear();
    renderChannels(); renderHeader(); renderContext(); renderComposer();
    $('serverName').textContent = 'Escolha um servidor';
    $('setupTitle').textContent = state.status === 'connecting' ? 'Conectando seu bot…' : 'Menos comandos. Mais controle.';
    $('setupDescription').textContent = state.error || (state.status === 'connecting' ? 'Estamos estabelecendo a conexão com o Discord. Os servidores aparecerão assim que o bot estiver pronto.' : 'Converse, organize canais e cuide da sua comunidade em um só lugar, com o bot que você já usa.');
  } else if (!state.guilds.length) {
    app.guild = null; app.guildId = null; app.channelId = null; app.channels = []; app.roles = []; app.messages.clear();
    renderChannels(); renderHeader(); renderContext(); renderComposer();
    $('setupTitle').textContent = 'Bot conectado. Próximo passo: um servidor.';
    $('setupDescription').textContent = 'Adicione seu bot a um servidor pelo link de instalação do Discord. Ele aparecerá aqui quando o acesso estiver disponível.';
  } else if (!app.guildId || !state.guilds.some((guild) => guild.id === app.guildId)) {
    selectGuild(state.guilds[0].id);
  }
  $('setupConnect').disabled = state.status === 'connecting';
  renderComposer();
  renderViews();
  if (recoveredGateway && app.guildId) queueMicrotask(resynchronize);
}
function renderNotice() {
  let message = '';
  if (app.streamFailed) message = 'A conexão com o painel foi interrompida. Reconectando automaticamente…';
  else if (app.state?.status === 'reconnecting') message = 'O bot está reconectando ao Discord. Algumas ações podem ficar indisponíveis por um momento.';
  else if (app.state?.error) message = app.state.error;
  else if (app.state?.status === 'error') message = 'Falha na conexão do bot. Abra Conexão para tentar novamente.';
  else if (app.state?.mode === 'demo') message = 'Você está em uma demonstração. Experimente à vontade: nenhuma ação é enviada ao Discord.';
  $('noticeBar').textContent = message;
  $('noticeBar').className = `notice-bar ${app.streamFailed || app.state?.error || app.state?.status === 'error' ? 'notice-error' : ''}`;
  show('noticeBar', Boolean(message));
}
function renderRail() {
  $('serverList').replaceChildren();
  for (const guild of app.state?.guilds || []) {
    const item = button('', `server-button ${guild.id === app.guildId ? 'active' : ''}`, () => selectGuild(guild.id));
    item.title = guild.name;
    item.setAttribute('aria-label', `Selecionar servidor ${guild.name}`);
    item.setAttribute('aria-pressed', String(guild.id === app.guildId));
    item.append(avatar(guild.name, guild.icon, guild.id, 'server-avatar'));
    $('serverList').append(item);
  }
}
async function selectGuild(id, { preserve = false } = {}) {
  const sequence = ++app.guildSequence;
  const switched = app.guildId !== id;
  app.guildId = id;
  if (switched) {
    ++app.channelSequence; ++app.memberSequence;
    app.guild = null; app.channelId = null; app.channels = []; app.roles = []; app.messages.clear(); app.members = [];
    $('channelSearch').value = ''; $('memberSearch').value = ''; app.reply = null;
    $('serverName').textContent = app.state?.guilds.find((guild) => guild.id === id)?.name || 'Carregando servidor…';
    empty($('channelList'), 'Carregando canais', 'Só um instante.', 'layers');
    renderHeader(); renderComposer(); renderViews();
  }
  renderRail();
  try {
    const detail = await api(`/guilds/${id}`);
    if (sequence !== app.guildSequence || app.guildId !== id) return;
    app.guild = detail.guild; app.channels = detail.channels; app.roles = detail.roles;
    $('serverName').textContent = detail.guild.name;
    $('memberTabCount').textContent = formatNumber(detail.guild.member_count);
    show('serverCheck', true);
    const stillSelected = app.channels.find((channel) => channel.id === app.channelId);
    renderChannels(); renderContext(); renderViews();
    if (!preserve || !stillSelected) {
      const candidate = stillSelected || app.channels.find((channel) => channel.messageable) || app.channels.find((channel) => channel.type !== 'category');
      if (candidate) await selectChannel(candidate.id, { closeNav: !preserve && !switched });
      else { app.channelId = null; $('channelWelcome').replaceChildren(); show('loadHistory', false); renderHeader(); renderContext(); renderComposer(); empty($('messageList'), 'Ainda não há canais', 'Crie um canal para começar a organizar seu servidor.', 'layers'); }
    } else { renderHeader(); renderComposer(); }
    if (app.tab === 'members') loadMembers();
  } catch (error) {
    if (sequence !== app.guildSequence) return;
    empty($('channelList'), 'Não foi possível abrir', error.message, 'alert');
    toast(error.message, true);
  }
}
function renderChannels() {
  const container = $('channelList');
  container.replaceChildren();
  $('createChannel').disabled = !app.guild || !can('manage_channels');
  $('quickChannel').disabled = !app.guild || !can('manage_channels');
  const query = $('channelSearch').value.trim().toLocaleLowerCase('pt-BR');
  const categoryMatches = new Set(app.channels.filter((channel) => channel.type === 'category' && channel.name.toLocaleLowerCase('pt-BR').includes(query)).map((channel) => channel.id));
  const channels = app.channels.filter((channel) => channel.type !== 'category' && (channel.name.toLocaleLowerCase('pt-BR').includes(query) || (query && categoryMatches.has(channel.category_id))));
  if (!channels.length && !categoryMatches.size) {
    container.append(node('p', 'sidebar-empty', app.guild ? query ? 'Nenhum canal encontrado.' : 'Nenhum canal disponível para o bot.' : 'Conecte seu bot para ver os canais.'));
    return;
  }
  const categories = [...new Set([...channels.map((channel) => channel.category_id), ...categoryMatches])];
  categories.sort((a, b) => (app.channels.find((channel) => channel.id === a)?.position || 0) - (app.channels.find((channel) => channel.id === b)?.position || 0));
  for (const categoryId of categories) {
    const group = node('div', 'channel-group');
    const category = app.channels.find((channel) => channel.id === categoryId);
    const title = node('div', 'channel-group-title');
    title.append(icon('chevron-down'), node('span', '', category?.name || 'Canais'));
    if (category?.can_manage) title.append(iconButton('settings', `Editar categoria ${category.name}`, () => editChannel(category)));
    group.append(title);
    const list = channels.filter((channel) => channel.category_id === categoryId).sort((a, b) => a.position - b.position);
    if (!list.length) group.append(node('p', 'sidebar-empty category-empty', 'Nenhum canal nesta categoria.'));
    for (const channel of list) {
      const item = button('', `channel-button ${channel.id === app.channelId ? 'active' : ''}`, () => selectChannel(channel.id));
      item.title = `${channel.name} · ${channelType(channel.type)}`;
      item.setAttribute('aria-pressed', String(channel.id === app.channelId));
      const symbol = node('span', 'channel-icon'); symbol.append(icon(channelIcon(channel.type)));
      item.append(symbol, node('span', 'channel-label', channel.name));
      if (!channel.can_send && channel.messageable) { const lock = node('span', 'channel-lock'); lock.append(icon('lock')); item.append(lock); }
      group.append(item);
    }
    container.append(group);
  }
}
async function selectChannel(id, { closeNav = true, preserveScroll = false } = {}) {
  const channel = app.channels.find((item) => item.id === id);
  if (!channel) return;
  const sequence = ++app.channelSequence;
  const changed = app.channelId !== id;
  const oldScroll = $('messageScroll').scrollTop;
  app.channelId = id;
  app.reply = null;
  app.hasMore = false;
  app.messages.clear();
  app.messageVersions.clear();
  const requestRevision = app.messageRevision;
  if (changed) { $('messageInput').value = ''; setTab('chat'); }
  app.messageLoading = Boolean(channel.messageable);
  renderChannels(); renderHeader(); renderContext(); renderComposer();
  renderMessages();
  if (closeNav) toggleNavigation(false);
  if (!channel.messageable) return;
  try {
    const data = await api(`/channels/${id}/messages?limit=50`);
    if (sequence !== app.channelSequence || id !== app.channelId) return;
    for (const message of data.messages) {
      if ((app.messageVersions.get(message.id) || 0) <= requestRevision) app.messages.set(message.id, message);
    }
    app.hasMore = data.has_more;
    app.messageLoading = false;
    renderMessages();
    if (preserveScroll) $('messageScroll').scrollTop = oldScroll;
    else scrollToBottom();
  } catch (error) {
    if (sequence !== app.channelSequence || id !== app.channelId) return;
    app.messageLoading = false;
    empty($('messageList'), 'Não foi possível carregar a conversa', error.message, 'alert');
    $('messageList').append(button('Tentar novamente', 'button button-outline', () => selectChannel(id)));
  }
}
function renderHeader() {
  const channel = currentChannel();
  $('channelName').textContent = channel ? channel.name : app.guild?.name || 'Central do Discord';
  $('headingIcon').replaceChildren(icon(channel ? channelIcon(channel.type) : 'command'));
  $('channelTopic').textContent = channel ? channel.topic || (channel.messageable ? 'Um espaço para a sua comunidade se conectar.' : `Canal de ${channelType(channel.type).toLocaleLowerCase('pt-BR')}. Ajuste as configurações pelo painel.`) : 'Uma visão clara de tudo que acontece.';
  $('channelTopic').title = $('channelTopic').textContent;
  $('channelKind').textContent = channel ? channelType(channel.type) : '';
  show('channelKind', Boolean(channel));
  $('channelSettings').disabled = !channel?.can_manage;
  $('purgeMessages').disabled = !channel?.messageable || !channel.can_manage_messages;
  $('copyChannelId').disabled = !channel;
}
function renderContext() {
  const guild = app.guild;
  show('contextSidebar', Boolean(guild));
  if (!guild) return;
  $('contextServerName').textContent = guild.name;
  setAvatar($('contextAvatar'), guild.name, guild.icon, guild.id, 'server-avatar');
  $('statMembers').textContent = formatNumber(guild.member_count);
  $('statChannels').textContent = formatNumber(guild.channel_count);
  $('statRoles').textContent = formatNumber(guild.role_count);
  const channel = currentChannel();
  $('detailType').textContent = channel ? channelType(channel.type) : '—';
  $('detailSlowmode').textContent = channel?.slowmode_delay ? `${channel.slowmode_delay} s` : 'Desativado';
  $('detailSend').textContent = channel?.messageable ? channel.can_send ? 'Permitido' : 'Sem permissão' : 'Não se aplica';
  $('detailSend').className = `permission-pill ${channel?.can_send ? 'is-allowed' : ''}`;
}
function renderViews() {
  const hasGuild = Boolean(ready() && app.guild);
  show('setupView', !hasGuild);
  show('viewTabs', hasGuild);
  for (const tab of ['chat', 'members', 'activity']) {
    show(`${tab}View`, hasGuild && app.tab === tab);
    const item = $(`${tab}Tab`);
    item.classList.toggle('active', app.tab === tab);
    item.setAttribute('aria-selected', String(app.tab === tab));
    item.tabIndex = app.tab === tab ? 0 : -1;
  }
  show('contextSidebar', hasGuild);
}
function setTab(tab) {
  app.tab = tab;
  renderViews();
  if (tab === 'members') loadMembers();
  if (tab === 'activity') loadActivity();
}
function renderComposer() {
  const channel = currentChannel();
  const enabled = Boolean(channel?.messageable && channel.can_send && app.state?.status === 'ready');
  $('messageInput').disabled = !enabled || app.sending;
  $('sendMessage').disabled = !enabled || app.sending || !$('messageInput').value.trim();
  $('messageInput').placeholder = !channel ? 'Selecione um canal para conversar' : !channel.messageable ? 'Este canal não recebe mensagens pelo painel' : !channel.can_send ? 'O bot não tem permissão para enviar neste canal' : `Mensagem em #${channel.name}`;
  $('messageCounter').textContent = `${formatNumber($('messageInput').value.length)} / 2.000`;
  show('replyBar', Boolean(app.reply));
  $('replyLabel').textContent = app.reply ? `Respondendo a ${app.reply.author.name}: ${app.reply.content.slice(0, 100)}` : '';
  $('messageForm').classList.toggle('is-disabled', !enabled);
}
function sortedMessages() {
  return [...app.messages.values()].sort((a, b) => {
    const timeDifference = new Date(a.created_at) - new Date(b.created_at);
    if (timeDifference) return timeDifference;
    try { return BigInt(a.id) < BigInt(b.id) ? -1 : BigInt(a.id) > BigInt(b.id) ? 1 : 0; } catch { return 0; }
  });
}
function renderMessages() {
  const channel = currentChannel();
  $('messageList').replaceChildren();
  $('channelWelcome').replaceChildren();
  show('chatPlaceholder', false);
  show('loadHistory', app.hasMore && !app.messageLoading);
  if (!channel) return;
  if (!channel.messageable) {
    empty($('messageList'), `Este é um canal de ${channelType(channel.type).toLocaleLowerCase('pt-BR')}`, 'Use as configurações para organizar este canal. Para conversar, selecione um canal de texto.', channelIcon(channel.type));
    return;
  }
  if (app.messageLoading) { empty($('messageList'), 'Carregando a conversa', 'Buscando as mensagens mais recentes…', 'message'); return; }
  if (!app.hasMore) {
    const symbol = node('span', 'welcome-symbol'); symbol.append(icon('hash'));
    $('channelWelcome').append(symbol, node('h2', '', `Bem-vindo a #${channel.name}`), node('p', '', channel.topic || 'Toda boa comunidade começa com uma conversa.'));
  }
  let lastDay = '';
  for (const message of sortedMessages()) {
    const day = date(message.created_at, { day: 'numeric', month: 'long', year: 'numeric' });
    if (day !== lastDay) { $('messageList').append(node('div', 'day-divider', day)); lastDay = day; }
    $('messageList').append(messageRow(message));
  }
  if (!app.messages.size) $('messageList').append(node('p', 'conversation-empty', 'Sem mensagens por aqui ainda. Que tal começar?'));
}
function messageRow(message) {
  const row = node('article', 'message-row'); row.dataset.messageId = message.id;
  row.append(avatar(message.author.name, message.author.avatar, message.author.id));
  const body = node('div', 'message-body');
  const meta = node('div', 'message-meta');
  meta.append(node('strong', 'message-author', message.author.name));
  if (message.author.bot) meta.append(node('span', 'bot-badge', 'BOT'));
  const timestamp = node('time', 'message-time', time(message.created_at)); timestamp.dateTime = message.created_at; timestamp.title = fullDate(message.created_at); meta.append(timestamp);
  if (message.edited_at) { const edited = node('span', 'message-edited', 'editada'); edited.title = fullDate(message.edited_at); meta.append(edited); }
  body.append(meta);
  if (message.reply_to) {
    const original = app.messages.get(message.reply_to);
    const reply = node('div', 'message-reply');
    reply.append(icon('reply'), node('span', '', original ? `${original.author.name}: ${original.content.slice(0, 120)}` : `Resposta à mensagem ${message.reply_to}`));
    body.append(reply);
  }
  body.append(node('div', 'message-content', message.content || (message.attachments.length ? '' : 'Esta mensagem não tem conteúdo de texto disponível para o bot.')));
  if (message.attachments.length) {
    const attachments = node('div', 'message-attachments');
    for (const attachment of message.attachments) {
      const url = safeUrl(attachment.url);
      if (!url) continue;
      const link = node('a', 'attachment-link'); link.href = url; link.target = '_blank'; link.rel = 'noopener noreferrer';
      link.append(icon('file'), node('span', '', attachment.name || 'Anexo'), node('small', '', attachment.size ? `${Math.max(1, Math.round(attachment.size / 1024))} KB` : ''), icon('external'));
      attachments.append(link);
    }
    body.append(attachments);
  }
  row.append(body);
  const actions = node('div', 'message-actions');
  if (currentChannel()?.can_send) actions.append(iconButton('reply', `Responder a ${message.author.name}`, () => { app.reply = message; renderComposer(); $('messageInput').focus(); }));
  actions.append(iconButton('copy', 'Copiar ID da mensagem', () => copyText(message.id, 'ID da mensagem copiado.')));
  if (message.can_delete) actions.append(iconButton('trash', 'Excluir mensagem', () => deleteMessage(message)));
  row.append(actions);
  return row;
}
function scrollToBottom() { requestAnimationFrame(() => { $('messageScroll').scrollTop = $('messageScroll').scrollHeight; }); }
async function loadHistory() {
  if (!app.hasMore || app.historyBusy || !app.channelId) return;
  const id = app.channelId; const sequence = app.channelSequence; const requestRevision = app.messageRevision;
  const first = sortedMessages()[0]; if (!first) return;
  const oldHeight = $('messageScroll').scrollHeight; const oldTop = $('messageScroll').scrollTop;
  app.historyBusy = true; $('loadHistory').disabled = true; $('loadHistory').textContent = 'Carregando…';
  try {
    const data = await api(`/channels/${id}/messages?before=${encodeURIComponent(first.id)}&limit=50`);
    if (id !== app.channelId || sequence !== app.channelSequence) return;
    for (const message of data.messages) {
      if ((app.messageVersions.get(message.id) || 0) <= requestRevision) app.messages.set(message.id, message);
    }
    app.hasMore = data.has_more; renderMessages();
    $('messageScroll').scrollTop = oldTop + $('messageScroll').scrollHeight - oldHeight;
  } catch (error) { toast(error.message, true); }
  finally { app.historyBusy = false; $('loadHistory').disabled = false; $('loadHistory').textContent = 'Carregar anteriores'; }
}
async function sendMessage(event) {
  event.preventDefault();
  const content = $('messageInput').value;
  const channel = currentChannel();
  if (!content.trim() || !channel?.can_send || app.sending) return;
  const id = channel.id; const reply = app.reply?.id; const requestRevision = app.messageRevision;
  app.sending = true; renderComposer();
  try {
    const message = await api(`/channels/${id}/messages`, { method: 'POST', body: { content, ...(reply ? { reply_to: reply } : {}) } });
    if (app.channelId === id) {
      if ((app.messageVersions.get(message.id) || 0) <= requestRevision) app.messages.set(message.id, message);
      $('messageInput').value = ''; app.reply = null;
      renderMessages(); scrollToBottom();
    }
  } catch (error) { toast(error.message, true); }
  finally { app.sending = false; renderComposer(); if (app.channelId === id) $('messageInput').focus(); }
}

async function loadMembers() {
  if (!app.guildId || !app.guild) return;
  const id = app.guildId; const sequence = ++app.memberSequence;
  const query = $('memberSearch').value.trim();
  $('memberResults').textContent = 'Carregando membros…';
  $('unbanMember').disabled = !can('ban_members');
  try {
    const data = await api(`/guilds/${id}/members?q=${encodeURIComponent(query)}&limit=100`);
    if (id !== app.guildId || sequence !== app.memberSequence) return;
    app.members = data.members;
    $('memberResults').textContent = `${formatNumber(data.members.length)} ${data.members.length === 1 ? 'membro exibido' : 'membros exibidos'}${data.total > data.members.length ? ` · ${formatNumber(data.total)} no servidor. Refine a busca para encontrar uma pessoa.` : ''}`;
    $('memberList').replaceChildren();
    show('memberEmpty', !data.members.length);
    if (!data.members.length) empty($('memberEmpty'), 'Nenhum membro encontrado', query ? 'Tente outro nome ou o ID exato da pessoa.' : 'Verifique se o acesso aos membros está habilitado para o bot.', 'users');
    for (const member of data.members) {
      const row = node('div', 'member-row');
      const identity = node('div', 'member-identity'); identity.append(avatar(member.display_name, member.avatar, member.id));
      const names = node('div', 'member-names');
      const title = node('strong', '', member.display_name); if (member.bot) title.append(node('span', 'bot-badge', 'BOT'));
      names.append(title, node('small', '', `@${member.name}`)); identity.append(names); row.append(identity);
      const roleList = node('div', 'member-roles');
      const roles = app.roles.filter((role) => member.role_ids.includes(role.id) && !role.is_default).sort((a, b) => b.position - a.position);
      for (const role of roles.slice(0, 2)) roleList.append(roleTag(role));
      if (roles.length > 2) roleList.append(node('span', 'role-overflow', `+${roles.length - 2}`));
      if (!roles.length) roleList.append(node('span', 'muted', 'Membro'));
      row.append(roleList);
      const joined = node('span', 'member-joined', date(member.joined_at)); joined.title = fullDate(member.joined_at); row.append(joined);
      row.append(iconButton('more', `Gerenciar ${member.display_name}`, () => manageMember(member)));
      $('memberList').append(row);
    }
  } catch (error) {
    if (id !== app.guildId || sequence !== app.memberSequence) return;
    $('memberResults').textContent = '';
    empty($('memberList'), 'Não foi possível carregar os membros', error.message, 'alert');
  }
}
function roleTag(role) {
  const chip = node('span', 'role-tag', role.name);
  if (role.admin) chip.classList.add('role-admin');
  return chip;
}
async function loadActivity() {
  const sequence = (app.activitySequence || 0) + 1; app.activitySequence = sequence;
  try {
    const data = await api('/activity');
    if (sequence !== app.activitySequence) return;
    $('activityList').replaceChildren();
    if (!data.items.length) { empty($('activityList'), 'Seu histórico começa aqui', 'As ações realizadas pelo painel aparecem neste espaço durante a sessão.', 'activity'); return; }
    for (const item of data.items) {
      const row = node('article', 'activity-item');
      const symbol = node('span', `activity-icon ${item.kind === 'moderation' ? 'activity-moderation' : ''}`);
      symbol.append(icon(item.kind === 'message' ? 'message' : item.kind === 'moderation' ? 'shield' : item.kind === 'channel' ? 'layers' : 'activity'));
      const copy = node('div', 'activity-copy');
      const timestamp = node('time', '', `${date(item.created_at)} às ${time(item.created_at)}`); timestamp.dateTime = item.created_at;
      copy.append(node('strong', '', item.title), node('p', '', item.detail), timestamp);
      row.append(symbol, copy); $('activityList').append(row);
    }
  } catch (error) { if (sequence === app.activitySequence) empty($('activityList'), 'Atividade indisponível', error.message, 'alert'); }
}

function field(name, label, { type = 'text', value = '', placeholder = '', required = false, maxLength, min, max, hint = '', options } = {}) {
  const wrapper = node('label', 'form-field');
  wrapper.append(node('span', '', label));
  let input;
  if (options) {
    input = node('select');
    for (const option of options) { const item = node('option', '', option.label); item.value = option.value; item.disabled = Boolean(option.disabled); input.append(item); }
  } else if (type === 'textarea') { input = node('textarea'); input.rows = 3; }
  else { input = node('input'); input.type = type; }
  input.name = name; input.id = `field-${name}`; input.value = value; input.required = required;
  if (placeholder) input.placeholder = placeholder;
  if (maxLength !== undefined) input.maxLength = maxLength;
  if (min !== undefined) input.min = min;
  if (max !== undefined) input.max = max;
  wrapper.append(input);
  if (hint) wrapper.append(node('small', '', hint));
  return { wrapper, input };
}
function confirmationField(label) {
  const wrapper = node('label', 'checkbox-field confirmation-field');
  const input = node('input'); input.type = 'checkbox'; input.name = 'confirmation'; input.required = true;
  wrapper.append(input, node('span', '', label));
  return wrapper;
}
function openAction({ title, description = '', eyebrow = 'GERENCIAR SERVIDOR', submit = 'Salvar alterações', danger = false, build, onSubmit }) {
  if (app.actionBusy) return;
  $('actionTitle').textContent = title; $('actionDescription').textContent = description; $('actionEyebrow').textContent = eyebrow;
  $('actionFields').replaceChildren();
  $('actionSubmit').textContent = submit;
  $('actionSubmit').className = `button ${danger ? 'button-danger' : 'button-primary'}`;
  $('actionSubmit').disabled = false;
  show('actionSubmit', true); show('actionError', false);
  app.actionSubmit = onSubmit;
  if (build) build($('actionFields'));
  if (!$('actionDialog').open) $('actionDialog').showModal();
  else ($('actionFields').querySelector('input, select, textarea, button') || $('cancelAction')).focus();
}
async function submitAction(event) {
  event.preventDefault();
  if (app.actionBusy || !app.actionSubmit) return;
  if (!$('actionForm').reportValidity()) return;
  app.actionBusy = true; $('actionSubmit').disabled = true; $('cancelAction').disabled = true; $('closeAction').disabled = true;
  const label = $('actionSubmit').textContent; $('actionSubmit').textContent = 'Aplicando…'; show('actionError', false);
  try {
    await app.actionSubmit(new FormData($('actionForm')));
    $('actionDialog').close();
  } catch (error) { $('actionError').textContent = error.message; show('actionError'); }
  finally { app.actionBusy = false; $('actionSubmit').disabled = false; $('cancelAction').disabled = false; $('closeAction').disabled = false; $('actionSubmit').textContent = label; }
}
function targetCard(name, id, url, label = 'ID') {
  const card = node('div', 'target-card'); const copy = node('div');
  copy.append(node('strong', '', name), node('small', '', `${label}: ${id}`));
  card.append(avatar(name, url, id), copy); return card;
}
function deleteMessage(message) {
  const channelId = message.channel_id;
  openAction({ title: 'Excluir esta mensagem?', description: 'A mensagem será removida do Discord. Esta ação não pode ser desfeita.', eyebrow: 'EXCLUIR MENSAGEM', submit: 'Excluir mensagem', danger: true,
    build: (container) => { container.append(targetCard(message.author.name, message.id, message.author.avatar, 'Mensagem'), node('blockquote', 'message-preview', message.content || 'Mensagem com anexo')); },
    onSubmit: async () => {
      await api(`/channels/${channelId}/messages/${message.id}`, { method: 'DELETE', body: { confirmed: true } });
      if (app.channelId === channelId) { app.messages.delete(message.id); app.messageVersions.set(message.id, ++app.messageRevision); renderMessages(); }
      toast('Mensagem excluída.');
    },
  });
}
function purgeMessages() {
  const channel = currentChannel(); if (!channel) return;
  openAction({ title: 'Limpar mensagens', description: `Remova mensagens recentes de #${channel.name}. Revise a quantidade: essa ação não pode ser desfeita.`, eyebrow: 'MODERAÇÃO DO CANAL', submit: 'Limpar mensagens', danger: true,
    build: (container) => {
      container.append(targetCard(`#${channel.name}`, channel.id, null, 'Canal'));
      container.append(field('count', 'Quantidade de mensagens', { type: 'number', value: '10', min: 1, max: 100, required: true, hint: 'Entre 1 e 100 mensagens recentes.' }).wrapper);
      container.append(confirmationField('Confirmo a exclusão das mensagens deste canal.'));
    },
    onSubmit: async (data) => {
      const result = await api(`/channels/${channel.id}/purge`, { method: 'POST', body: { count: Number(data.get('count')), confirmed: true } });
      if (app.channelId === channel.id) await selectChannel(channel.id);
      toast(`${formatNumber(result.deleted)} mensagens excluídas.`);
    },
  });
}
function createChannel() {
  const guild = app.guild; if (!guild || !can('manage_channels')) return;
  openAction({ title: 'Um novo espaço para conversar', description: `Crie um canal em ${guild.name}. As permissões são herdadas da categoria, quando selecionada.`, eyebrow: 'CRIAR CANAL', submit: 'Criar canal',
    build: (container) => {
      container.append(field('name', 'Nome do canal', { required: true, maxLength: 100, placeholder: 'ex.: boas-vindas' }).wrapper);
      const kind = field('type', 'Tipo de canal', { value: 'text', options: [{ value: 'text', label: 'Texto — mensagens e conversas' }, { value: 'voice', label: 'Voz — conversas por áudio' }, { value: 'category', label: 'Categoria — organizar canais' }] });
      const category = field('category_id', 'Categoria', { options: [{ value: '', label: 'Sem categoria' }, ...app.channels.filter((channel) => channel.type === 'category').map((channel) => ({ value: channel.id, label: channel.name }))] });
      kind.input.addEventListener('change', () => { category.wrapper.hidden = kind.input.value === 'category'; category.input.disabled = kind.input.value === 'category'; });
      container.append(kind.wrapper, category.wrapper);
    },
    onSubmit: async (data) => {
      const channel = await api(`/guilds/${guild.id}/channels`, { method: 'POST', body: { name: data.get('name'), type: data.get('type'), category_id: data.get('category_id') || null } });
      if (app.guildId === guild.id) { await selectGuild(guild.id, { preserve: true }); if (channel.type !== 'category') await selectChannel(channel.id); }
      refreshState().catch(() => {});
      toast(`Canal ${channel.name} criado.`);
    },
  });
}
function editChannel(channel = currentChannel()) {
  if (!channel?.can_manage) return;
  openAction({ title: 'Configurações do canal', description: `${channel.name} · ID ${channel.id}`, eyebrow: channelType(channel.type).toLocaleUpperCase('pt-BR'),
    build: (container) => {
      container.append(field('name', 'Nome', { value: channel.name, required: true, maxLength: 100 }).wrapper);
      if (['text', 'forum'].includes(channel.type)) container.append(field('topic', 'Assunto do canal', { type: 'textarea', value: channel.topic || '', maxLength: channel.type === 'forum' ? 4096 : 1024, placeholder: 'Sobre o que a comunidade conversa aqui?' }).wrapper);
      if (['text', 'thread', 'forum'].includes(channel.type)) container.append(field('slowmode_delay', 'Modo lento (segundos)', { type: 'number', value: String(channel.slowmode_delay || 0), min: 0, max: 21600, required: true, hint: '0 desativa o intervalo. Máximo de 21.600 segundos (6 horas).' }).wrapper);
      container.append(button('Excluir este canal', 'text-button danger-text delete-channel-button', () => deleteChannel(channel), 'trash'));
    },
    onSubmit: async (data) => {
      const changes = { name: data.get('name') };
      if (data.has('topic')) changes.topic = data.get('topic');
      if (data.has('slowmode_delay')) changes.slowmode_delay = Number(data.get('slowmode_delay'));
      await api(`/channels/${channel.id}`, { method: 'PATCH', body: changes });
      if (app.guildId === channel.guild_id) await selectGuild(channel.guild_id, { preserve: true });
      toast('Configurações do canal atualizadas.');
    },
  });
}
function deleteChannel(channel) {
  openAction({ title: `Excluir ${channel.type === 'category' ? 'categoria' : 'canal'}?`, description: channel.type === 'category' ? 'A categoria será excluída. Os canais dentro dela permanecem no servidor, sem essa categoria.' : 'O canal e seu histórico de mensagens serão removidos do Discord. Esta ação não pode ser desfeita.', eyebrow: 'EXCLUIR CANAL', submit: 'Excluir definitivamente', danger: true,
    build: (container) => { container.append(targetCard(channel.name, channel.id, null, 'Canal'), confirmationField(`Confirmo a exclusão de ${channel.name}.`)); },
    onSubmit: async () => {
      await api(`/channels/${channel.id}`, { method: 'DELETE', body: { confirmed: true } });
      if (app.guildId === channel.guild_id) await selectGuild(channel.guild_id, { preserve: true });
      refreshState().catch(() => {});
      toast(`Canal ${channel.name} excluído.`);
    },
  });
}
function manageMember(member) {
  const guildId = app.guildId;
  const choices = [];
  if (member.manageable && can('moderate_members')) choices.push({ value: 'timeout', label: 'Silenciar temporariamente' });
  if (member.manageable && can('manage_nicknames')) choices.push({ value: 'nickname', label: 'Alterar apelido' });
  if (member.manageable && can('manage_roles')) choices.push({ value: 'add_role', label: 'Adicionar cargo' }, { value: 'remove_role', label: 'Remover cargo' });
  if (member.manageable && can('kick_members')) choices.push({ value: 'kick', label: 'Expulsar do servidor' });
  if (member.manageable && can('ban_members')) choices.push({ value: 'ban', label: 'Banir do servidor' });
  openAction({ title: 'Gerenciar membro', description: member.manageable ? 'Escolha uma ação. As alterações serão aplicadas pelo bot neste servidor.' : 'Este membro está acima do bot na hierarquia, é o proprietário ou não pode ser gerenciado pelo bot.', eyebrow: 'MEMBRO DO SERVIDOR', submit: 'Aplicar ação',
    build: (container) => {
      container.append(targetCard(member.display_name, member.id, member.avatar));
      const info = node('div', 'member-dialog-summary');
      info.append(node('span', '', `Entrou em ${date(member.joined_at, { day: 'numeric', month: 'long', year: 'numeric' })}`));
      if (member.timeout_until && new Date(member.timeout_until) > new Date()) info.append(node('span', 'timeout-label', `Silenciado até ${fullDate(member.timeout_until)}`));
      container.append(info);
      const roles = node('div', 'member-role-list');
      for (const role of app.roles.filter((role) => member.role_ids.includes(role.id) && !role.is_default)) roles.append(roleTag(role));
      container.append(roles);
      if (!choices.length) {
        container.append(node('p', 'dialog-footnote', 'Nenhuma ação disponível com as permissões atuais do bot.'));
        show('actionSubmit', false);
        return;
      }
      const action = field('action', 'Ação', { value: choices[0].value, options: choices });
      const parameters = node('div', 'action-parameters');
      container.append(action.wrapper, parameters);
      function renderParameters() {
        parameters.replaceChildren();
        $('actionSubmit').disabled = false;
        const destructive = ['kick', 'ban'].includes(action.input.value);
        $('actionSubmit').className = `button ${destructive ? 'button-danger' : 'button-primary'}`;
        $('actionSubmit').textContent = ({ timeout: 'Aplicar silêncio', nickname: 'Salvar apelido', add_role: 'Adicionar cargo', remove_role: 'Remover cargo', kick: 'Expulsar membro', ban: 'Banir membro' })[action.input.value];
        if (action.input.value === 'timeout') parameters.append(field('minutes', 'Duração em minutos', { type: 'number', value: '10', min: 0, max: 40320, required: true, hint: '0 remove o silêncio. Máximo de 40.320 minutos (28 dias).' }).wrapper);
        if (action.input.value === 'nickname') parameters.append(field('nickname', 'Apelido no servidor', { value: member.display_name, maxLength: 32, hint: 'Deixe em branco para remover o apelido.' }).wrapper);
        if (['add_role', 'remove_role'].includes(action.input.value)) {
          const adding = action.input.value === 'add_role';
          const available = app.roles.filter((role) => role.assignable && !role.is_default && !role.managed && (adding ? !member.role_ids.includes(role.id) : member.role_ids.includes(role.id)));
          parameters.append(field('role_id', 'Cargo', { required: true, value: available[0]?.id || '', options: available.length ? available.map((role) => ({ value: role.id, label: role.name })) : [{ value: '', label: 'Nenhum cargo disponível' }], hint: 'Apenas cargos que o bot tem permissão para gerenciar.' }).wrapper);
          $('actionSubmit').disabled = !available.length;
        }
        parameters.append(field('reason', 'Motivo (opcional)', { type: 'textarea', maxLength: 512, placeholder: 'Um contexto para o registro de auditoria.' }).wrapper);
        if (action.input.value === 'ban') parameters.append(node('p', 'dialog-footnote', 'As mensagens anteriores deste membro serão preservadas.'));
        if (destructive) parameters.append(confirmationField(`Confirmo ${action.input.value === 'ban' ? 'o banimento' : 'a expulsão'} de ${member.display_name} (ID ${member.id}).`));
      }
      action.input.addEventListener('change', renderParameters);
      renderParameters();
    },
    onSubmit: async (data) => {
      const body = { action: data.get('action'), reason: data.get('reason') || '', confirmed: true };
      if (data.has('minutes')) body.minutes = Number(data.get('minutes'));
      if (data.has('nickname')) body.nickname = data.get('nickname');
      if (data.has('role_id')) body.role_id = data.get('role_id');
      await api(`/guilds/${guildId}/members/${member.id}/action`, { method: 'POST', body });
      if (app.guildId === guildId) { await loadMembers(); await selectGuild(guildId, { preserve: true }); }
      refreshState().catch(() => {});
      toast('Ação aplicada ao membro.');
    },
  });
}
function unbanMember() {
  const guild = app.guild; if (!guild) return;
  openAction({ title: 'Remover um banimento', description: `Informe o ID exato do usuário banido de ${guild.name}. Isso permite que ele volte a entrar com um convite.`, eyebrow: 'MODERAÇÃO DE MEMBROS', submit: 'Remover banimento',
    build: (container) => {
      const id = field('member_id', 'ID do usuário', { required: true, maxLength: 20, placeholder: 'Ex.: 123456789012345678' });
      id.input.inputMode = 'numeric'; id.input.pattern = '[1-9][0-9]{0,19}';
      container.append(id.wrapper, field('reason', 'Motivo (opcional)', { type: 'textarea', maxLength: 512 }).wrapper, confirmationField('Confirmo a remoção do banimento deste ID.'));
    },
    onSubmit: async (data) => {
      await api(`/guilds/${guild.id}/members/${data.get('member_id')}/action`, { method: 'POST', body: { action: 'unban', reason: data.get('reason') || '', confirmed: true } });
      toast('Banimento removido.');
    },
  });
}

function updateConnectionDialog() {
  const state = app.state;
  if (!state) return;
  const description = state.mode === 'demo' ? 'Você está explorando dados de demonstração. Conecte seu bot para trabalhar com seus servidores do Discord.' : 'Use o token de um bot do Discord para acessar os servidores em que ele participa.';
  $('connectionDescription').textContent = description;
  show('dialogConnectionStatus', Boolean(state.bot));
  $('dialogConnectionStatus').textContent = state.bot ? `${state.mode === 'demo' ? 'Demonstração' : 'Bot atual'}: ${state.bot.name}` : '';
  $('connectSubmit').disabled = state.status === 'connecting' || Boolean(app.connectionBusy);
  if (!state.has_saved_token) { $('useSavedToken').checked = false; $('botToken').disabled = false; }
}
function openConnection() {
  if (!app.authenticated) return;
  toggleNavigation(false);
  show('connectionError', false);
  updateConnectionDialog();
  if (!$('connectionDialog').open) $('connectionDialog').showModal();
}
function connectionBusy(busy) {
  app.connectionBusy = busy;
  for (const id of ['connectSubmit', 'dialogDemo', 'disconnectBot', 'forgetToken', 'setupDemo', 'setupConnect']) $(id).disabled = busy;
}
async function connectBot(event) {
  event.preventDefault();
  if (app.connectionBusy) return;
  const token = $('botToken').value.trim(); const useSaved = $('useSavedToken').checked;
  if (!token && !useSaved) { $('connectionError').textContent = 'Cole um token de bot ou selecione o token salvo.'; show('connectionError'); $('botToken').focus(); return; }
  connectionBusy(true); show('connectionError', false);
  try {
    const state = await api('/connect', { method: 'POST', body: { token, use_saved: useSaved, save_token: $('saveToken').checked } });
    applyState(state);
    $('connectionDialog').close();
    toast('Conexão iniciada. Aguarde o bot ficar pronto.');
  } catch (error) { $('connectionError').textContent = error.message; show('connectionError'); }
  finally { $('botToken').value = ''; connectionBusy(false); updateConnectionDialog(); }
}
async function startDemo() {
  if (app.connectionBusy || !app.authenticated) return;
  connectionBusy(true);
  try {
    const state = await api('/demo', { method: 'POST', body: {} });
    applyState(state);
    if (app.guildId) await selectGuild(app.guildId);
    $('connectionDialog').close();
    toast('Demonstração pronta. Experimente o painel.');
  } catch (error) { toast(error.message, true); }
  finally { connectionBusy(false); }
}
async function disconnectBot() {
  if (app.connectionBusy) return;
  connectionBusy(true);
  try { applyState(await api('/disconnect', { method: 'POST', body: {} })); $('connectionDialog').close(); toast('Bot desconectado.'); }
  catch (error) { toast(error.message, true); }
  finally { connectionBusy(false); }
}
async function forgetToken() {
  if (app.connectionBusy) return;
  connectionBusy(true);
  try { await api('/token/forget', { method: 'POST', body: {} }); await refreshState(); $('useSavedToken').checked = false; $('botToken').disabled = false; toast('Token salvo removido deste computador.'); }
  catch (error) { $('connectionError').textContent = error.message; show('connectionError'); }
  finally { connectionBusy(false); }
}
async function copyText(value, success = 'ID copiado.') {
  try { await navigator.clipboard.writeText(value); toast(success); }
  catch { toast(`Não foi possível copiar automaticamente. ID: ${value}`, true); }
}
function toggleNavigation(open) {
  document.body.classList.toggle('nav-open', open);
  $('openNavigation').setAttribute('aria-expanded', String(open));
  $('mobileBackdrop').hidden = !open;
  if (open && matchMedia('(max-width: 900px)').matches) $('closeNavigation').focus();
}
function scheduleGuildRefresh(guildId) {
  if (guildId !== app.guildId) { refreshState().catch(() => {}); return; }
  clearTimeout(app.refreshTimer);
  app.refreshTimer = setTimeout(() => {
    if (guildId === app.guildId) selectGuild(guildId, { preserve: true });
    refreshState().catch(() => {});
  }, 200);
}
async function resynchronize() {
  try {
    await refreshState();
    const guildId = app.guildId; const channelId = app.channelId;
    if (guildId && ready()) {
      await selectGuild(guildId, { preserve: true });
      if (app.guildId === guildId && app.channelId === channelId && channelId) await selectChannel(channelId, { closeNav: false, preserveScroll: true });
    }
    if (app.tab === 'activity') loadActivity();
  } catch (error) { toast(error.message, true); }
}
function startEvents() {
  if (app.stream) app.stream.close();
  const stream = new EventSource('/api/events'); app.stream = stream;
  stream.onopen = () => {
    const recovering = app.streamFailed;
    app.streamReady = true; app.streamFailed = false; renderNotice();
    if (recovering) resynchronize(); else refreshState().catch(() => {});
  };
  stream.onerror = () => { app.streamFailed = true; renderNotice(); };
  stream.onmessage = (incoming) => {
    let event;
    try { event = JSON.parse(incoming.data); } catch { return; }
    if (!event || typeof event !== 'object') return;
    switch (event.type) {
      case 'state':
        ++app.stateSequence;
        applyState(event.data);
        break;
      case 'message': {
        const message = event.data;
        if (message.channel_id !== app.channelId) break;
        const scroll = $('messageScroll'); const nearBottom = scroll.scrollHeight - scroll.scrollTop - scroll.clientHeight < 130;
        const previousTop = scroll.scrollTop;
        app.messageVersions.set(message.id, ++app.messageRevision);
        app.messages.set(message.id, message); renderMessages();
        if (nearBottom) scrollToBottom(); else scroll.scrollTop = previousTop;
        break;
      }
      case 'message_delete':
        if (event.data.channel_id === app.channelId) {
          app.messageVersions.set(event.data.id, ++app.messageRevision);
          app.messages.delete(event.data.id);
          if (app.reply?.id === event.data.id) { app.reply = null; renderComposer(); }
          const previousTop = $('messageScroll').scrollTop; renderMessages(); $('messageScroll').scrollTop = previousTop;
        }
        break;
      case 'invalidate': scheduleGuildRefresh(event.data.guild_id); break;
      case 'activity': if (app.tab === 'activity') loadActivity(); break;
      case 'resync': resynchronize(); break;
      default: break;
    }
  };
}
async function initialize() {
  for (const item of document.querySelectorAll('[data-icon]')) item.replaceChildren(icon(item.dataset.icon));
  for (const [id, symbol] of Object.entries({ railConnect: 'plus', closeNavigation: 'close', createChannel: 'plus', channelSettings: 'settings', openNavigation: 'menu', closeConnection: 'close', closeAction: 'close', cancelReply: 'close', sendMessage: 'send', refreshActivity: 'refresh', serverCheck: 'check' })) $(id).replaceChildren(icon(symbol));
  $('headingIcon').replaceChildren(icon('command'));
  $('railConnect').addEventListener('click', openConnection);
  $('homeButton').addEventListener('click', () => { if (app.guild) setTab('chat'); else openConnection(); });
  for (const id of ['connectionButton', 'botProfile', 'setupConnect']) $(id).addEventListener('click', openConnection);
  $('closeConnection').addEventListener('click', () => $('connectionDialog').close());
  $('connectionDialog').addEventListener('close', () => { $('botToken').value = ''; });
  $('connectForm').addEventListener('submit', connectBot);
  $('useSavedToken').addEventListener('change', () => { $('botToken').disabled = $('useSavedToken').checked; if ($('useSavedToken').checked) $('botToken').value = ''; });
  $('setupDemo').addEventListener('click', startDemo); $('dialogDemo').addEventListener('click', startDemo);
  $('disconnectBot').addEventListener('click', disconnectBot); $('forgetToken').addEventListener('click', forgetToken);
  $('openNavigation').addEventListener('click', () => toggleNavigation(true));
  $('closeNavigation').addEventListener('click', () => toggleNavigation(false));
  $('mobileBackdrop').addEventListener('click', () => toggleNavigation(false));
  $('channelSearch').addEventListener('input', renderChannels);
  $('messageForm').addEventListener('submit', sendMessage);
  $('messageInput').addEventListener('input', renderComposer);
  $('messageInput').addEventListener('keydown', (event) => { if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); $('messageForm').requestSubmit(); } });
  $('cancelReply').addEventListener('click', () => { app.reply = null; renderComposer(); });
  $('loadHistory').addEventListener('click', loadHistory);
  $('copyChannelId').addEventListener('click', () => app.channelId && copyText(app.channelId, 'ID do canal copiado.'));
  $('purgeMessages').addEventListener('click', purgeMessages);
  $('channelSettings').addEventListener('click', () => editChannel());
  $('createChannel').addEventListener('click', createChannel); $('quickChannel').addEventListener('click', createChannel);
  $('quickMembers').addEventListener('click', () => setTab('members'));
  $('unbanMember').addEventListener('click', unbanMember);
  $('memberSearch').addEventListener('input', () => { clearTimeout(app.searchTimer); ++app.memberSequence; app.searchTimer = setTimeout(loadMembers, 220); });
  $('refreshActivity').addEventListener('click', loadActivity);
  const tabs = [...document.querySelectorAll('[data-tab]')];
  for (const tab of tabs) {
    tab.addEventListener('click', () => setTab(tab.dataset.tab));
    tab.addEventListener('keydown', (event) => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const index = tabs.indexOf(tab);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus(); setTab(tabs[next].dataset.tab);
    });
  }
  $('actionForm').addEventListener('submit', submitAction);
  for (const id of ['closeAction', 'cancelAction']) $(id).addEventListener('click', () => { if (!app.actionBusy) $('actionDialog').close(); });
  $('actionDialog').addEventListener('cancel', (event) => { if (app.actionBusy) event.preventDefault(); });
  $('actionDialog').addEventListener('close', () => { if (!$('actionDialog').open && !app.actionBusy) app.actionSubmit = null; });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !$('actionDialog').open && !$('connectionDialog').open) toggleNavigation(false);
    if (event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !$('actionDialog').open && !$('connectionDialog').open && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement.tagName)) {
      event.preventDefault(); if (matchMedia('(max-width: 900px)').matches) toggleNavigation(true); $('channelSearch').focus();
    }
  });
  window.addEventListener('beforeunload', () => app.stream?.close());
  let desktopIntro = null;
  try {
    const fragment = new URLSearchParams(location.hash.slice(1));
    if (fragment.get('desktop') === '1') {
      document.body.classList.add('desktop-client');
      desktopIntro = window.PanelDesktopIntro.prepare(fragment.get('intro') !== '0');
    }
    const key = fragment.get('session');
    if (key) {
      history.replaceState(null, '', location.pathname + location.search);
      const session = await api('/session', { method: 'POST', body: { key } });
      app.csrf = session.csrf;
    } else { app.csrf = (await api('/session')).csrf; }
    app.authenticated = true;
    desktopIntro?.play();
    await refreshState();
    desktopIntro?.ready();
    startEvents();
  } catch (error) {
    desktopIntro?.close();
    $('connectionLabel').textContent = 'Acesso necessário';
    $('setupTitle').textContent = 'Abra sua central pelo link local';
    $('setupDescription').textContent = `Use o endereço completo exibido ao iniciar o painel no seu computador. ${error.message}`;
    $('setupConnect').disabled = true; $('setupDemo').disabled = true; $('connectionButton').disabled = true;
    $('botStatus').textContent = 'Sessão não autenticada';
  }
}
initialize();
