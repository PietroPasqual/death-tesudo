import { create } from 'zustand';
import type { HubSnapshot } from '../lib/model';
import * as ops from '../lib/ops';
import { IndexedDBAdapter } from '../storage/indexeddb';
import { move } from './motion';

export const adapter = new IndexedDBAdapter();

export type Dialog =
  | { type: 'item'; id?: string; groupId?: string }
  | { type: 'settings'; tab?: 'data' }
  | { type: 'widgets'; focus?: 'notes' }
  | { type: 'look'; groupId?: string; code?: string }
  | { type: 'palette' }
  | null;

export interface Toast { id: number; message: string; action?: { label: string; run: () => void }; ms: number }
export interface MenuEntry { label: string; run: () => void }

interface State {
  ready: boolean;
  error: string | null;
  snapshot: HubSnapshot | null;
  workspaceId: string;
  editing: boolean;
  dialog: Dialog;
  toasts: Toast[];
  /** Período que o painel de personalizar está mostrando; `null` segue o relógio. */
  night: boolean | null;
  menu: { x: number; y: number; entries: MenuEntry[] } | null;
}

export const useHub = create<State>(() => ({
  ready: false, error: null, snapshot: null, workspaceId: '', editing: false, dialog: null, toasts: [], night: null, menu: null,
}));

const channel = typeof BroadcastChannel === 'undefined' ? null : new BroadcastChannel('hub-sync');
/** Chamado depois de cada gravação, desta aba ou de outra (usado pelo Vault). */
export const afterWrite = new Set<() => void>();
adapter.onSaved = () => {
  channel?.postMessage('changed');
  afterWrite.forEach((fn) => fn());
};

const resolveWorkspace = (s: HubSnapshot | null, wanted: string) =>
  s?.workspaces.find((w) => w.id === wanted)?.id ??
  s?.workspaces.find((w) => w.id === s.settings.defaultWorkspaceId)?.id ??
  s?.workspaces[0]?.id ??
  '';

let revision = 0;
export async function reload(show = (commit: () => void): void | Promise<void> => commit()): Promise<void> {
  // Se houve edição durante a leitura, o resultado está velho: lê de novo.
  let snapshot, seen;
  do {
    seen = revision;
    snapshot = await adapter.loadSnapshot();
  } while (seen !== revision);
  await show(() => useHub.setState((st) => ({ snapshot, ready: true, workspaceId: resolveWorkspace(snapshot, st.workspaceId) })));
}

export async function boot(): Promise<void> {
  channel?.addEventListener('message', () => void reload().then(() => afterWrite.forEach((fn) => fn())));
  try {
    await reload();
    apply(ops.dropUnusedAssets, { touch: false });
    void navigator.storage?.persist?.();
  } catch (e) {
    useHub.setState({ ready: true, error: `Não foi possível abrir o banco local. ${(e as Error).message}` });
  }
}

export function toast(message: string, action?: Toast['action'], ms = 5000): void {
  const id = Date.now() + Math.random();
  useHub.setState((st) => ({ toasts: [...st.toasts.slice(-3), { id, message, action, ms }] }));
  setTimeout(() => dismiss(id), ms);
}
export const dismiss = (id: number) => useHub.setState((st) => ({ toasts: st.toasts.filter((t) => t.id !== id) }));

/** Única porta de escrita: atualiza a tela na hora e grava em segundo plano. */
export function apply(change: (s: HubSnapshot) => HubSnapshot, { touch = true } = {}): void {
  const current = useHub.getState().snapshot;
  if (!current) return;
  let next = change(current);
  if (next === current) return;
  if (touch) next = { ...next, settings: { ...next.settings, lastChangeAt: Date.now() } };
  revision++;
  useHub.setState((st) => ({ snapshot: next, workspaceId: resolveWorkspace(next, st.workspaceId) }));
  adapter.saveSnapshot(next, current).catch((e: Error) => {
    toast(`Falha ao salvar: ${e.message}`);
    void reload();
  });
}

export async function createHub(snapshot: HubSnapshot): Promise<void> {
  await adapter.replaceSnapshot(snapshot);
  await reload((commit) => move('enter', commit));
}

export async function wipeHub(): Promise<void> {
  await adapter.db.delete();
  channel?.postMessage('changed');
}

/** Como `apply`, mas o que mudou de lugar desliza até a nova posição. */
export const rearrange = (change: (s: HubSnapshot) => HubSnapshot) => void move('layout', () => apply(change));

export const removeWithUndo = (remove: (s: HubSnapshot) => ops.Removal | null) => void move('layout', () => {
  const removal = remove(useHub.getState().snapshot!);
  if (!removal) return;
  apply(() => removal.snapshot);
  toast(`"${removal.label}" removido`, { label: 'Desfazer', run: () => rearrange(removal.restore) });
});

let asked = 0;
let closing = false;
/** A tela aberta. Uma que já está saindo não conta: o próximo atalho não pode se perder. */
export const openDialog = (): Dialog => (closing ? null : useHub.getState().dialog);
export function setDialog(dialog: Dialog): void {
  const id = ++asked;
  // Se outra tela foi pedida enquanto esta fechava, vale a última.
  closing = !dialog;
  const commit = () => {
    if (id !== asked) return;
    closing = false;
    useHub.setState({ dialog, menu: null });
  };
  if (dialog || !useHub.getState().dialog) return commit();
  // A tela que sai solta o teclado; ao terminar, o foco volta para quem a abriu.
  (document.activeElement as HTMLElement | null)?.blur();
  void move('dialog', commit);
}

export function setWorkspace(workspaceId: string): void {
  const { snapshot, workspaceId: current } = useHub.getState();
  if (workspaceId === current) return;
  const at = (id: string) => ops.sortedWorkspaces(snapshot!).findIndex((w) => w.id === id);
  document.documentElement.style.setProperty('--dir', at(workspaceId) < at(current) ? '-1' : '1');
  void move('workspace', () => {
    useHub.setState({ workspaceId, menu: null });
    // Se a página estava rolada, as guias continuam presas onde o dedo está.
    scrollTo(0, Math.min(scrollY, document.querySelector<HTMLElement>('.arquivo')?.offsetTop ?? 0));
  });
}
export const toggleEditing = () => void move('layout', () => useHub.setState((st) => ({ editing: !st.editing, menu: null })));
export const openMenu = (e: { clientX: number; clientY: number; detail: number; type: string; currentTarget: Element; preventDefault(): void }, entries: MenuEntry[]) => {
  e.preventDefault();
  // Pelo teclado o clique não tem posição: o menu abre junto do botão.
  const box = e.type === 'click' && !e.detail ? e.currentTarget.getBoundingClientRect() : null;
  useHub.setState({ menu: { x: box?.left ?? e.clientX, y: box?.bottom ?? e.clientY, entries } });
};
