import { cp, readFile, readdir, rm, writeFile } from 'node:fs/promises';

await rm('dist-extension', { recursive: true, force: true });
await cp('dist', 'dist-extension', { recursive: true });
for (const file of await readdir('dist-extension')) {
  if (/^(sw\.js|workbox-.*\.js|manifest\.webmanifest|_headers)$/.test(file)) await rm(`dist-extension/${file}`);
}
const html = await readFile('dist-extension/index.html', 'utf8');
await writeFile('dist-extension/index.html', html.replace(/<link rel="manifest"[^>]*>/, ''));
await cp('extension/manifest.json', 'dist-extension/manifest.json');
console.log('Extensão pronta em dist-extension/');
