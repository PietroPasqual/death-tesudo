import { useEffect, useRef } from 'react';
import type { Piece } from '../../lib/model';
import { pieceName } from './drawings';

export interface Placed { piece: Piece; place: string; where: string }

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/**
 * Alças invisíveis sobre os enfeites do móvel. A página fica parada atrás do painel, então quem
 * recebe o arraste é o painel: cada alça segue o enfeite dela na tela.
 */
export function Arrange({ placed, selected, onSelect, onMove, onRemove }: {
  placed: Placed[]; selected: string; onSelect: (id: string) => void;
  onMove: (id: string, to: { place: string; x: number; y: number }, start: boolean) => void; onRemove: (id: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const drag = useRef<{ id: string; x: number; y: number; dx: number; dy: number; moved: boolean } | null>(null);
  useEffect(() => {
    let frame = 0;
    const follow = () => {
      frame = requestAnimationFrame(follow);
      const panel = box.current!.closest('dialog')!.getBoundingClientRect();
      for (const handle of box.current!.children as HTMLCollectionOf<HTMLElement>) {
        const r = document.querySelector(`[data-piece="${handle.dataset.for}"]`)?.getBoundingClientRect();
        const [x, y] = r ? [r.left + r.width / 2, r.top + r.height / 2] : [0, 0];
        const covered = !r || (x > panel.left && y > panel.top);
        const [w, h] = r ? [Math.max(r.width + 8, 36), Math.max(r.height + 8, 36)] : [0, 0];
        const css = covered ? 'visibility:hidden' : `translate:${x - w / 2}px ${y - h / 2}px;width:${w}px;height:${h}px`;
        if (handle.style.cssText !== css && handle.dataset.css !== css) { handle.style.cssText = css; handle.dataset.css = css; }
      }
    };
    follow();
    return () => cancelAnimationFrame(frame);
  }, []);

  /** A fileira mais perto do ponteiro: um adesivo pode ir para outra gaveta. */
  const rowAt = (place: string, y: number) => {
    const rows = [...document.querySelectorAll<HTMLElement>('[data-layer], .front[data-place]')].filter((row) => (row.dataset.layer === 'niche') === (place === 'niche'));
    const far = (row: HTMLElement) => { const r = row.getBoundingClientRect(); return Math.max(r.top - y, y - r.bottom, 0); };
    return rows.sort((a, b) => far(a) - far(b) || (b.dataset.layer ? 1 : 0) - (a.dataset.layer ? 1 : 0))[0];
  };

  return (
    <div ref={box} className="arrange">
      {[...placed].sort((a, b) => (a.piece.id < b.piece.id ? -1 : 1)).map(({ piece, place, where }) => (
        <button
          key={piece.id} type="button" data-for={piece.id} aria-pressed={selected === piece.id} aria-label={`${pieceName(piece.kind)} ${where}`}
          onClick={() => onSelect(piece.id)}
          onPointerDown={(e) => {
            const r = e.currentTarget.getBoundingClientRect();
            e.currentTarget.setPointerCapture(e.pointerId);
            drag.current = { id: piece.id, x: e.clientX, y: e.clientY, dx: r.left + r.width / 2 - e.clientX, dy: r.top + r.height / 2 - e.clientY, moved: false };
          }}
          onPointerMove={(e) => {
            const d = drag.current;
            if (!d || d.id !== piece.id || (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4)) return;
            const row = rowAt(place, e.clientY + d.dy);
            if (!row) return;
            const r = row.getBoundingClientRect();
            onMove(piece.id, { place: row.dataset.layer ?? row.dataset.place!, x: clamp((e.clientX + d.dx - r.left) / r.width), y: clamp((e.clientY + d.dy - r.top) / r.height) }, !d.moved);
            d.moved = true;
          }}
          onPointerUp={() => { drag.current = null; }}
          onPointerCancel={() => { drag.current = null; }}
          onKeyDown={(e) => {
            if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); onRemove(piece.id); return; }
            const [x, y] = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, -0.1], ArrowDown: [0, 0.1] }[e.key] ?? [];
            if (x === undefined || y === undefined) return;
            e.preventDefault();
            onMove(piece.id, { place, x: clamp(piece.x + x), y: clamp(piece.y + y) }, !e.repeat);
          }}
        />
      ))}
    </div>
  );
}
