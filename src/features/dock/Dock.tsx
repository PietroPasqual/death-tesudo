import { useMemo, useRef } from 'react';
import { useSideScroll } from '../../components/ui/side-scroll';
import type { IconStyle, Item } from '../../lib/model';
import * as ops from '../../lib/ops';
import { openMenu, useHub } from '../../state/store';
import { itemMenu, openItem } from '../grid/actions';
import { TileIcon } from '../theming/TileIcon';

export function Dock({ iconStyle }: { iconStyle: IconStyle }) {
  const snapshot = useHub((s) => s.snapshot!);
  const pinned = useMemo(() => ops.dockOf(snapshot), [snapshot]);
  return pinned.length ? <Row pinned={pinned} iconStyle={iconStyle} /> : null;
}

function Row({ pinned, iconStyle }: { pinned: Item[]; iconStyle: IconStyle }) {
  const row = useRef<HTMLElement>(null);
  useSideScroll(row);
  return (
    <nav ref={row} className="dock" aria-label="Dock">
      {pinned.map((item) => (
        <button key={item.id} type="button" className="dock-item" title={item.title} aria-label={`Dock: ${item.title}`} onClick={() => openItem(item)} onContextMenu={(e) => openMenu(e, itemMenu(item))}>
          <TileIcon item={item} style={iconStyle} size={34} />
        </button>
      ))}
    </nav>
  );
}
