import { Command } from 'cmdk';
import { Fragment, useEffect, useMemo, useState } from 'react';
import { Modal } from '../../components/ui';
import { ActionIcon, CalcIcon, GuideIcon, LinkIcon, NoteIcon, SearchIcon } from '../../components/ui/icons';
import { focusTab, listTabs, searchBookmarks, type Tab } from '../../lib/extension';
import { calculate, formatResult } from '../../lib/math-parser';
import { openUrl } from '../../lib/open';
import { buildDocs, search, type Doc, fold } from '../../lib/search';
import { apply, setDialog, setWorkspace, toast, toggleEditing, useHub } from '../../state/store';
import { exportBackup } from '../import-export/backup';
import { openItem } from '../grid/actions';
import { PRESETS } from '../theming/apply';
import { TileIcon } from '../theming/TileIcon';

interface Entry { key: string; label: string; detail: string; run: () => void; doc?: Doc; icon?: keyof typeof ICONS; group?: string }

const ICONS = { workspace: GuideIcon, note: NoteIcon, inbox: LinkIcon, link: LinkIcon, search: SearchIcon, action: ActionIcon, calc: CalcIcon };
const EntryIcon = ({ kind = 'link' }: { kind?: string }) => {
  const Icon = ICONS[kind as keyof typeof ICONS] ?? LinkIcon;
  return <Icon size={20} />;
};

/** O que alguém digita quando quer mudar a cara do hub. */
const LOOK_WORDS = ['personalizar', 'aparencia', 'visual', 'cores', 'tema', 'temas', 'enfeites', 'adesivos', 'nicho', 'estampa', 'surpreenda', 'sortear'];

