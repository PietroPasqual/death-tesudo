/**
 * Desenho com cara de xilogravura: tudo é recorte. As bordas saem em facetas curtas, como a faca
 * deixa na madeira, e os claros são golpes de goiva, finos nas pontas. O sorteio tem semente:
 * o desenho é sempre o mesmo.
 */
export type Point = readonly [x: number, y: number];

export function carver(seed: number) {
  let state = seed;
  const random = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
  const between = (a: number, b: number) => a + random() * (b - a);
  const n = (v: number) => Math.round(v * 10) / 10;

  /** Recorta a figura, tremendo a mão até `slip` a cada `step`. */
  const block = (points: readonly Point[], slip = 1.6, step = 26) => {
    let path = '';
    points.forEach(([x, y], i) => {
      const [nx, ny] = points[(i + 1) % points.length]!;
      const cuts = Math.max(1, Math.round(Math.hypot(nx - x, ny - y) / step));
      for (let c = 0; c < cuts; c++) path += `${path ? 'L' : 'M'}${n(x + ((nx - x) * c) / cuts + between(-slip, slip))} ${n(y + ((ny - y) * c) / cuts + between(-slip, slip))}`;
    });
    return `${path}Z`;
  };
  const box = (x: number, y: number, w: number, h: number, slip?: number, step?: number) => block([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], slip, step);

  /** Um golpe de goiva: entra fino, abre e sai fino. */
  const cut = (x1: number, y1: number, x2: number, y2: number, wide: number) => {
    const dx = x2 - x1, dy = y2 - y1, long = Math.hypot(dx, dy) || 1;
    const at = (t: number, side: number): string => `${n(x1 + dx * t - (dy / long) * side)} ${n(y1 + dy * t + (dx / long) * side)}`;
    const w = wide / 2, open = between(0.2, 0.42), shut = between(0.6, 0.85);
    return `M${at(0, 0)}L${at(open, w)}L${at(shut, w * between(0.6, 1.1))}L${at(1, 0)}L${at(shut, -w * between(0.5, 1))}L${at(open, -w * between(0.7, 1.1))}Z`;
  };

  /** Raios abertos em volta de uma janela acesa. */
  const rays = (x: number, y: number, w: number, h: number, reach: number) => {
    let path = '';
    const ray = (px: number, py: number, dx: number, dy: number) => {
      const long = reach * between(0.55, 1), gap = 4;
      path += cut(px + dx * gap, py + dy * gap, px + dx * (gap + long), py + dy * (gap + long), between(2.4, 3.8));
    };
    for (let t = 0.04; t < 1; t += 0.13) { const lean = (t - 0.5) * 0.9; ray(x + w * t, y, lean, -1); }
    for (let t = 0.06; t < 1; t += 0.17) { const lean = (t - 0.5) * 0.7; ray(x, y + h * t, -1, lean); ray(x + w, y + h * t, 1, lean); }
    return path;
  };

  /** Pinheiro de cordel: um lado mais cheio que o outro, copa em dentes. */
  const pine = (x: number, floor: number, tall: number) => {
    const wide = tall * between(0.24, 0.32), rows = Math.max(3, Math.round(tall / 26));
    const left: Point[] = [], right: Point[] = [];
    let cuts = '';
    for (let r = 0; r < rows; r++) {
      const y = floor - tall + (tall * 0.94 * (r + 1)) / rows, reach = (wide * (r + 1)) / rows;
      const l = reach * between(0.8, 1.12), k = reach * between(0.8, 1.12), drop = between(-2, 3);
      left.push([x - l, y + drop], [x - l * 0.42, y - 2]);
      right.push([x + k, y - drop], [x + k * 0.42, y - 2]);
      if (tall > 60) for (let c = 0; c < 2 + r; c++) { const o = between(0.05, 0.78) * k; cuts += cut(x + o * 0.35, y - (tall / rows) * between(0.5, 0.9), x + o, y - between(3, 7), between(1.4, 2.4)); }
    }
    const trunk = Math.max(1.6, wide * 0.1);
    return { shape: block([[x + between(-1, 1), floor - tall], ...right.slice(0, -1), [x + trunk, floor - tall * 0.05], [x + trunk, floor + 2], [x - trunk, floor + 2], [x - trunk, floor - tall * 0.05], ...left.slice(0, -1).reverse()], Math.min(1, tall / 90), 40), cuts };
  };
  const woods = (trees: readonly Point[], floor: number) => trees.map(([x, tall]) => pine(x, floor, tall)).reduce((all, p) => ({ shape: all.shape + p.shape, cuts: all.cuts + p.cuts }), { shape: '', cuts: '' });

  /** Falhas da tinta: pontinhos onde o papel aparece. */
  const specks = (x: number, y: number, w: number, h: number, many: number) => Array.from({ length: many }, () => { const px = x + random() * w, py = y + random() * h, s = between(0.7, 1.9); return `M${n(px)} ${n(py)}l${n(s)} ${n(s * 0.4)} ${n(-s * 0.5)} ${n(s)}z`; }).join('');

  return { random, between, block, box, cut, rays, woods, specks };
}
