import { flushSync } from 'react-dom';

/** O que está mudando de lugar; o CSS escolhe o movimento por `html[data-move]`. */
export type Move = 'workspace' | 'layout' | 'dialog' | 'enter';

let queue: (() => void)[] | null = null;
let last: ViewTransition | null = null;

/** Se o elemento focado sumiu, o foco vai para o vizinho em vez de se perder. */
function keepingFocus(commit: () => void): void {
  const focused = document.activeElement;
  const tile = focused?.closest('.tile');
  const near = [tile?.nextElementSibling, tile?.previousElementSibling, focused?.closest('.gaveta')];
  commit();
  if (!tile || focused!.isConnected) return;
  near.find((el) => el?.isConnected)?.querySelector<HTMLElement>('.tile-main, .pull')?.focus({ preventScroll: true });
}

/** Durante a animação o navegador entrega o clique ao <html>. Aqui ele encerra a animação e segue para o botão sob o cursor. */
function forwardClick(e: MouseEvent): void {
  if (!last || e.target !== document.documentElement) return;
  last.skipTransition();
  const target = document.elementFromPoint(e.clientX, e.clientY);
  if (!(target instanceof Element) || target === document.documentElement) return;
  target.closest<HTMLElement>('button, input, select, textarea')?.focus();
  target.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, clientX: e.clientX, clientY: e.clientY, detail: e.detail }));
}

/** Troca de tela com movimento. Sem suporte, com a aba oculta ou com movimento reduzido, troca na hora. */
export async function move(kind: Move, commit: () => void): Promise<void> {
  if (queue) {
    queue.push(commit);
    return last?.updateCallbackDone;
  }
  if (typeof document === 'undefined' || !document.startViewTransition || document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return commit();
  const root = document.documentElement;
  // Com uma tela aberta, só ela se move: o que está atrás do véu fica parado.
  root.dataset.move = document.querySelector('dialog[open]') ? 'dialog' : kind;
  queue = [commit];
  const transition = document.startViewTransition(() => {
    const commits = queue!;
    queue = null;
    keepingFocus(() => flushSync(() => commits.forEach((run) => run())));
  });
  last = transition;
  addEventListener('click', forwardClick, true);
  transition.ready.catch(() => {});
  void transition.finished.catch(() => {}).then(() => {
    if (last !== transition) return;
    last = null;
    delete root.dataset.move;
    removeEventListener('click', forwardClick, true);
  });
  return transition.updateCallbackDone;
}
