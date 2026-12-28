import { lazy } from 'react';

const load = {
  palette: () => import('../features/command-palette/Palette'),
  item: () => import('../features/grid/ItemEditor'),
  look: () => import('../features/theming/Studio'),
  settings: () => import('./SettingsDialog'),
  widgets: () => import('../features/widgets/Widgets'),
};

export const Palette = lazy(load.palette);
export const ItemEditor = lazy(load.item);
export const Studio = lazy(load.look);
export const SettingsDialog = lazy(load.settings);
export const Widgets = lazy(load.widgets);
export const Desk = lazy(() => load.widgets().then((m) => ({ default: m.Desk })));

/**
 * Busca as telas que ainda não foram abertas. Elas passam a abrir na hora e continuam
 * funcionando se uma versão nova apagar os arquivos desta com a página aberta.
 */
export async function preloadScreens(): Promise<void> {
  for (const screen of [...Object.values(load), () => import('../storage/serialize'), () => import('../features/decor/Decor')]) await screen().catch(() => {});
}
