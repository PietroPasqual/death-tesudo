import { Command } from 'cmdk';
import { useEffect, useMemo, useState } from 'react';
import { Modal } from '../../components/ui';
import { ActionIcon, CalcIcon, GuideIcon, LinkIcon, NoteIcon, SearchIcon } from '../../components/ui/icons';
import { focusTab, listTabs, searchBookmarks, type Tab } from '../../lib/extension';
import { calculate, formatResult } from '../../lib/math-parser';
import { openUrl } from '../../lib/open';
import { buildDocs, search, type Doc } from '../../lib/search';
import { apply, setDialog, setWorkspace, toast, toggleEditing, useHub } from '../../state/store';
import { exportBackup } from '../import-export/backup';
import { openItem } from '../grid/actions';
import { PRESETS } from '../theming/apply';
import { TileIcon } from '../theming/TileIcon';

interface Entry { key: string; label: string; detail: string; run: () => void; doc?: Doc; icon?: keyof typeof ICONS }

const ICONS = { workspace: GuideIcon, note: NoteIcon, inbox: LinkIcon, link: LinkIcon, search: SearchIcon, action: ActionIcon, calc: CalcIcon };
const EntryIcon = ({ kind = 'link' }: { kind?: string }) => {
  const Icon = ICONS[kind as keyof typeof ICONS] ?? LinkIcon;
  return <Icon size={20} />;
};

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
        return { ...s, settings: { ...s.settings, globalTheme: { ...s.settings.globalTheme, preset: PRESETS[(at + 1) % PRESETS.length]!.id } } };
      });
    }],
    ['widgets (notas, inbox, pomodoro)', () => setDialog({ type: 'widgets' })],
    ['configurações', () => setDialog({ type: 'settings' })],
  ];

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
  } else {
    entries = search(docs, query).map((d) => ({
      key: d.key, label: d.label, detail: d.detail, doc: d,
      run: () => {
        if (d.kind === 'workspace') setWorkspace(d.workspaceId!);
        else if (d.kind === 'note') return setDialog({ type: 'widgets' });
        else if (d.itemId) openItem(snapshot.items.find((i) => i.id === d.itemId)!, d.kind === 'app' ? undefined : d.url);
        else open(d.url!);
        close();
      },
    }));
    const q = query.toLowerCase();
    entries.push(
      ...tabs.filter((t) => `${t.title} ${t.url}`.toLowerCase().includes(q)).slice(0, 8)
        .map((t) => ({ key: `tab-${t.id}`, label: t.title || t.url || 'Aba', detail: 'aba aberta', run: () => { void focusTab(t); close(); } })),
      ...bookmarks.map((b) => ({ key: `bm-${b.id}`, label: b.title || b.url!, detail: 'favorito do navegador', run: () => { open(b.url!); close(); } })),
    );
    const engine = snapshot.searchEngines.find((e) => e.prefix === 'g') ?? snapshot.searchEngines[0];
    const term = query.trim();
    if (!entries.length && term && engine) {
      entries.push({ key: 'web', icon: 'search', label: `Buscar “${term}” em ${engine.name}`, detail: 'busca', run: () => { open(engine.template.replace('{q}', encodeURIComponent(term))); close(); } });
    }
  }

  // O primeiro resultado já vem marcado, para Enter abrir sem precisar das setas.
  const current = entries.some((e) => e.key === selected) ? selected : entries[0]?.key ?? '';
  const style = snapshot.workspaces.find((w) => w.id === workspaceId)?.themeOverride?.iconStyle ?? snapshot.settings.globalTheme.iconStyle;
  return (
    <Modal title="Command Palette" className="palette" onClose={close}>
      <Command shouldFilter={false} label="Command Palette" loop value={current} onValueChange={setSelected}>
        <Command.Input data-focus value={query} onValueChange={setQuery} placeholder="Buscar apps, notas e na web" />
        <Command.List>
          <Command.Empty className="muted p-4 text-sm">Nada encontrado.</Command.Empty>
          {entries.map((e) => {
            const item = e.doc?.itemId ? snapshot.items.find((i) => i.id === e.doc!.itemId) : undefined;
            return (
              <Command.Item key={e.key} value={e.key} onSelect={e.run}>
                {item ? <TileIcon item={item} style={style} size={28} /> : <span className="entry-icon"><EntryIcon kind={e.doc?.kind ?? e.icon} /></span>}
                <span className="min-w-0 flex-1 truncate">{e.label}</span>
                <span className="muted text-xs">{e.detail}</span>
              </Command.Item>
            );
          })}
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
