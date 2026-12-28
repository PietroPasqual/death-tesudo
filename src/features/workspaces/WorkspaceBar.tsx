import { ColumnsIcon, FocusIcon, GridIcon, LeftIcon, MoreIcon, PlusIcon, RightIcon } from '../../components/ui/icons';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { InlineName, tabKeys } from '../../components/ui';
import { useSideScroll } from '../../components/ui/side-scroll';
import { TAB_COLORS, type ViewMode } from '../../lib/model';
import * as ops from '../../lib/ops';
import { move } from '../../state/motion';
import { tabPaint } from '../theming/apply';
import { Vista } from '../vista';
import { apply, openMenu, rearrange, setWorkspace, toast, useHub } from '../../state/store';

const VIEWS = [['bento', 'Grade', GridIcon], ['columns', 'Colunas', ColumnsIcon], ['focus', 'Foco', FocusIcon]] as const;

const COLOR_NAMES = ['Azul', 'Coral', 'Musgo', 'Lilás', 'Rosa', 'Areia'];

const useCurrent = () => {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const list = ops.sortedWorkspaces(snapshot);
  const current = list.find((w) => w.id === workspaceId)!;
  const patch = (changes: Partial<typeof current>) => apply((s) => ({ ...s, workspaces: ops.patch(s.workspaces, current.id, changes) }));
  return { snapshot, list, current, patch };
};

function ViewSwitch() {
  const { current } = useCurrent();
  return (
    <div className="views" role="group" aria-label="Modo de visualização">
      {VIEWS.map(([view, label, Icon]) => (
        <button key={view} type="button" className="view" aria-label={label} title={label} aria-pressed={current.viewMode === view} onClick={() => rearrange((s) => ({ ...s, workspaces: ops.patch(s.workspaces, current.id, { viewMode: view as ViewMode }) }))}><Icon size={18} /></button>
      ))}
    </div>
  );
}

/** Guias de fichário, presas no topo do móvel. */
export function WorkspaceTabs() {
  const view = useHub((s) => s.snapshot!.settings.behavior.showView !== false);
  const { list, current } = useCurrent();
  const [naming, setNaming] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);
  useSideScroll(tabs);
  const created = useRef(false);
  useEffect(() => {
    const row = tabs.current!;
    const tab = row.querySelector<HTMLElement>('[aria-selected="true"]');
    if (tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
    if (created.current) tab?.focus();
    created.current = false;
  }, [current.id]);
  return (
    <>
      {naming && (
        <div className="mb-3 max-w-sm">
          <InlineName
            label="Nome do workspace" onCancel={() => setNaming(false)}
            onSave={(name) => {
              const { snapshot: next, id } = ops.addWorkspace(useHub.getState().snapshot!, name);
              apply(() => ops.addGroup(next, id, 'Favoritos').snapshot);
              setNaming(false);
              setWorkspace(id);
              created.current = true;
            }}
          />
        </div>
      )}
      <div className="guides">
        {view && <Vista />}
        <div ref={tabs} className="guide-list" role="tablist" aria-label="Workspaces" onKeyDown={tabKeys}>
          {list.map((w, i) => (
            <button
              key={w.id} role="tab" aria-selected={w.id === current.id} aria-controls="movel" tabIndex={w.id === current.id ? 0 : -1} {...tabPaint(ops.tabColor(w))} style={{ '--vt': `guia-${w.id}`, ...tabPaint(ops.tabColor(w)).style } as CSSProperties} className="guide" title={i < 9 ? `Tecla ${i + 1}` : undefined}
              onClick={() => setWorkspace(w.id)}
            >
              <span className="truncate">{w.name}</span>
            </button>
          ))}
        </div>
        <button className="btn btn-quiet btn-icon" aria-label="Novo workspace" title="Novo workspace" onClick={() => setNaming(true)}><PlusIcon size={16} /></button>
        <ViewSwitch />
      </div>
    </>
  );
}

export function WorkspaceTools() {
  const { snapshot, list, current, patch } = useCurrent();
  const [step, setStep] = useState<'rename' | 'color' | 'remove' | null>(null);
  const at = list.indexOf(current);
  const apps = snapshot.items.filter((i) => i.workspaceId === current.id).length;
  const isDefault = snapshot.settings.defaultWorkspaceId === current.id;
  if (step === 'rename') {
    return (
      <div className="workspace-tools">
        <InlineName label="Nome do workspace" initial={current.name} onCancel={() => setStep(null)} onSave={(name) => { patch({ name }); setStep(null); }} />
      </div>
    );
  }
  if (step === 'color') {
    return (
      <div className="workspace-tools">
        <div className="tab-colors" role="group" aria-label={`Cor da guia ${current.name}`}>
          {TAB_COLORS.map((color, i) => (
            <button key={color} type="button" className="tab-color" data-tab={color} aria-label={COLOR_NAMES[i]} title={COLOR_NAMES[i]} aria-pressed={ops.tabColor(current) === color} autoFocus={ops.tabColor(current) === color} onClick={() => patch({ color })} />
          ))}
        </div>
        <button className="btn" onClick={() => setStep(null)}>Pronto</button>
      </div>
    );
  }
  if (step === 'remove') {
    return (
      <div className="workspace-tools" role="alert">
        <p className="edit-hint">Excluir “{current.name}” e {apps === 1 ? 'o app que está nele' : `os ${apps} apps que estão nele`}? Não dá para desfazer.</p>
        <button className="btn" autoFocus onClick={() => setStep(null)}>Manter</button>
        <button className="btn btn-danger" data-armed="true" onClick={() => void move('workspace', () => apply((s) => ops.removeWorkspace(s, current.id)))}>Excluir workspace</button>
      </div>
    );
  }
  return (
    <div className="workspace-tools">
      <p className="edit-hint">
        <span className="fine-only">Arraste os apps para reorganizar. Clique em um para editar.</span>
        <span className="touch-only">Segure um app para arrastar. Toque para editar.</span>
      </p>
      <ViewSwitch />
      <button className="btn btn-quiet btn-icon" aria-label="Mover workspace para a esquerda" title="Mover workspace para a esquerda" disabled={at === 0} onClick={() => rearrange((s) => ops.moveWorkspace(s, current.id, -1))}><LeftIcon size={16} /></button>
      <button className="btn btn-quiet btn-icon" aria-label="Mover workspace para a direita" title="Mover workspace para a direita" disabled={at === list.length - 1} onClick={() => rearrange((s) => ops.moveWorkspace(s, current.id, 1))}><RightIcon size={16} /></button>
      <button
        className="btn btn-quiet btn-icon" aria-label={`Mais opções do workspace ${current.name}`} title="Mais opções do workspace"
        onClick={(e) => openMenu(e, [
          { label: 'Renomear workspace', run: () => setStep('rename') },
          { label: 'Mudar cor da guia', run: () => setStep('color') },
          ...(isDefault ? [] : [{ label: 'Abrir por padrão', run: () => apply((s) => ({ ...s, settings: { ...s.settings, defaultWorkspaceId: current.id } })) }]),
          { label: 'Excluir workspace', run: () => (list.length > 1 ? setStep('remove') : toast('É preciso ter pelo menos um workspace.')) },
        ])}
      >
        <MoreIcon size={16} />
      </button>
    </div>
  );
}
