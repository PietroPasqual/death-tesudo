import { defaultEngines, defaultTheme, newItem, slugify, uid, type HubSnapshot, type Item, type ViewMode } from './model';

type TileSeed = [title: string, url: string, extra?: Partial<Item>];
type Seed = { name: string; view: ViewMode; groups: [string, TileSeed[]][] };

const link = (label: string, url: string) => ({ id: `${label}-${url}`, label, url });

export const TEMPLATES: Record<string, { label: string; description: string; seeds: Seed[] }> = {
  dev: {
    label: 'Desenvolvimento',
    description: 'GitHub, documentação e ambientes de deploy',
    seeds: [{ name: 'Dev', view: 'bento', groups: [
      ['Código', [
        ['GitHub', 'https://github.com/', { size: '2x1', isDockPinned: true, subLinks: [link('PRs', 'https://github.com/pulls'), link('Issues', 'https://github.com/issues')] }],
        ['MDN', 'https://developer.mozilla.org/', { tags: ['docs'] }],
        ['Stack Overflow', 'https://stackoverflow.com/'],
        ['npm', 'https://www.npmjs.com/'],
      ]],
      ['Deploy', [
        ['Vercel', 'https://vercel.com/dashboard'],
        ['Cloudflare', 'https://dash.cloudflare.com/'],
        ['App local', 'http://localhost:3000/', { environments: [link('Prod', 'https://example.com/'), link('Staging', 'https://staging.example.com/'), link('Localhost', 'http://localhost:3000/')] }],
      ]],
    ] }],
  },
  study: {
    label: 'Estudo',
    description: 'Pesquisa, notas e vídeo',
    seeds: [{ name: 'Estudo', view: 'columns', groups: [
      ['Pesquisa', [['Wikipédia', 'https://pt.wikipedia.org/'], ['Google', 'https://www.google.com/'], ['YouTube', 'https://www.youtube.com/', { isDockPinned: true }]]],
      ['Organização', [['Google Drive', 'https://drive.google.com/'], ['Notion', 'https://www.notion.so/'], ['Agenda', 'https://calendar.google.com/']]],
    ] }],
  },
  personal: {
    label: 'Pessoal',
    description: 'E-mail, música e conversas',
    seeds: [{ name: 'Pessoal', view: 'bento', groups: [
      ['Diário', [['Gmail', 'https://mail.google.com/', { isDockPinned: true }], ['WhatsApp', 'https://web.whatsapp.com/'], ['Spotify', 'https://open.spotify.com/', { size: '2x1' }]]],
    ] }],
  },
};

export function buildSnapshot(templateIds: string[]): HubSnapshot {
  const snapshot: HubSnapshot = {
    settings: {
      id: 'singleton', globalTheme: defaultTheme(), defaultWorkspaceId: '', checklist: [], timezones: ['America/Sao_Paulo', 'UTC'],
      behavior: { trackFrecency: true, openInNewTab: true, backupReminderDays: 14 },
    },
    workspaces: [], groups: [], items: [], inboxItems: [], scratchpads: [], searchEngines: defaultEngines(), assets: [],
  };
  const seeds = templateIds.flatMap((id) => TEMPLATES[id]?.seeds ?? []);
  if (!seeds.length) seeds.push({ name: 'Início', view: 'bento', groups: [['Favoritos', []]] });

  seeds.forEach((seed, w) => {
    const workspaceId = uid();
    snapshot.workspaces.push({ id: workspaceId, name: seed.name, slug: slugify(seed.name), sortOrder: w, viewMode: seed.view });
    seed.groups.forEach(([name, tiles], g) => {
      const groupId = uid();
      snapshot.groups.push({ id: groupId, workspaceId, name, sortOrder: g, isCollapsed: false, isRoutine: false });
      tiles.forEach(([title, url, extra], i) => {
        snapshot.items.push(newItem({ ...extra, workspaceId, groupId, title, url, sortOrder: i }));
      });
    });
  });
  snapshot.settings.defaultWorkspaceId = snapshot.workspaces[0]!.id;
  return snapshot;
}
