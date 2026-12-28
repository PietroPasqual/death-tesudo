import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Piece, StickerId } from '../../lib/model';
import { isDark } from '../../lib/sky';
import { useHub } from '../../state/store';
import { onAccent } from '../theming/apply';
import { useAssetUrl } from '../theming/TileIcon';
import { isThing, STICKER, THING, type Life } from './drawings';
import { settle } from './settle';

/** Largura em que as posições foram pensadas; ver `settle`. */
const WIDE = { niche: 1080, front: 760 };

export function StickerArt({ piece, url }: { piece: Pick<Piece, 'kind' | 'color' | 'text'>; url?: string }) {
  if (piece.kind === 'fita') {
    const color = piece.color || '#1f4f8f';
    return <span className="tape" style={{ background: color, color: onAccent(color) }}>{piece.text || 'fita'}</span>;
  }
  if (piece.kind === 'imagem') return url ? <img src={url} alt="" draggable={false} /> : null;
  const { color, art, cut } = STICKER[piece.kind as Exclude<StickerId, 'fita' | 'imagem'>];
  return <svg viewBox="0 0 48 48" width="48" height="48" className="art sticker-art" style={{ '--c': piece.color || color } as CSSProperties}><g className="cut">{cut}</g>{art}</svg>;
}

export const STILL: Life = { growth: 1, asleep: false, lit: false, steam: true };
export function ThingArt({ piece, life = STILL }: { piece: Pick<Piece, 'kind' | 'color' | 'flip'>; life?: Life }) {
  if (!isThing(piece.kind)) return null;
  const { w, h, color, draw } = THING[piece.kind];
  return <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} className="art" style={{ '--c': piece.color || color, scale: piece.flip ? '-1 1' : undefined } as CSSProperties}>{draw(life)}</svg>;
}

/** Fileira onde os enfeites ficam. Mede o próprio espaço e distribui; ver `settle`. */
function Layer({ place, pieces, className, children }: { place: string; pieces: Piece[]; className: string; children: (piece: Piece) => ReactNode }) {
  const ref = useRef<HTMLSpanElement>(null);
  // Só o que chega depois cai no lugar com animação.
  const known = useRef(new Set(pieces.map((p) => p.id)));
  const [room, setRoom] = useState(0);
  const [widths, setWidths] = useState<Record<string, number>>({});
  useLayoutEffect(() => {
    const row = ref.current!;
    const measure = () => {
      setRoom(row.clientWidth);
      const next: Record<string, number> = {};
      for (const el of row.querySelectorAll<HTMLElement>('[data-piece]')) next[el.dataset.piece!] = el.offsetWidth;
      setWidths((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    row.querySelectorAll('[data-piece]').forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [pieces]);
  const { at, scale } = settle(pieces.map((p) => ({ x: p.x, width: (widths[p.id] ?? 48) * p.size })), room, className === 'niche-row' ? WIDE.niche : WIDE.front);
  return (
    <span ref={ref} className={className} data-layer={place}>
      {pieces.map((p, i) => (
        <span key={p.id} className="piece" data-piece={p.id} data-kind={p.kind} data-new={!known.current.has(p.id)} style={{ left: at[i], '--y': p.y, '--size': p.size * scale, '--angle': `${p.angle}deg` } as CSSProperties}>{children(p)}</span>
      ))}
    </span>
  );
}

function Sticker({ piece }: { piece: Piece }) {
  return <StickerArt piece={piece} url={useAssetUrl(piece.assetId)} />;
}
export const Stickers = ({ place, pieces }: { place: string; pieces: Piece[] }) => (
  <Layer place={place} pieces={pieces} className="stickers">{(p) => <Sticker piece={p} />}</Layer>
);

/** Quanto a planta cresceu: conta quantas vezes os apps já foram abertos por aqui. */
const useGrowth = () => useHub((s): Life['growth'] => {
  const opened = s.snapshot!.items.reduce((sum, i) => sum + i.clickCount, 0);
  return opened >= 150 ? 2 : opened >= 25 ? 1 : 0;
});

function useHour(): number {
  const [hour, setHour] = useState(() => new Date().getHours());
  useEffect(() => {
    const timer = setInterval(() => setHour(new Date().getHours()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return hour;
}

function Thing({ piece, life }: { piece: Piece; life: Omit<Life, 'lit' | 'url'> & { dark: boolean } }) {
  const url = useAssetUrl(piece.assetId);
  const [lit, setLit] = useState(life.dark);
  const [awake, setAwake] = useState(0);
  // A luz acompanha a noite; quem apagar à mão manda até a próxima virada.
  useEffect(() => setLit(life.dark), [life.dark]);
  useEffect(() => {
    if (!awake) return;
    const timer = setTimeout(() => setAwake(0), 4000);
    return () => clearTimeout(timer);
  }, [awake]);
  const art = <ThingArt piece={piece} life={{ ...life, url, lit, asleep: life.asleep && !awake }} />;
  if (piece.kind === 'luminaria') return <button type="button" className="thing" aria-pressed={lit} aria-label="Luminária acesa" title={lit ? 'Apagar' : 'Acender'} onClick={() => setLit(!lit)}>{art}</button>;
  if (piece.kind === 'gato') return <button type="button" className="thing" data-happy={!!awake} aria-label="Fazer carinho no gato" title="Fazer carinho" onClick={() => setAwake(awake + 1)}>{art}</button>;
  return <span className="thing" aria-hidden="true">{art}</span>;
}

/** Vão aberto no móvel. O que está nele reage à hora e ao uso do hub. */
export function Niche({ pieces }: { pieces: Piece[] }) {
  const hour = useHour();
  const growth = useGrowth();
  const dark = isDark(hour);
  const life = { growth, dark, asleep: hour >= 22 || hour < 7, steam: hour >= 6 && hour < 11 };
  return (
    <div className="niche" role="group" aria-label="Nicho do móvel">
      <Layer place="niche" pieces={pieces} className="niche-row">{(p) => <Thing piece={p} life={life} />}</Layer>
    </div>
  );
}
