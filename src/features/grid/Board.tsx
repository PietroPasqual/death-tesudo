import { DownIcon, MoreIcon, PlusIcon, UpIcon } from '../../components/ui/icons';
import { memo, useEffect, useState, type CSSProperties } from 'react';
import { InlineName } from '../../components/ui';
import { DrawerLabel } from '../../components/ui/DrawerLabel';
import type { Group, Handle, IconStyle, ViewMode } from '../../lib/model';
import * as ops from '../../lib/ops';
import { apply, openMenu, rearrange, removeWithUndo, setDialog, toast, useHub } from '../../state/store';
import { DrawerStickers } from '../decor';
import { drawerPaint } from '../theming/apply';
import { TileIcon } from '../theming/TileIcon';
import { openRoutine } from './actions';
import { Tile } from './Tile';

const patchGroup = (id: string, changes: Partial<Group>) => apply((s) => ({ ...s, groups: ops.patch(s.groups, id, changes) }));

type Dnd = typeof import('./dnd');
// Fica pronto antes da edição: chegar no meio recriaria os apps e cancelaria a animação de entrada.
let cached: Dnd | null = null;

function Drawer({ group, iconStyle, handle, first, last, dnd }: { group: Group; iconStyle: IconStyle; handle?: Handle; first: boolean; last: boolean; dnd: Dnd | null }) {
  const snapshot = useHub((s) => s.snapshot!);
  const editing = useHub((s) => s.editing);
  const [renaming, setRenaming] = useState(false);
  const items = ops.itemsOf(snapshot, group.id);
  const open = !group.isCollapsed;
  const tray = `gaveta-${group.id}`;
  const tiles = items.map((item) =>
    dnd ? (
      <dnd.Sortable key={item.id} id={item.id}>{(drag) => <Tile item={item} iconStyle={iconStyle} drag={drag} />}</dnd.Sortable>
    ) : (
      <Tile key={item.id} item={item} iconStyle={iconStyle} />
    ),
  );
  if (!items.length) {
    tiles.push(
      <button key="add" type="button" className="tile-empty" onClick={() => setDialog({ type: 'item', groupId: group.id })}>
        <PlusIcon size={18} /> Gaveta vazia. Adicionar app
      </button>,
    );
  }
  const { style, data } = drawerPaint(group, handle);
  return (
    <section aria-label={group.name} className="gaveta" data-open={open}>
      <div className="front" data-place={group.id} {...data} style={{ '--vt': `gaveta-${group.id}`, ...style } as CSSProperties}>
        {renaming ? (
          <InlineName label="Nome do grupo" initial={group.name} onCancel={() => setRenaming(false)} onSave={(name) => { patchGroup(group.id, { name }); setRenaming(false); }} />
        ) : (
          <h2 className="front-title">
            <button type="button" className="pull" aria-expanded={open} aria-controls={tray} title={open ? 'Fechar gaveta' : 'Abrir gaveta'} onClick={() => patchGroup(group.id, { isCollapsed: open })}>
              <DrawerLabel symbol={group.symbol}>{group.name}</DrawerLabel>
              <span className="count">{items.length} {items.length === 1 ? 'app' : 'apps'}</span>
              <DrawerStickers place={group.id} pieces={group.stickers} />
              {!open && !editing && <span className="peek" aria-hidden="true">{items.slice(0, 6).map((item) => <TileIcon key={item.id} item={item} style={iconStyle} size={24} />)}</span>}
              {!editing && <span className="handle" aria-hidden="true" />}
            </button>
          </h2>
        )}
        {group.isRoutine && !editing && items.length > 0 && <button type="button" className="btn front-action" onClick={() => openRoutine(items)}>Abrir rotina</button>}
        {editing && !renaming && (
          <div className="front-tools">
            <button className="btn" onClick={() => setDialog({ type: 'item', groupId: group.id })}><PlusIcon size={14} /> App</button>
            <button className="btn btn-quiet btn-icon wide-only" aria-label="Mover grupo para cima" disabled={first} onClick={() => rearrange((s) => ops.moveGroup(s, group.id, -1))}><UpIcon size={16} /></button>
            <button className="btn btn-quiet btn-icon wide-only" aria-label="Mover grupo para baixo" disabled={last} onClick={() => rearrange((s) => ops.moveGroup(s, group.id, 1))}><DownIcon size={16} /></button>
            <button
              className="btn btn-quiet btn-icon" aria-label={`Mais opções do grupo ${group.name}`}
              onClick={(e) => openMenu(e, [
                { label: 'Personalizar gaveta', run: () => setDialog({ type: 'look', groupId: group.id }) },
                { label: 'Renomear grupo', run: () => setRenaming(true) },
                ...(first ? [] : [{ label: 'Mover para cima', run: () => rearrange((s) => ops.moveGroup(s, group.id, -1)) }]),
                ...(last ? [] : [{ label: 'Mover para baixo', run: () => rearrange((s) => ops.moveGroup(s, group.id, 1)) }]),
                { label: group.isRoutine ? 'Deixar de ser rotina' : 'Marcar como rotina', run: () => patchGroup(group.id, { isRoutine: !group.isRoutine }) },
                { label: 'Excluir grupo', run: () => removeWithUndo((s) => ops.removeGroup(s, group.id)) },
              ])}
            >
              <MoreIcon size={16} />
            </button>
          </div>
        )}
      </div>
      <div className="tray" id={tray} inert={!open}>
        <div className="tray-clip">
          {dnd ? <dnd.List id={group.id} ids={items.map((i) => i.id)}>{tiles}</dnd.List> : <div className="tiles">{tiles}</div>}
        </div>
      </div>
    </section>
  );
}

export const Board = memo(function Board({ view, iconStyle, handle }: { view: ViewMode; iconStyle: IconStyle; handle?: Handle }) {
  const snapshot = useHub((s) => s.snapshot!);
  const workspaceId = useHub((s) => s.workspaceId);
  const editing = useHub((s) => s.editing);
  const [adding, setAdding] = useState(false);
  const groups = ops.groupsOf(snapshot, workspaceId);
  const [loaded, setLoaded] = useState(cached);
  useEffect(() => {
    if (loaded) return;
    void import('./dnd').then(
      (m) => setLoaded((cached = m)),
      () => { if (editing) toast('Não foi possível carregar o arraste. Recarregue a página.'); },
    );
  }, [editing, loaded]);
  const dnd = editing ? loaded : null;
  const content = (
    <div data-editing={editing} className={`drawers ${view}`}>
      {groups.map((g, i) => <Drawer key={g.id} group={g} iconStyle={iconStyle} handle={handle} first={i === 0} last={i === groups.length - 1} dnd={dnd} />)}
    </div>
  );
  return (
    <>
      {dnd ? <dnd.Area>{content}</dnd.Area> : content}
      {!groups.length && <p className="muted p-3 text-sm">Este workspace ainda não tem gavetas. Crie um grupo para começar a guardar seus apps.</p>}
      {(editing || !groups.length) && (
        <div className="new-drawer">
          {adding ? (
            <InlineName label="Nome do grupo" onCancel={() => setAdding(false)} onSave={(name) => { apply((s) => ops.addGroup(s, workspaceId, name).snapshot); setAdding(false); }} />
          ) : (
            <button className="btn btn-quiet" onClick={() => setAdding(true)}><PlusIcon size={16} /> Novo grupo</button>
          )}
        </div>
      )}
    </>
  );
});
