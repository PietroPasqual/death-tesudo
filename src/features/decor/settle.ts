/**
 * Onde fica o meio de cada enfeite, em pixels, em uma fileira com `room` de largura.
 * A posição foi escolhida em uma fileira de `wide` pixels. Em uma mais estreita, o que estava
 * separado continua separado: os enfeites se afastam e, se ainda não couberem, encolhem juntos.
 */
export function settle(items: { x: number; width: number }[], room: number, wide: number): { at: number[]; scale: number } {
  if (!items.length || room <= 0) return { at: items.map(() => 0), scale: 1 };
  const order = items.map((_, i) => i).sort((a, b) => items[a]!.x - items[b]!.x);
  const width = (k: number) => items[order[k]!]!.width;
  const gaps = order.slice(1).map((_, k) => Math.min((items[order[k + 1]!]!.x - items[order[k]!]!.x) * wide, (width(k) + width(k + 1)) * 0.46));
  const widest = Math.max(...items.map((i) => i.width));
  const total = gaps.reduce((sum, gap) => sum + gap, (width(0) + width(order.length - 1)) / 2);
  const scale = Math.min(1, room / Math.max(total, widest));
  const spots = order.map((i) => items[i]!.x * room);
  spots.forEach((spot, k) => { spots[k] = Math.max(spot, (width(k) * scale) / 2, k ? spots[k - 1]! + gaps[k - 1]! * scale : 0); });
  for (let k = spots.length - 1; k >= 0; k--) {
    const next = k < spots.length - 1 ? spots[k + 1]! - gaps[k]! * scale : Infinity;
    spots[k] = Math.min(spots[k]!, room - (width(k) * scale) / 2, next);
  }
  const at: number[] = [];
  order.forEach((i, k) => { at[i] = spots[k]!; });
  return { at, scale };
}