export default function Palette() {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState('');
  const [tabs, setTabs] = useState<Tab[]>([]);
  const [bookmarks, setBookmarks] = useState<{ id: string; title: string; url?: string }[]>([]);
  const docs = useMemo(() => buildDocs(snapshot), [snapshot]);
  const close = () => setDialog(null);

  useEffect(() => { void listTabs().then(setTabs); }, []);
  useEffect(() => { void searchBookmarks(query).then(setBookmarks); }, [query]);
  useEffect(() => setSelected(''), [query]);

  const open = (url: string) => {
    if (!openUrl(url, snapshot.settings.behavior.openInNewTab)) toast('O navegador bloqueou a abertura. Permita pop-ups para este site.');
  };

  const actions: [string, () => void][] = [
    ['novo app', () => setDialog({ type: 'item' })],
    ['editar (liga/desliga modo de edição)', () => { toggleEditing(); close(); }],
    ['exportar backup', () => { void exportBackup({ includeAssets: true, password: '' }); close(); }],
    ['tema: próximo preset', () => {
      apply((s) => {
        const at = PRESETS.findIndex((p) => p.id === s.settings.globalTheme.preset);
        return { ...s, settings: { ...s.settings, globalTheme: { ...s.settings.globalTheme, preset: PRESETS[(at + 1) % PRESETS.length]!.id, base: '' } } };
      });
    }],
    ['personalizar o visual', () => setDialog({ type: 'look' })],
    ['widgets (notas, inbox, pomodoro)', () => setDialog({ type: 'widgets' })],
    ['configurações', () => setDialog({ type: 'settings' })],
  ];

  const fromDoc = (d: Doc, group?: string): Entry => ({
    key: d.key, label: d.label, detail: d.detail, doc: d, group,
    run: () => {
      if (d.kind === 'workspace') setWorkspace(d.workspaceId!);
      else if (d.kind === 'note') return setDialog({ type: 'widgets', focus: 'notes' });
      else if (d.itemId) openItem(snapshot.items.find((i) => i.id === d.itemId)!, d.kind === 'app' ? undefined : d.url);
      else open(d.url!);
      close();
    },
  });
  const tabEntries = (list: Tab[], group?: string) => list.slice(0, 8).map((t): Entry => ({ key: `tab-${t.id}`, label: t.title || t.url || 'Aba', detail: 'aba aberta', group, run: () => { void focusTab(t); close(); } }));

  const look: Entry = { key: 'visual', icon: 'action', label: 'Personalizar o visual', detail: '', run: () => setDialog({ type: 'look' }) };

  let entries: Entry[];
  if (query.startsWith('=')) {
    const result = calculate(query.slice(1));
    entries = result === null ? [] : [{
      key: 'calc', icon: 'calc', label: formatResult(result), detail: 'Enter copia',
      run: () => { void navigator.clipboard?.writeText(formatResult(result)).then(() => toast('Resultado copiado'), () => toast('Não foi possível copiar')); close(); },
    }];
  } else if (query.startsWith('!')) {
    const [, prefix = '', term = ''] = /^!(\S*)\s*(.*)$/.exec(query) ?? [];
    entries = snapshot.searchEngines
      .filter((e) => (term ? e.prefix === prefix : e.prefix.startsWith(prefix)))
      .map((e) => ({
        key: e.id, icon: 'search', label: term ? `${e.name}: ${term}` : e.name, detail: `!${e.prefix}`,
        run: () => { if (!term) return setQuery(`!${e.prefix} `); open(e.template.replace('{q}', encodeURIComponent(term))); close(); },
      }));
  } else if (query.startsWith('>')) {
    const q = query.slice(1).trim().toLowerCase();
    entries = actions.filter(([name]) => name.includes(q)).map(([name, run]) => ({ key: name, label: name[0]!.toUpperCase() + name.slice(1), detail: 'ação', icon: 'action' as const, run }));
  } else if (!query.trim()) {
    // Antes de digitar: o que se usou por último e o que dá para fazer.
    const apps = docs.filter((d) => d.kind === 'app');
    const recent = snapshot.settings.behavior.trackFrecency ? apps.filter((d) => d.last).sort((a, b) => b.last - a.last).slice(0, 5) : [];
    const top = recent.length ? recent : apps.slice(0, 5);
    entries = [
      ...top.map((d) => fromDoc(d, recent.length ? 'Usados por último' : 'Apps')),
      { key: 'novo', icon: 'action', label: 'Novo app', detail: '', group: 'Ações', run: () => setDialog({ type: 'item' }) },
      { key: 'notas', icon: 'note', label: 'Abrir notas', detail: '', group: 'Ações', run: () => setDialog({ type: 'widgets', focus: 'notes' }) },
      { ...look, group: 'Ações' },
      { key: 'edicao', icon: 'action', label: 'Organizar gavetas', detail: '', group: 'Ações', run: () => { toggleEditing(); close(); } },
      ...tabEntries(tabs, 'Abas abertas'),
      ...apps.filter((d) => !top.includes(d)).slice(0, 25).map((d) => fromDoc(d, 'Outros apps')),
    ];
  } else {
    entries = search(docs, query).map((d) => fromDoc(d));
    const q = query.toLowerCase();
    entries.push(
      ...tabEntries(tabs.filter((t) => `${t.title} ${t.url}`.toLowerCase().includes(q))),
      ...bookmarks.map((b) => ({ key: `bm-${b.id}`, label: b.title || b.url!, detail: 'favorito do navegador', run: () => { open(b.url!); close(); } })),
    );
    const engine = snapshot.searchEngines.find((e) => e.prefix === 'g') ?? snapshot.searchEngines[0];
    const term = query.trim();
    const wantsWeb = !entries.length;
    if (term.length > 3 && LOOK_WORDS.some((word) => word.startsWith(fold(term)))) entries.push(look);
    if (wantsWeb && term && engine) {
      entries.push({ key: 'web', icon: 'search', label: `Buscar “${term}” em ${engine.name}`, detail: 'busca', run: () => { open(engine.template.replace('{q}', encodeURIComponent(term))); close(); } });
    }
  }

  // O primeiro resultado já vem marcado, para Enter abrir sem precisar das setas.
  const current = entries.some((e) => e.key === selected) ? selected : entries[0]?.key ?? '';
  const style = snapshot.workspaces.find((w) => w.id === workspaceId)?.themeOverride?.iconStyle ?? snapshot.settings.globalTheme.iconStyle;
  const groups: { name?: string; list: Entry[] }[] = [];
  for (const e of entries) {
    if (!groups.length || groups.at(-1)!.name !== e.group) groups.push({ name: e.group, list: [] });
    groups.at(-1)!.list.push(e);
  }
  const row = (e: Entry) => {
    const item = e.doc?.itemId ? snapshot.items.find((i) => i.id === e.doc!.itemId) : undefined;
    return (
      <Command.Item key={e.key} value={e.key} onSelect={e.run}>
        {item ? <TileIcon item={item} style={style} size={28} /> : <span className="entry-icon"><EntryIcon kind={e.doc?.kind ?? e.icon} /></span>}
        <span className="min-w-0 flex-1 truncate">{e.label}</span>
        <span className="entry-detail">{e.detail}</span>
      </Command.Item>
    );
  };
  return (
    <Modal title="Busca" className="palette" onClose={close}>
      <Command shouldFilter={false} label="Busca" loop value={current} onValueChange={setSelected}>
        <Command.Input data-focus value={query} onValueChange={setQuery} placeholder="Buscar apps, notas e na web" />
        <Command.List>
          <Command.Empty className="muted p-4 text-sm">Nada encontrado.</Command.Empty>
          {groups.map(({ name, list }) => (name ? <Command.Group key={name} heading={name}>{list.map(row)}</Command.Group> : <Fragment key="resultados">{list.map(row)}</Fragment>))}
        </Command.List>
        <div className="legend">
          {([['!', 'busca na web'], ['>', 'ações'], ['=', 'conta']] as const).map(([key, text]) => (
            <button key={key} type="button" onClick={() => { setQuery(key); document.querySelector<HTMLInputElement>('[cmdk-input]')?.focus(); }}><kbd>{key}</kbd> {text}</button>
          ))}
          <span className="fine-only ml-auto"><kbd>Enter</kbd> abre</span>
        </div>
      </Command>
    </Modal>
  );
}
