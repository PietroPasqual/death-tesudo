import { itemUrl, type Item } from '../../lib/model';
import { openUrl } from '../../lib/open';
import * as ops from '../../lib/ops';
import { apply, removeWithUndo, setDialog, toast, useHub, type MenuEntry } from '../../state/store';

export function openItem(item: Item, url = itemUrl(item)): void {
  const { openInNewTab } = useHub.getState().snapshot!.settings.behavior;
  apply((s) => ops.recordOpen(s, item.id), { touch: false });
  if (!openUrl(url, openInNewTab)) toast('O navegador bloqueou a abertura. Permita pop-ups para este site.');
}

export function openRoutine(items: Item[]): void {
  const blocked = items.filter((item) => !openUrl(itemUrl(item))).length;
  if (blocked) toast(`${blocked} de ${items.length} links foram bloqueados. Permita pop-ups para este site.`, undefined, 8000);
}

export const setDock = (id: string, isDockPinned: boolean) => apply((s) => ({ ...s, items: ops.patch(s.items, id, { isDockPinned }) }));

export const itemMenu = (item: Item): MenuEntry[] => [
  { label: 'Abrir', run: () => openItem(item) },
  ...item.subLinks.map((l) => ({ label: `↳ ${l.label}`, run: () => openItem(item, l.url) })),
  ...item.environments.map((e) => ({ label: `Ambiente: ${e.label}`, run: () => openItem(item, e.url) })),
  { label: item.isDockPinned ? 'Desafixar do Dock' : 'Fixar no Dock', run: () => setDock(item.id, !item.isDockPinned) },
  { label: 'Editar', run: () => setDialog({ type: 'item', id: item.id }) },
  { label: 'Duplicar', run: () => apply((s) => ops.duplicateItem(s, item.id)) },
  { label: 'Remover', run: () => removeWithUndo(ops.removeItem(useHub.getState().snapshot!, item.id)) },
];
