import { MoreHorizontal, Trash2 } from 'lucide-react';
import type { HTMLAttributes, Ref } from 'react';
import type { IconStyle, Item, TileSize } from '../../lib/model';
import * as ops from '../../lib/ops';
import { apply, openMenu, removeWithUndo, setDialog, useHub } from '../../state/store';
import { TileIcon } from '../theming/TileIcon';
import { itemMenu, openItem } from './actions';

const NEXT: Record<TileSize, TileSize> = { '1x1': '2x1', '2x1': '2x2', '2x2': '1x1' };

export type DragProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> };

export function Tile({ item, iconStyle, drag }: { item: Item; iconStyle: IconStyle; drag?: DragProps }) {
  const editing = useHub((s) => s.editing);
  return (
    <div
      {...drag} className="tile panel" data-size={item.size}
      onContextMenu={(e) => openMenu(e, itemMenu(item))}
    >
      <button
        type="button" className="tile-main" title={item.note || item.url} tabIndex={editing ? -1 : 0}
        onClick={() => (editing ? setDialog({ type: 'item', id: item.id }) : openItem(item))}
      >
        <TileIcon item={item} style={iconStyle} size={item.size === '2x2' ? 56 : 34} />
        <span className="max-w-full truncate text-sm font-medium">{item.title}</span>
        {item.size === '2x2' && item.note && <span className="muted line-clamp-3 text-xs">{item.note}</span>}
      </button>
      {!editing && (item.subLinks.length > 0 || item.environments.length > 0) && (
        <div className="tile-chips">
          {item.environments.map((env) => (
            <button
              key={env.id} type="button" className="chip" aria-pressed={item.activeEnvId === env.id} title={`Usar ambiente ${env.label}`}
              onClick={() => apply((s) => ({ ...s, items: ops.patch(s.items, item.id, { activeEnvId: item.activeEnvId === env.id ? undefined : env.id }) }), { touch: false })}
            >
              {env.label}
            </button>
          ))}
          {item.subLinks.map((l) => (
            <button key={l.id} type="button" className="chip" onClick={() => openItem(item, l.url)}>{l.label}</button>
          ))}
        </div>
      )}
      {editing ? (
        <div className="absolute inset-x-1 top-1 flex justify-between" onPointerDown={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <button type="button" className="chip" aria-label={`Tamanho de ${item.title}: ${item.size}`} onClick={() => apply((s) => ({ ...s, items: ops.patch(s.items, item.id, { size: NEXT[item.size] }) }))}>{item.size}</button>
          <button type="button" className="chip" aria-label={`Remover ${item.title}`} onClick={() => removeWithUndo(ops.removeItem(useHub.getState().snapshot!, item.id))}><Trash2 size={14} /></button>
        </div>
      ) : (
        <button type="button" className="chip absolute top-1 right-1 opacity-60 hover:opacity-100" aria-label={`Menu de ${item.title}`} onClick={(e) => openMenu(e, itemMenu(item))}>
          <MoreHorizontal size={14} />
        </button>
      )}
    </div>
  );
}
