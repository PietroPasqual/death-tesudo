import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { preloadScreens } from './app/screens';
import { boot } from './state/store';
import './styles.css';

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

async function afterFirstScreen(): Promise<void> {
  await preloadScreens();
  // Só depois das telas: a versão nova apaga os arquivos da antiga assim que assume.
  // Na extensão (chrome-extension:) não há service worker de PWA.
  if (import.meta.env.PROD && 'serviceWorker' in navigator && location.protocol.startsWith('http')) {
    await navigator.serviceWorker.register('./sw.js');
  }
}
void boot().then(() => {
  if ('requestIdleCallback' in window) requestIdleCallback(() => void afterFirstScreen(), { timeout: 3000 });
  else setTimeout(() => void afterFirstScreen(), 1000);
});
