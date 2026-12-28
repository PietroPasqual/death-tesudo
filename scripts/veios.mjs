/** Entalha as texturas dos móveis (madeira, aço, linho, ripas) em src/assets. Uso: node scripts/veios.mjs */
import { writeFileSync } from 'node:fs';
import { build } from 'vite';

const { output } = await build({ configFile: false, logLevel: 'silent', build: { write: false, minify: false, lib: { entry: 'src/features/vista/gravura.ts', formats: ['es'] } } }).then((r) => [r].flat()[0]);
const { carver } = await import(`data:text/javascript,${encodeURIComponent(output[0].code)}`);

/** Grava o ladrilho; o que passa da borda reaparece do outro lado, então não há emenda. */
function tile(name, width, height, strokes) {
  const path = strokes.map(([x, y, draw]) => [-width, 0, width].flatMap((dx) => [-height, 0, height].map((dy) => draw(x + dx, y + dy))).filter((d) => {
    const v = d.match(/-?[\d.]+/g).map(Number), xs = v.filter((_, i) => i % 2 === 0), ys = v.filter((_, i) => i % 2);
    return Math.max(...xs) > 0 && Math.min(...xs) < width && Math.max(...ys) > 0 && Math.min(...ys) < height;
  }).join('')).join('');
  writeFileSync(`src/assets/veio-${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"><path d="${path}"/></svg>\n`);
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
    const half = 4 + i * 6, end = x + way * (74 + i * 26 + k.between(-6, 6)), bico = x - way * i * 14, lean = k.between(-1, 1) * i, wide = 5.2 - i * 0.7;
    strokes.push([0, 0, (dx, dy) => { const n = (v) => Math.round(v * 10) / 10, q = (at) => n(dx + 2 * at - end); return `M${n(end + dx)} ${n(y - half + dy)}Q${q(bico)} ${n(y + lean + dy)} ${n(end + dx)} ${n(y + half + dy)}Q${q(bico + way * wide / 2)} ${n(y + lean + dy)} ${n(end + dx)} ${n(y - half + dy)}Z`; }]);
  }
  tile('madeira', W, H, strokes);
}
// Aço: riscos retos e finos, todos na mesma direção.
{
  const k = carver(7), strokes = [];
  for (let row = 0; row < 26; row++) for (let x = k.between(-40, 60); x < 460;) { const long = k.between(40, 190); strokes.push([x, row * 5 + 2, fixed(k, long, 0, k.between(0.35, 0.8), 0)]); x += long + k.between(14, 110); }
  tile('aco', 480, 130, strokes);
}
// Linho: pontos curtos, um deitado e um em pé.
{
  const k = carver(11), strokes = [];
  for (let r = 0; r < 12; r++) for (let c = 0; c < 12; c++) { const x = c * 7, y = r * 7, flat = (r + c) % 2; strokes.push([x + (flat ? 0.6 : 3.5), y + (flat ? 3.5 : 0.6), fixed(k, flat ? 5.8 : k.between(-0.5, 0.5), flat ? k.between(-0.5, 0.5) : 5.8, k.between(0.6, 1), 0)]); }
  tile('linho', 84, 84, strokes);
}
// Ripas: um sulco fundo entre uma e outra, e um veio aqui e ali.
{
  const k = carver(29), strokes = [];
  for (let c = 0; c < 10; c++) { for (let r = 0; r < 2; r++) strokes.push([c * 20 + 2, r * 110 - 6, fixed(k, k.between(-0.6, 0.6), 122, k.between(1.6, 2.4), k.between(-0.5, 0.5))]); for (let r = 0; r < 3; r++) if (k.random() > 0.35) strokes.push([c * 20 + k.between(8, 17), k.between(0, 200), fixed(k, k.between(-1, 1), k.between(16, 46), k.between(0.5, 1), k.between(-1, 1))]); }
  tile('ripas', 200, 220, strokes);
}
