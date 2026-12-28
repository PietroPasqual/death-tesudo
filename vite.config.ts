import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { VitePWA } from 'vite-plugin-pwa';

export const CSP =
  "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; " +
  "connect-src 'self'; worker-src 'self'; manifest-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'";

// A CSP só entra no build: o servidor de desenvolvimento precisa de scripts inline.
const csp = (): Plugin => ({
  name: 'hub-csp',
  apply: 'build',
  transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
});

export default defineConfig({
  base: './',
  plugins: [
    react(),
    tailwindcss(),
    csp(),
    VitePWA({
      injectRegister: false,
      includeAssets: ['boot.js', 'icon.svg', 'icon-192.png', 'icon-512.png'],
      manifest: {
        name: 'Kabin', short_name: 'Kabin', description: 'Um canto só seu para apps, notas e links, 100% local', lang: 'pt-BR',
        start_url: './', scope: './', display: 'standalone', background_color: '#161c1d', theme_color: '#161c1d',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
        ],
      },
      // Sem skipWaiting a versão nova espera fechar todas as abas da Kabin, o que no celular quase nunca acontece.
      workbox: { skipWaiting: true, clientsClaim: true, globPatterns: ['**/*.{js,css,html,svg,png,woff2}'], globIgnores: ['share.png', '**/{special-elite,patrick-hand,zilla-slab}*'], navigateFallback: 'index.html',
        // As letras opcionais só são baixadas por quem escolhe uma; depois disso funcionam sem internet.
        runtimeCaching: [{ urlPattern: /\/assets\/(special-elite|patrick-hand|zilla-slab)[^/]*\.woff2$/, handler: 'CacheFirst', options: { cacheName: 'letras' } }],
      },
    }),
  ],
  build: { target: 'es2022', modulePreload: { polyfill: false } },
  test: { include: ['tests/**/*.test.ts'] },
});
