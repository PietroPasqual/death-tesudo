import { useEffect, useState, type CSSProperties } from 'react';
import { brandFor, monogram } from '../../lib/icons-catalog';
import type { IconStyle, Item } from '../../lib/model';
import { useHub } from '../../state/store';
import { contrast, luminance } from './apply';

export function useAssetUrl(assetId?: string): string | undefined {
  const blob = useHub((s) => s.snapshot?.assets.find((a) => a.id === assetId)?.blob);
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!blob) return setUrl(undefined);
    const next = URL.createObjectURL(blob);
    setUrl(next);
    return () => URL.revokeObjectURL(next);
  }, [blob]);
  return url;
}

/** Cor da pasta do app. Marcas quase pretas ou quase brancas não têm cor própria: usam a pasta de papel. */
export function folderColor(item: Item, style: IconStyle): string | undefined {
  if (style === 'mono') return undefined;
  const brand = style === 'color' ? brandFor(item.url) : undefined;
  if (!brand) return monogram(item.title, item.url).color;
  const l = luminance(`#${brand.hex}`);
  return l > 0.04 && l < 0.75 ? `#${brand.hex}` : undefined;
}

/** O ícone da Kabin: uma pasta com aba, na cor da marca, com o símbolo ou as iniciais na frente. */
export function TileIcon({ item, style, size = 34 }: { item: Item; style: IconStyle; size?: number }) {
  const upload = useAssetUrl(item.iconAssetId);
  if (upload && style !== 'monogram') {
    return <img src={upload} alt="" width={size} height={size} draggable={false} style={{ borderRadius: 'var(--img-r)', objectFit: 'contain', flexShrink: 0, filter: style === 'mono' ? 'grayscale(1)' : undefined }} />;
  }
  const brand = style === 'monogram' ? undefined : brandFor(item.url);
  const color = folderColor(item, style);
  const dark = color?.startsWith('#') && contrast(color, '#ffffff') < 3;
  const colors = color ? { '--folder': color, '--glyph': dark ? 'var(--on-folder-light)' : 'var(--on-folder)' } : {};
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" className="folder" style={colors as CSSProperties}>
      <path className="folder-back" d="M2 8a3 3 0 0 1 3-3h10.5a3 3 0 0 1 2.3 1.1L20.500 9H35a3 3 0 0 1 3 3v10H2z" />
      <path className="folder-sheet" d="M6 14h28v14H6z" />
      <g className="folder-lid">
      <rect className="folder-chip" x="1" y="1" width="38" height="38" />
      <path className="folder-front" d="M2 13h36v20a3 3 0 0 1-3 3H5a3 3 0 0 1-3-3z" />
      {brand ? (
        <path className="folder-glyph" transform="translate(10.2 14.7) scale(.82)" d={brand.path} />
      ) : (
        <text className="folder-glyph" x="20" y="30.5" textAnchor="middle" fontSize="17" fontWeight="600">{monogram(item.title, item.url).text}</text>
      )}
      </g>
    </svg>
  );
}
