import { Plus } from 'lucide-react';
import { useState } from 'react';
import { ConfirmButton, InlineName } from '../../components/ui';
import type { ViewMode } from '../../lib/model';
import * as ops from '../../lib/ops';
import { apply, setWorkspace, useHub } from '../../state/store';

const VIEWS: [ViewMode, string][] = [['bento', 'Bento'], ['columns', 'Colunas'], ['focus', 'Foco']];

export function WorkspaceBar() {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const editing = useHub((s) => s.editing);
  const [naming, setNaming] = useState<'new' | 'rename' | null>(null);
  const list = ops.sortedWorkspaces(snapshot);
  const current = list.find((w) => w.id === workspaceId)!;
  const at = list.indexOf(current);
  const patch = (changes: Partial<typeof current>) => apply((s) => ({ ...s, workspaces: ops.patch(s.workspaces, current.id, changes) }));
  const isDefault = snapshot.settings.defaultWorkspaceId === current.id;

  return (
    <div className="grid min-w-0 gap-2">
      <div className="flex min-w-0 flex-wrap items-center gap-2">
        <div className="flex max-w-full gap-1 overflow-x-auto p-1" role="tablist" aria-label="Workspaces">
          {list.map((w, i) => (
            <button key={w.id} role="tab" aria-selected={w.id === workspaceId} className="btn" title={i < 9 ? `Tecla ${i + 1}` : undefined} onClick={() => setWorkspace(w.id)}>{w.name}</button>
          ))}
        </div>
        <button className="btn btn-icon" aria-label="Novo workspace" onClick={() => setNaming('new')}><Plus size={16} /></button>
        <select className="field !w-auto" aria-label="Modo de visualização" value={current.viewMode} onChange={(e) => patch({ viewMode: e.target.value as ViewMode })}>
          {VIEWS.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
        </select>
      </div>
      {naming && (
        <div className="max-w-sm">
          <InlineName
            key={naming} label="Nome do workspace" initial={naming === 'rename' ? current.name : ''} onCancel={() => setNaming(null)}
            onSave={(name) => {
              if (naming === 'rename') patch({ name });
              else {
                const { snapshot: next, id } = ops.addWorkspace(useHub.getState().snapshot!, name);
                apply(() => next);
                setWorkspace(id);
              }
              setNaming(null);
            }}
          />
        </div>
      )}
      {editing && (
        <div className="flex flex-wrap gap-1">
          <button className="btn" onClick={() => setNaming('rename')}>Renomear workspace</button>
          <button className="btn" disabled={at === 0} onClick={() => apply((s) => ops.moveWorkspace(s, current.id, -1))}>← Mover</button>
          <button className="btn" disabled={at === list.length - 1} onClick={() => apply((s) => ops.moveWorkspace(s, current.id, 1))}>Mover →</button>
          <button className="btn" aria-pressed={isDefault} disabled={isDefault} onClick={() => apply((s) => ({ ...s, settings: { ...s.settings, defaultWorkspaceId: current.id } }))}>Padrão</button>
          <ConfirmButton
            confirm="Clique de novo: apaga grupos e tiles" disabled={list.length <= 1}
            title={list.length <= 1 ? 'É preciso ter pelo menos um workspace.' : undefined}
            onConfirm={() => apply((s) => ops.removeWorkspace(s, current.id))}
          >
            Excluir workspace
          </ConfirmButton>
          {list.length <= 1 && <span className="muted self-center text-xs">É preciso ter pelo menos um workspace.</span>}
        </div>
      )}
    </div>
  );
}
