import { ColumnsIcon, FocusIcon, GridIcon, LeftIcon, MoreIcon, PlusIcon, RightIcon } from '../../components/ui/icons';
import { useEffect, useRef, useState } from 'react';
import { InlineName } from '../../components/ui';
import type { ViewMode } from '../../lib/model';
import * as ops from '../../lib/ops';
import { apply, openMenu, setWorkspace, toast, useHub } from '../../state/store';

const VIEWS = [['bento', 'Grade', GridIcon], ['columns', 'Colunas', ColumnsIcon], ['focus', 'Foco', FocusIcon]] as const;

const useCurrent = () => {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const list = ops.sortedWorkspaces(snapshot);
  const current = list.find((w) => w.id === workspaceId)!;
  const patch = (changes: Partial<typeof current>) => apply((s) => ({ ...s, workspaces: ops.patch(s.workspaces, current.id, changes) }));
  return { snapshot, list, current, patch };
};

function ViewSwitch() {
  const { current, patch } = useCurrent();
  return (
    <div className="views" role="group" aria-label="Modo de visualização">
      {VIEWS.map(([view, label, Icon]) => (
        <button key={view} type="button" className="view" aria-label={label} title={label} aria-pressed={current.viewMode === view} onClick={() => patch({ viewMode: view as ViewMode })}><Icon size={18} /></button>
      ))}
    </div>
  );
}

/** Guias de fichário, presas no topo do móvel. */
export function WorkspaceTabs() {
  const { list, current } = useCurrent();
  const [naming, setNaming] = useState(false);
  const tabs = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const row = tabs.current!;
    const tab = row.querySelector<HTMLElement>('[aria-selected="true"]');
    if (tab) row.scrollLeft = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2;
  }, [current.id]);
  return (
    <>
      {naming && (
        <div className="mb-3 max-w-sm">
          <InlineName
            label="Nome do workspace" onCancel={() => setNaming(false)}
            onSave={(name) => {
              const { snapshot: next, id } = ops.addWorkspace(useHub.getState().snapshot!, name);
              apply(() => next);
              setWorkspace(id);
              setNaming(false);
            }}
          />
        </div>
      )}
      <div className="guides">
        <div ref={tabs} className="guide-list" role="tablist" aria-label="Workspaces">
          {list.map((w, i) => (
            <button
              key={w.id} role="tab" aria-selected={w.id === current.id} aria-controls="movel" className="guide" title={i < 9 ? `Tecla ${i + 1}` : undefined}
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
  const [step, setStep] = useState<'rename' | 'remove' | null>(null);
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
  if (step === 'remove') {
    return (
      <div className="workspace-tools" role="alert">
        <p className="edit-hint">Excluir “{current.name}” e {apps === 1 ? 'o app que está nele' : `os ${apps} apps que estão nele`}? Não dá para desfazer.</p>
        <button className="btn" autoFocus onClick={() => setStep(null)}>Manter</button>
        <button className="btn btn-danger" data-armed="true" onClick={() => apply((s) => ops.removeWorkspace(s, current.id))}>Excluir workspace</button>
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
      <button className="btn btn-quiet btn-icon" aria-label="Mover workspace para a esquerda" title="Mover workspace para a esquerda" disabled={at === 0} onClick={() => apply((s) => ops.moveWorkspace(s, current.id, -1))}><LeftIcon size={16} /></button>
      <button className="btn btn-quiet btn-icon" aria-label="Mover workspace para a direita" title="Mover workspace para a direita" disabled={at === list.length - 1} onClick={() => apply((s) => ops.moveWorkspace(s, current.id, 1))}><RightIcon size={16} /></button>
      <button
        className="btn btn-quiet btn-icon" aria-label={`Mais opções do workspace ${current.name}`} title="Mais opções do workspace"
        onClick={(e) => openMenu(e, [
          { label: 'Renomear workspace', run: () => setStep('rename') },
          ...(isDefault ? [] : [{ label: 'Abrir por padrão', run: () => apply((s) => ({ ...s, settings: { ...s.settings, defaultWorkspaceId: current.id } })) }]),
          { label: 'Excluir workspace', run: () => (list.length > 1 ? setStep('remove') : toast('É preciso ter pelo menos um workspace.')) },
        ])}
      >
        <MoreIcon size={16} />
      </button>
    </div>
  );
}
