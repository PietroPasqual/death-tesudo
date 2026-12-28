import type { Wallpaper as W } from '../../lib/model';
import { useAssetUrl } from './TileIcon';

export function Wallpaper({ wallpaper: w }: { wallpaper: W }) {
  const image = useAssetUrl(w.kind === 'image' ? w.assetId : undefined);
  if (w.kind === 'none') return null;
  const veil = <div style={{ background: 'var(--s0)', opacity: w.scrim }} />;
  if (w.kind === 'pattern') return <div className="wallpaper" aria-hidden="true"><div className="pattern" data-pattern={w.value} />{veil}</div>;
  const background = w.kind === 'image' ? (image ? `url("${image}")` : undefined) : w.value;
  return (
    <div className="wallpaper" aria-hidden="true">
      <div style={{ background, backgroundSize: 'cover', backgroundPosition: 'center', filter: w.blur ? `blur(${w.blur}px)` : undefined, inset: -w.blur * 2 }} />
      {veil}
    </div>
  );
}
