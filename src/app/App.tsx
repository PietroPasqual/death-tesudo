import { BrushIcon, EditIcon, PlusIcon, SearchIcon, SettingsIcon, ToolsIcon } from '../components/ui/icons';
import { lazy, Suspense, useEffect, useSyncExternalStore } from 'react';
import { ContextMenu, ToastStack } from '../components/ui';
import { Boundary } from '../components/ui/Boundary';
import { Dock } from '../features/dock/Dock';
import { Plate } from '../features/import-export/Plate';
import { initVault } from '../storage/file-vault';
import { Board } from '../features/grid/Board';
import { Wallpaper } from '../features/theming/Wallpaper';
import { Niche } from '../features/decor';
import { applyTheme, tabPaint } from '../features/theming/apply';
import { dayTheme, useNight } from '../features/theming/night';
import { WorkspaceTabs, WorkspaceTools } from '../features/workspaces/WorkspaceBar';
import { effectiveTheme } from '../lib/model';
import { tabColor } from '../lib/ops';
import { setDialog, toast, toggleEditing, useHub } from '../state/store';
import { Clock } from './Clock';
import { Desk, ItemEditor, Palette, SettingsDialog, Studio, Widgets } from './screens';
import { useShortcuts } from './shortcuts';

// Só aparece uma vez na vida do hub: fica fora da carga de todo dia.
const Onboarding = lazy(() => import('./Onboarding'));

const wide = matchMedia('(min-width: 1000px)');
const onWide = (changed: () => void) => {
  wide.addEventListener('change', changed);
  return () => wide.removeEventListener('change', changed);
};

const MOD = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘' : 'Ctrl';

function loadFailed() {
  setDialog(null);
  toast('Não foi possível carregar esta tela.', { label: 'Recarregar', run: () => location.reload() }, 15_000);
}

function Dialogs() {
  const dialog = useHub((s) => s.dialog);
  return (
    <Boundary key={dialog?.type ?? 'none'} onError={loadFailed}>
      <Suspense>
        {dialog?.type === 'palette' && <Palette />}
        {dialog?.type === 'item' && <ItemEditor id={dialog.id} groupId={dialog.groupId} />}
        {dialog?.type === 'look' && <Studio groupId={dialog.groupId} code={dialog.code} />}
        {dialog?.type === 'settings' && <SettingsDialog initial={dialog.tab} />}
        {dialog?.type === 'widgets' && <Widgets focus={dialog.focus} />}
      </Suspense>
    </Boundary>
  );
}

export function App() {
  const { ready, error, snapshot, workspaceId, editing, dialog } = useHub();
  const workspace = snapshot?.workspaces.find((w) => w.id === workspaceId);
  const night = useNight(snapshot?.settings.night);
  const theme = snapshot && effectiveTheme(dayTheme(snapshot.settings, night), workspace?.themeOverride);
  const isWide = useSyncExternalStore(onWide, () => wide.matches);
  useShortcuts();
  useEffect(() => { if (theme) applyTheme(theme); }, [JSON.stringify(theme)]);
  useEffect(() => {
    // Alguém mandou um visual por link: abre o painel, que mostra e pergunta antes de usar.
    const arrived = () => { if (snapshot && location.hash.startsWith('#visual=')) { const code = location.hash.slice(8); history.replaceState(null, '', location.pathname + location.search); setDialog({ type: 'look', code }); } };
    arrived();
    addEventListener('hashchange', arrived);
    return () => removeEventListener('hashchange', arrived);
  }, [!snapshot]);
  useEffect(() => {
    if (ready) void initVault();
  }, [ready]);

  if (error) {
    return (
      <main className="grid justify-items-start gap-3 p-6" role="alert">
        <p>{error}</p>
        <p className="muted text-sm">Feche outras abas da Kabin e tente de novo. Seus dados não foram apagados.</p>
        <button className="btn btn-primary" onClick={() => location.reload()}>Tentar de novo</button>
      </main>
    );
  }
  if (!ready) return null;
  if (!snapshot || !workspace || !theme) return (<><Boundary onError={loadFailed}><Suspense><Onboarding /></Suspense></Boundary><ToastStack /></>);

  return (
    <>
      <Wallpaper wallpaper={theme.wallpaper} />
      <div className="page">
        <header className="top">
          <h1 className="sr-only">Kabin: {workspace.name}</h1>
          <Clock face={theme.clock} />
          <button className="search" onClick={() => setDialog({ type: 'palette' })} aria-keyshortcuts="Control+K">
            <SearchIcon size={18} /> <span className="search-hint wide-only">Buscar apps, notas e na web</span><span className="search-hint narrow-only">Buscar</span> <kbd aria-hidden="true">{MOD} K</kbd>
          </button>
          <div className="tools">
            <button className="btn btn-quiet btn-icon" aria-label="Widgets" title="Widgets" onClick={() => setDialog({ type: 'widgets' })}><ToolsIcon size={20} /></button>
            <button className="btn btn-quiet btn-icon" aria-label="Personalizar" title="Personalizar o visual" onClick={() => setDialog({ type: 'look' })}><BrushIcon size={20} /></button>
            <button className="btn btn-quiet btn-icon" aria-label="Modo de edição" title="Modo de edição (E)" aria-pressed={editing} onClick={toggleEditing}><EditIcon size={20} /></button>
            <button className="btn btn-quiet btn-icon" aria-label="Configurações" title="Configurações" onClick={() => setDialog({ type: 'settings' })}><SettingsIcon size={20} /></button>
          </div>
        </header>
        <main className="arquivo" data-view={workspace.viewMode} {...tabPaint(tabColor(workspace))}>
          <WorkspaceTabs view={theme.view ?? 'none'} />
          <div className="movel" id="movel" role="tabpanel" aria-label={workspace.name}>
            {snapshot.settings.plaque && <p className="plaque"><span>{snapshot.settings.plaque}</span></p>}
            {editing && <WorkspaceTools key={`edicao-${workspace.id}`} />}
            <Niche niche={workspace.niche} at="top" />
            <Board key={workspace.id} view={workspace.viewMode} iconStyle={theme.iconStyle} handle={theme.handle} />
            <Niche niche={workspace.niche} at="bottom" />
          </div>
        </main>
        {isWide && snapshot.settings.behavior.showDesk !== false && <Boundary onError={() => {}}><Suspense><Desk /></Suspense></Boundary>}
      </div>
      <footer className="base">
        <Plate />
        <Dock iconStyle={theme.iconStyle} />
        <button className="btn btn-primary add-app" aria-label="Novo app" onClick={() => setDialog({ type: 'item' })}><PlusIcon size={20} /> <span>App</span></button>
      </footer>
      <Dialogs />
      <ContextMenu />
      {!dialog && <ToastStack />}
    </>
  );
}
