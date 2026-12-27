import { useMemo } from 'react';
import type { IconStyle } from '../../lib/model';
import * as ops from '../../lib/ops';
import { openMenu, useHub } from '../../state/store';
import { itemMenu, openItem } from '../grid/actions';
import { TileIcon } from '../theming/TileIcon';

export function Dock({ iconStyle }: { iconStyle: IconStyle }) {
  const snapshot = useHub((s) => s.snapshot!);
  const pinned = useMemo(() => ops.dockOf(snapshot), [snapshot]);
  if (!pinned.length) return null;
  return (
    <nav className="dock" aria-label="Dock">
      {pinned.map((item) => (
        <button key={item.id} type="button" className="dock-item" title={item.title} aria-label={`Dock: ${item.title}`} onClick={() => openItem(item)} onContextMenu={(e) => openMenu(e, itemMenu(item))}>
          <TileIcon item={item} style={iconStyle} size={24} />
        </button>
      ))}
    </nav>
  );
}
