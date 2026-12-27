import { ArrowDown, ArrowUp, ChevronDown, ChevronRight, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import { InlineName } from '../../components/ui';
import type { Group, IconStyle, ViewMode } from '../../lib/model';
import * as ops from '../../lib/ops';
import { apply, removeWithUndo, setDialog, toast, useHub } from '../../state/store';
import { openRoutine } from './actions';
import { Tile } from './Tile';

const patchGroup = (id: string, changes: Partial<Group>) => apply((s) => ({ ...s, groups: ops.patch(s.groups, id, changes) }));

type Dnd = typeof import('./dnd');

function GroupSection({ group, iconStyle, first, last, dnd }: { group: Group; iconStyle: IconStyle; first: boolean; last: boolean; dnd: Dnd | null }) {
  const snapshot = useHub((s) => s.snapshot!);
  const editing = useHub((s) => s.editing);
  const [renaming, setRenaming] = useState(false);
  const items = ops.itemsOf(snapshot, group.id);
  return (
    <section aria-label={group.name} className="min-w-0">
      <div className="mb-2 flex flex-wrap items-center gap-2">
        {renaming ? (
          <InlineName label="Nome do grupo" initial={group.name} onCancel={() => setRenaming(false)} onSave={(name) => { patchGroup(group.id, { name }); setRenaming(false); }} />
        ) : (
          <h2 className="heading-on-wall">
            <button type="button" className="tap flex items-center gap-1 text-sm font-semibold" aria-expanded={!group.isCollapsed} onClick={() => patchGroup(group.id, { isCollapsed: !group.isCollapsed })}>
              {group.isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />} {group.name}
              <span className="muted font-normal">({items.length})</span>
            </button>
          </h2>
        )}
        {group.isRoutine && items.length > 0 && <button type="button" className="btn" onClick={() => openRoutine(items)}>Abrir rotina</button>}
        {editing && (
          <div className="flex flex-wrap gap-1">
            <button className="btn" onClick={() => setDialog({ type: 'item', groupId: group.id })}><Plus size={14} /> App</button>
            <button className="btn" onClick={() => setRenaming(true)}>Renomear</button>
            <button className="btn" aria-pressed={group.isRoutine} onClick={() => patchGroup(group.id, { isRoutine: !group.isRoutine })}>Rotina</button>
            <button className="btn btn-icon" aria-label="Mover grupo para cima" disabled={first} onClick={() => apply((s) => ops.moveGroup(s, group.id, -1))}><ArrowUp size={14} /></button>
            <button className="btn btn-icon" aria-label="Mover grupo para baixo" disabled={last} onClick={() => apply((s) => ops.moveGroup(s, group.id, 1))}><ArrowDown size={14} /></button>
            <button className="btn btn-danger" onClick={() => removeWithUndo(ops.removeGroup(snapshot, group.id))}>Excluir grupo</button>
          </div>
        )}
      </div>
      {!group.isCollapsed && (() => {
        const tiles = items.map((item) =>
          dnd ? (
            <dnd.Sortable key={item.id} id={item.id}>{(drag) => <Tile item={item} iconStyle={iconStyle} drag={drag} />}</dnd.Sortable>
          ) : (
            <Tile key={item.id} item={item} iconStyle={iconStyle} />
          ),
        );
        if (!items.length) {
          tiles.push(
            <button key="add" type="button" className="tile panel tile-main muted" onClick={() => setDialog({ type: 'item', groupId: group.id })}>
              <Plus size={20} /> <span className="text-sm">Adicionar app</span>
            </button>,
          );
        }
        return dnd ? <dnd.List id={group.id} ids={items.map((i) => i.id)}>{tiles}</dnd.List> : <div className="tiles">{tiles}</div>;
      })()}
    </section>
  );
}

export function Board({ view, iconStyle }: { view: ViewMode; iconStyle: IconStyle }) {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const editing = useHub((s) => s.editing);
  const [adding, setAdding] = useState(false);
  const groups = ops.groupsOf(snapshot, workspaceId);
  const [loaded, setLoaded] = useState<Dnd | null>(null);
  useEffect(() => { if (editing && !loaded) void import('./dnd').then(setLoaded, () => toast('Não foi possível carregar o arraste. Recarregue a página.')); }, [editing, loaded]);
  const dnd = editing ? loaded : null;
  const content = (
    <div data-editing={editing} className={view === 'columns' ? 'columns' : view === 'focus' ? 'focus' : 'bento grid gap-6'}>
      {groups.map((g, i) => <GroupSection key={g.id} group={g} iconStyle={iconStyle} first={i === 0} last={i === groups.length - 1} dnd={dnd} />)}
    </div>
  );
  return (
    <>
      {editing && <p className="touch-hint muted mb-3 text-sm">Toque e segure um app para arrastar.</p>}
      {dnd ? <dnd.Area>{content}</dnd.Area> : content}
      {!groups.length && <p className="muted text-sm">Este workspace ainda não tem grupos. Crie um para começar a guardar seus apps.</p>}
      {(editing || !groups.length) && (
        <div className="mt-6 max-w-sm">
          {adding ? (
            <InlineName label="Nome do grupo" onCancel={() => setAdding(false)} onSave={(name) => { apply((s) => ops.addGroup(s, workspaceId, name).snapshot); setAdding(false); }} />
          ) : (
            <button className="btn" onClick={() => setAdding(true)}><Plus size={14} /> Novo grupo</button>
          )}
        </div>
      )}
    </>
  );
}
