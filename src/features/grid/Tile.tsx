import { MoreHorizontal, Trash2 } from 'lucide-react';
import type { HTMLAttributes, Ref } from 'react';
import { itemUrl, type IconStyle, type Item, type TileSize } from '../../lib/model';
import * as ops from '../../lib/ops';
import { hostOf } from '../../lib/url-guard';
import { apply, openMenu, removeWithUndo, setDialog, useHub } from '../../state/store';
import { TileIcon } from '../theming/TileIcon';
import { itemMenu, openItem } from './actions';

const NEXT: Record<TileSize, TileSize> = { '1x1': '2x1', '2x1': '2x2', '2x2': '1x1' };

export type DragProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement> };

export function Tile({ item, iconStyle, drag }: { item: Item; iconStyle: IconStyle; drag?: DragProps }) {
  const editing = useHub((s) => s.editing);
  const large = useHub((s) => s.snapshot!.workspaces.find((w) => w.id === item.workspaceId)?.viewMode === 'bento') && item.size !== '1x1';
  return (
    <div
      {...drag} className="tile panel" data-size={item.size}
      onContextMenu={(e) => (editing ? e.preventDefault() : openMenu(e, itemMenu(item)))}
    >
      <button
        type="button" className="tile-main" title={item.note || itemUrl(item)} tabIndex={editing ? -1 : 0}
        onClick={() => (editing ? setDialog({ type: 'item', id: item.id }) : openItem(item))}
      >
        <TileIcon item={item} style={iconStyle} size={large ? 36 : 24} />
        <span className="tile-text">
          <span className="tile-title truncate font-medium">{item.title}</span>
          <span className="tile-host">{hostOf(itemUrl(item))}</span>
          {item.size === '2x2' && item.note && <span className="muted line-clamp-3 text-xs">{item.note}</span>}
        </span>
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
            <button key={l.id} type="button" className="chip" onClick={() => openItem(item, l.url)}>{l.label}<span aria-hidden="true"> ↗</span></button>
          ))}
        </div>
      )}
      {editing ? (
        <div className="tile-edit" onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          <button type="button" className="chip" aria-label={`Tamanho de ${item.title}: ${item.size}`} onClick={() => apply((s) => ({ ...s, items: ops.patch(s.items, item.id, { size: NEXT[item.size] }) }))}>{item.size}</button>
          <button type="button" className="chip" aria-label={`Remover ${item.title}`} onClick={() => removeWithUndo(ops.removeItem(useHub.getState().snapshot!, item.id))}><Trash2 size={14} /></button>
        </div>
      ) : (
        <button type="button" className="tile-menu" aria-label={`Menu de ${item.title}`} onClick={(e) => openMenu(e, itemMenu(item))}>
          <MoreHorizontal size={14} />
        </button>
      )}
    </div>
  );
}
