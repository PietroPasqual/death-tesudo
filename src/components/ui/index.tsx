import { CloseIcon } from './icons';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { dismiss, useHub } from '../../state/store';

export function Modal({ title, onClose, className = '', children }: { title: string; onClose: () => void; className?: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const pressedOutside = useRef(false);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    if (!dialog.open) dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      className={`modal ${className}`}
      onCancel={(e) => { e.preventDefault(); onClose(); }}
      onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); onClose(); } }}
      onPointerDown={(e) => { pressedOutside.current = e.target === ref.current; }}
      onClick={(e) => e.target === ref.current && pressedOutside.current && onClose()}
    >
      {children}
      <ToastStack />
    </dialog>
  );
}

export function ModalHeader({ title, onClose }: { title: string; onClose: () => void }) {
  return (
    <header className="modal-head">
      <h2>{title}</h2>
      <button type="button" className="btn btn-quiet btn-icon" aria-label="Fechar" onClick={onClose}><CloseIcon size={18} /></button>
    </header>
  );
}

/** RN-04: ações irreversíveis pedem um segundo clique. */
export function ConfirmButton({ children, confirm, onConfirm, disabled, title }: {
  children: ReactNode; confirm: string; onConfirm: () => void; disabled?: boolean; title?: string;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const timer = setTimeout(() => setArmed(false), 4000);
    return () => clearTimeout(timer);
  }, [armed]);
  return (
    <button
      type="button" className="btn btn-danger" data-armed={armed} disabled={disabled} title={title}
      onClick={() => { if (armed) { setArmed(false); onConfirm(); } else setArmed(true); }}
    >
      {armed ? confirm : children}
    </button>
  );
}

export function InlineName({ label, initial = '', submit = 'Salvar', focus = true, onSave, onCancel }: { label: string; initial?: string; submit?: string; focus?: boolean; onSave: (name: string) => void; onCancel?: () => void }) {
  const [value, setValue] = useState(initial);
  return (
    <form className="flex gap-1" onSubmit={(e) => { e.preventDefault(); if (value.trim()) onSave(value.trim()); }}>
      <input
        autoFocus={focus} className="field" aria-label={label} placeholder={label} value={value} maxLength={60}
        onChange={(e) => setValue(e.target.value)} onKeyDown={(e) => e.key === 'Escape' && onCancel?.()}
      />
      <button className="btn btn-primary">{submit}</button>
      {onCancel && <button type="button" className="btn btn-quiet btn-icon" aria-label="Cancelar" onClick={onCancel}><CloseIcon size={16} /></button>}
    </form>
  );
}

export function ToastStack() {
  const toasts = useHub((s) => s.toasts);
  return (
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className="toast">
          <span>{t.message}</span>
          {t.action && (
            <button className="btn btn-primary" onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>
          )}
        </div>
      ))}
    </div>
  );
}

export function ContextMenu() {
  const menu = useHub((s) => s.menu);
  const ref = useRef<HTMLDivElement>(null);
  const close = () => useHub.setState({ menu: null });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !menu) return;
    const opener = document.activeElement as HTMLElement | null;
    const { width, height } = el.getBoundingClientRect();
    el.style.left = `${Math.max(8, Math.min(menu.x, innerWidth - width - 8))}px`;
    el.style.top = `${Math.max(8, Math.min(menu.y, innerHeight - height - 8))}px`;
    el.querySelector('button')?.focus();
    return () => {
      if (el.contains(document.activeElement) || document.activeElement === document.body) opener?.focus();
    };
  }, [menu]);
  useEffect(() => {
    if (!menu) return;
    const outside = (e: Event) => !ref.current?.contains(e.target as Node) && close();
    addEventListener('pointerdown', outside);
    addEventListener('resize', close);
    return () => { removeEventListener('pointerdown', outside); removeEventListener('resize', close); };
  }, [menu]);
  if (!menu) return null;
  return (
    <div
      ref={ref} role="menu" className="menu"
      onKeyDown={(e) => {
        const buttons = [...ref.current!.querySelectorAll('button')];
        const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if (e.key === 'Escape') close();
        else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
          e.preventDefault();
          buttons[(at + (e.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length]?.focus();
        }
      }}
    >
      {menu.entries.map((entry, i) => (
        <button key={i} role="menuitem" onClick={() => { close(); entry.run(); }}>{entry.label}</button>
      ))}
    </div>
  );
}
