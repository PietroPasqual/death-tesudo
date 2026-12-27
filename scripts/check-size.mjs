// RNF-02: bundle inicial (o que o index.html carrega) abaixo de 150 KB gzip.
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const html = readFileSync('dist/index.html', 'utf8');
const files = [...html.matchAll(/(?:src|href)="\.\/((?:assets\/[^"]+|boot)\.(?:js|css))"/g)].map((m) => m[1]);
let total = 0;
for (const f of files) {
  const size = gzipSync(readFileSync(`dist/${f}`)).length;
  total += size;
  console.log(`${(size / 1024).toFixed(1).padStart(7)} KB  ${f}`);
}
console.log(`${(total / 1024).toFixed(1).padStart(7)} KB  total inicial (limite 150)`);
if (total > 150 * 1024) process.exit(1);
