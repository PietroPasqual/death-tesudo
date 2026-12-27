import type { IconStyle } from '../../lib/model';
import { openMenu, useHub } from '../../state/store';
import { itemMenu, openItem } from '../grid/actions';
import { TileIcon } from '../theming/TileIcon';

export function Dock({ iconStyle }: { iconStyle: IconStyle }) {
  const items = useHub((s) => s.snapshot!.items);
  const pinned = items.filter((i) => i.isDockPinned);
  if (!pinned.length) return null;
  return (
    <nav className="dock panel" aria-label="Dock">
      {pinned.map((item) => (
        <button key={item.id} type="button" className="btn btn-icon !h-12 !w-12" title={item.title} aria-label={`Dock: ${item.title}`} onClick={() => openItem(item)} onContextMenu={(e) => openMenu(e, itemMenu(item))}>
          <TileIcon item={item} style={iconStyle} size={26} />
        </button>
      ))}
    </nav>
  );
}
