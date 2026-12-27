import { LayoutPanelLeft, Pencil, Search, Settings } from 'lucide-react';
import { lazy, Suspense, useEffect } from 'react';
import { ContextMenu, ToastStack } from '../components/ui';
import { Boundary } from '../components/ui/Boundary';
import { Dock } from '../features/dock/Dock';
import { Plate } from '../features/import-export/Plate';
import { initVault } from '../storage/file-vault';
import { Board } from '../features/grid/Board';
import { Wallpaper } from '../features/theming/Wallpaper';
import { applyTheme } from '../features/theming/apply';
import { WorkspaceBar } from '../features/workspaces/WorkspaceBar';
import { effectiveTheme } from '../lib/model';
import { setDialog, toast, toggleEditing, useHub } from '../state/store';
import { Onboarding } from './Onboarding';
import { useShortcuts } from './shortcuts';

const Palette = lazy(() => import('../features/command-palette/Palette'));
const ItemEditor = lazy(() => import('../features/grid/ItemEditor'));
const SettingsDialog = lazy(() => import('./SettingsDialog'));
const Widgets = lazy(() => import('../features/widgets/Widgets'));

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
        {dialog?.type === 'settings' && <SettingsDialog initial={dialog.tab} />}
        {dialog?.type === 'widgets' && <Widgets />}
      </Suspense>
    </Boundary>
  );
}

export function App() {
  const { ready, error, snapshot, workspaceId, editing, dialog } = useHub();
  const workspace = snapshot?.workspaces.find((w) => w.id === workspaceId);
  const theme = snapshot && effectiveTheme(snapshot.settings.globalTheme, workspace?.themeOverride);
  useShortcuts();
  useEffect(() => { if (theme) applyTheme(theme); }, [JSON.stringify(theme)]);
  useEffect(() => {
    if (ready) void initVault();
  }, [ready]);

  if (error) {
    return (
      <main className="grid justify-items-start gap-3 p-6" role="alert">
        <p>{error}</p>
        <p className="muted text-sm">Feche outras abas do Hub e tente de novo. Seus dados não foram apagados.</p>
        <button className="btn btn-primary" onClick={() => location.reload()}>Tentar de novo</button>
      </main>
    );
  }
  if (!ready) return null;
  if (!snapshot || !workspace || !theme) return (<><Onboarding /><ToastStack /></>);

  return (
    <>
      <Wallpaper wallpaper={theme.wallpaper} />
      <div className="mx-auto grid max-w-6xl grid-cols-1 gap-5 p-4 pb-44">
        <header className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
          <WorkspaceBar />
          <div className="ml-auto flex gap-1">
            <button className="btn" onClick={() => setDialog({ type: 'palette' })} aria-keyshortcuts="Control+K"><Search size={16} /> Buscar</button>
            <button className="btn btn-icon" aria-label="Widgets" title="Widgets" onClick={() => setDialog({ type: 'widgets' })}><LayoutPanelLeft size={16} /></button>
            <button className="btn btn-icon" aria-label="Modo de edição" title="Modo de edição (E)" aria-pressed={editing} onClick={toggleEditing}><Pencil size={16} /></button>
            <button className="btn btn-icon" aria-label="Configurações" title="Configurações" onClick={() => setDialog({ type: 'settings' })}><Settings size={16} /></button>
          </div>
        </header>
        <main>
          <Board view={workspace.viewMode} iconStyle={theme.iconStyle} />
        </main>
      </div>
      <Dock iconStyle={theme.iconStyle} />
      <Plate />
      <Dialogs />
      <ContextMenu />
      {!dialog && <ToastStack />}
    </>
  );
}
