/** Entalha as texturas dos móveis (madeira, aço, linho, ripas) em src/assets. Uso: node scripts/veios.mjs */
import { writeFileSync } from 'node:fs';
import { build } from 'vite';

const { output } = await build({ configFile: false, logLevel: 'silent', build: { write: false, minify: false, lib: { entry: 'src/features/vista/gravura.ts', formats: ['es'] } } }).then((r) => [r].flat()[0]);
const { carver } = await import(`data:text/javascript,${encodeURIComponent(output[0].code)}`);

/** Grava o ladrilho em dois tons: o corte escuro e a luz na beira dele. O que passa da borda reaparece do outro lado, sem emenda. */
function tile(name, width, height, cuts, lights) {
  const shape = (strokes) => strokes.map(([x, y, draw]) => [-width, 0, width].flatMap((dx) => [-height, 0, height].map((dy) => draw(x + dx, y + dy))).filter((d) => {
    const v = d.match(/-?[\d.]+/g).map(Number), xs = v.filter((_, i) => i % 2 === 0), ys = v.filter((_, i) => i % 2);
    return Math.max(...xs) > 0 && Math.min(...xs) < width && Math.max(...ys) > 0 && Math.min(...ys) < height;
  }).join('')).join('');
  const [dark, light, dx = 0, dy = 0] = lights;
  const cut = shape(cuts);
  const art = Array.isArray(dx)
    ? `<path d="${shape(dx)}" fill="#fff" fill-opacity="${light}"/><path d="${cut}" fill-opacity="${dark}"/>`
    : `<defs><path id="a" d="${cut}"/></defs><use href="#a" fill="#fff" fill-opacity="${light}" x="${dx}" y="${dy}"/><use href="#a" fill-opacity="${dark}"/>`;
  writeFileSync(`src/assets/veio-${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">${art}</svg>\n`);
}
/** O mesmo golpe em qualquer lugar: sorteia uma vez e só depois desloca. */
function fixed(k, w, h, wide, bend) {
  const [x1, y1, qx, qy, x2, y2, rx, ry] = k.cut(0, 0, w, h, wide, bend).match(/-?[\d.]+/g).map(Number);
  const n = (v) => Math.round(v * 10) / 10;
  return (x, y) => `M${n(x + x1)} ${n(y + y1)}Q${n(x + qx)} ${n(y + qy)} ${n(x + x2)} ${n(y + y2)}Q${n(x + rx)} ${n(y + ry)} ${n(x + x1)} ${n(y + y1)}Z`;
}

// Madeira: veios longos em fileiras e, uma vez em cada altura de gaveta, as ondas em ponta da tábua serrada.
{
  const k = carver(41), W = 1180, H = 240, flames = [[430, 27, 1], [800, 147, -1]], strokes = [];
  for (let row = 0; row < 24; row++) {
    for (let x = k.between(-60, 40); x < W - 60;) {
      const long = k.between(70, 230), y = row * 10 + k.between(-2.4, 2.4);
      const near = flames.find(([fx, fy, way]) => { const from = Math.min(fx - way * 40, fx + way * 190), to = Math.max(fx - way * 40, fx + way * 190); return Math.abs(fy - y) < 26 && x < to && x + long > from; });
      if (!near) strokes.push([x, y, fixed(k, long, k.between(-2, 2), k.between(0.7, 2.3), k.between(-3, 3))]);
      x += long + k.between(10, 60);
    }
  }
  for (const [x, y, way] of flames) for (let i = 0; i < 4; i++) {
    // Duas parábolas de pontas iguais: a goiva abre no bico e some nas pontas.
    const half = 4 + i * 6, end = x + way * (74 + i * 26 + k.between(-6, 6)), bico = x - way * i * 14, lean = k.between(-1, 1) * i, wide = 8 - i;
    strokes.push([0, 0, (dx, dy) => { const n = (v) => Math.round(v * 10) / 10, q = (at) => n(dx + 2 * at - end); return `M${n(end + dx)} ${n(y - half + dy)}Q${q(bico)} ${n(y + lean + dy)} ${n(end + dx)} ${n(y + half + dy)}Q${q(bico + way * wide / 2)} ${n(y + lean + dy)} ${n(end + dx)} ${n(y - half + dy)}Z`; }]);
  }
  tile('madeira', W, H, strokes, [0.5, 0.13, 0, 1.3]);
}
/** Faixa reta de cantos vivos, para reflexo e volume. */
const band = (w, h, skew = 0) => (x, y) => `M${x + skew} ${y}L${x + skew + w} ${y}L${x + w} ${y + h}L${x} ${y + h}Z`;

// Aço: escovado bem fino numa direção só, e o reflexo em faixas de quina reta.
{
  const k = carver(7), strokes = [], H = 120;
  for (let row = 0; row < 30; row++) for (let x = k.between(-40, 60); x < 620;) { const long = k.between(90, 300); if (k.random() > 0.3) strokes.push([x, row * 4 + 2, fixed(k, long, 0, k.between(0.3, 0.6), 0)]); x += long + k.between(20, 90); }
  const shine = [[96, 74], [184, 16], [430, 40]].map(([x, w]) => [x, 0, band(w, H, 60)]);
  tile('aco', 640, H, strokes, [0.4, 0.06, shine]);
}
// Linho: fio de cima e fio de baixo; a luz pega em cada fio que passa por cima.
{
  const k = carver(11), cuts = [], over = [];
  for (let r = 0; r < 14; r++) for (let c = 0; c < 14; c++) {
    const x = c * 6, y = r * 6, flat = (r + c) % 2;
    cuts.push([x + (flat ? 0.2 : 5.6), y + (flat ? 5.6 : 0.2), fixed(k, flat ? 5.6 : 0, flat ? 0 : 5.6, k.between(1, 1.5), 0)]);
    over.push([x + (flat ? 0.4 : 2.6), y + (flat ? 2.6 : 0.4), fixed(k, flat ? 5.2 : 0, flat ? 0 : 5.2, k.between(1.6, 2.6), 0)]);
  }
  tile('linho', 84, 84, cuts, [0.34, 0.1, over]);
}
// Ripas: sulco fundo, um lado na luz e o outro na sombra.
{
  const k = carver(29), cuts = [], lit = [];
  for (let c = 0; c < 12; c++) {
    cuts.push([c * 18, 0, band(k.between(2, 2.8), 216)], [c * 18 + 16.2, 0, band(0.8, 216)]);
    lit.push([c * 18 + 3.6, 0, band(2.4, 216)]);
    if (k.random() > 0.55) cuts.push([c * 18 + k.between(9, 13), k.between(0, 180), fixed(k, k.between(-1, 1), k.between(20, 44), k.between(0.5, 0.9), 0)]);
  }
  tile('ripas', 216, 216, cuts, [0.46, 0.09, lit]);
}
