import { MoreIcon, TrashIcon } from '../../components/ui/icons';
import { memo, type CSSProperties, type HTMLAttributes, type Ref } from 'react';
import { itemUrl, type IconStyle, type Item, type TileSize } from '../../lib/model';
import * as ops from '../../lib/ops';
import { hostOf } from '../../lib/url-guard';
import { apply, openMenu, rearrange, removeWithUndo, setDialog, useHub } from '../../state/store';
import { folderColor, TileIcon } from '../theming/TileIcon';
import { itemMenu, openItem } from './actions';

const NEXT: Record<TileSize, TileSize> = { '1x1': '2x1', '2x1': '2x2', '2x2': '1x1' };
const SIZE: Record<TileSize, string> = { '1x1': 'Linha', '2x1': 'Pasta', '2x2': 'Pasta grande' };

export type DragProps = HTMLAttributes<HTMLDivElement> & { ref?: Ref<HTMLDivElement>; 'data-dragging'?: boolean };

/** Só redesenha quando o próprio app muda: com centenas deles, abrir uma gaveta não pode refazer todos. */
export const Tile = memo(function Tile({ item, iconStyle, drag }: { item: Item; iconStyle: IconStyle; drag?: DragProps }) {
  const editing = useHub((s) => s.editing);
  const bento = useHub((s) => s.snapshot!.workspaces.find((w) => w.id === item.workspaceId)?.viewMode === 'bento');
  const large = bento && item.size !== '1x1';
  const color = large ? folderColor(item, iconStyle) : undefined;
  const style = { ...drag?.style, '--folder': color, '--vt': `app-${item.id}` } as CSSProperties;
  return (
    <div
      {...drag} aria-label={drag && item.title} style={style} className={large ? `tile card ${color ? '' : 'plain'}` : 'tile'} data-size={item.size} data-app={item.id}
      onContextMenu={(e) => (editing ? e.preventDefault() : openMenu(e, itemMenu(item)))}
    >
      <button
        type="button" className="tile-main" title={item.note || itemUrl(item)} tabIndex={editing ? -1 : 0}
        onClick={() => (editing ? setDialog({ type: 'item', id: item.id }) : openItem(item))}
      >
        <TileIcon item={item} style={iconStyle} size={large ? 48 : 34} />
        <span className="tile-text">
          <span className="tile-title truncate">{item.title}</span>
          <span className="tile-host">{hostOf(itemUrl(item))}</span>
        </span>
        {large && item.note && <span className="tile-note">{item.note}</span>}
      </button>
      {!editing && (item.subLinks.length > 0 || item.environments.length > 0) && (
        <div className="tile-chips">
          {item.environments.length > 0 && (
            <div className="envs" role="group" aria-label={`Ambiente de ${item.title}`}>
              {item.environments.map((env) => (
                <button
                  key={env.id} type="button" className="env" aria-pressed={item.activeEnvId === env.id} title={`Usar ambiente ${env.label}`}
                  onClick={() => apply((s) => ({ ...s, items: ops.patch(s.items, item.id, { activeEnvId: item.activeEnvId === env.id ? undefined : env.id }) }), { touch: false })}
                >
                  {env.label}
                </button>
              ))}
            </div>
          )}
          {item.subLinks.map((l) => (
            <button key={l.id} type="button" className="sublink" title={l.url} onClick={() => openItem(item, l.url)}>{l.label}</button>
          ))}
        </div>
      )}
      {editing ? (
        <div className="tile-edit" onMouseDown={(e) => e.stopPropagation()} onTouchStart={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
          {bento && <button type="button" className="tile-tool" title="Trocar tamanho" aria-label={`Tamanho de ${item.title}: ${SIZE[item.size]}`} onClick={() => rearrange((s) => ({ ...s, items: ops.patch(s.items, item.id, { size: NEXT[item.size] }) }))}>{SIZE[item.size]}</button>}
          <button type="button" className="tile-tool" title="Remover" aria-label={`Remover ${item.title}`} onClick={() => removeWithUndo((s) => ops.removeItem(s, item.id))}><TrashIcon size={15} /></button>
        </div>
      ) : (
        <button type="button" className="tile-menu" aria-label={`Menu de ${item.title}`} onClick={(e) => openMenu(e, itemMenu(item))}>
          <MoreIcon size={16} />
        </button>
      )}
    </div>
  );
});
