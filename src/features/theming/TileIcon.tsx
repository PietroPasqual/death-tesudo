import { useEffect, useState } from 'react';
import { brandFor, monogram } from '../../lib/icons-catalog';
import type { IconStyle, Item } from '../../lib/model';
import { useHub } from '../../state/store';
import { luminance } from './apply';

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

export function TileIcon({ item, style, size = 36 }: { item: Item; style: IconStyle; size?: number }) {
  const upload = useAssetUrl(item.iconAssetId);
  if (style !== 'monogram') {
    if (upload) {
      return <img src={upload} alt="" width={size} height={size} draggable={false} style={{ borderRadius: 8, objectFit: 'contain', filter: style === 'mono' ? 'grayscale(1)' : undefined }} />;
    }
    const brand = brandFor(item.url);
    if (brand) {
      // Marcas quase pretas ou quase brancas seguem a cor do texto para não sumirem no fundo.
      const l = luminance(`#${brand.hex}`);
      const fill = style === 'color' && l > 0.04 && l < 0.75 ? `#${brand.hex}` : 'currentColor';
      return <svg width={size} height={size} viewBox="0 0 24 24" fill={fill} aria-hidden="true" style={{ flexShrink: 0 }}><path d={brand.path} /></svg>;
    }
  }
  const m = monogram(item.title, item.url);
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden="true" style={{ flexShrink: 0 }}>
      <rect width="40" height="40" rx="10" fill={style === 'mono' ? 'var(--s3)' : m.color} />
      <text x="20" y="26" textAnchor="middle" fontSize="16" fontWeight="700" fill={style === 'mono' ? 'var(--text)' : 'var(--on-monogram)'}>{m.text}</text>
    </svg>
  );
}
