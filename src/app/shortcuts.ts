import { useEffect } from 'react';
import { sortedWorkspaces } from '../lib/ops';
import { openDialog, setDialog, setWorkspace, toggleEditing, useHub } from '../state/store';

export function useShortcuts(): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const { snapshot } = useHub.getState();
      const dialog = openDialog();
      if (!snapshot) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (dialog && dialog.type !== 'palette') return;
        return setDialog(dialog?.type === 'palette' ? null : { type: 'palette' });
      }
      const target = e.target as HTMLElement;
      if (dialog || e.ctrlKey || e.metaKey || e.altKey || target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
      if (e.key === '/') {
        e.preventDefault();
        setDialog({ type: 'palette' });
      } else if (e.key.toLowerCase() === 'e') toggleEditing();
      else if (/^[1-9]$/.test(e.key)) {
        const workspace = sortedWorkspaces(snapshot)[Number(e.key) - 1];
        if (workspace) setWorkspace(workspace.id);
      }
    };
    // Na captura, para ver o estado antes que o menu, um campo ou o arraste tratem o mesmo Esc.
    const onEscape = (e: KeyboardEvent) => {
      const { editing, menu } = useHub.getState();
      if (e.key === 'Escape' && editing && !openDialog() && !menu && !(e.target as HTMLElement).closest('input') && !document.querySelector('[data-dragging]')) toggleEditing();
    };
    addEventListener('keydown', onKey);
    addEventListener('keydown', onEscape, true);
    return () => { removeEventListener('keydown', onKey); removeEventListener('keydown', onEscape, true); };
  }, []);
}
