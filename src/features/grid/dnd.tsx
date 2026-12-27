/** Arrastar e soltar: carregado depois da primeira tela (mantém o bundle inicial pequeno). */
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useDroppable, useSensor, useSensors, type Active, type DragEndEvent, type Over } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ReactNode } from 'react';
import * as ops from '../../lib/ops';
import { apply, useHub } from '../../state/store';
import type { DragProps } from './Tile';

/** Ao soltar, o app desliza do ponto onde estava até o lugar novo. */
function settle(id: string, from: { left: number; top: number } | null): void {
  if (!from || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  requestAnimationFrame(() => {
    const el = document.querySelector(`[data-app="${id}"]`);
    const to = el?.getBoundingClientRect();
    if (to) el!.animate({ translate: [`${from.left - to.left}px ${from.top - to.top}px`, '0 0'] }, { duration: 220, easing: 'cubic-bezier(.16, 1, .3, 1)' });
  });
}

const nameOf = (id: string | number) => {
  const { items, groups } = useHub.getState().snapshot!;
  return items.find((i) => i.id === id)?.title ?? groups.find((g) => g.id === id)?.name ?? '';
};
/** O que o leitor de tela fala. O padrão da biblioteca é em inglês e lê os ids. */
const SPOKEN = {
  screenReaderInstructions: { draggable: 'Para mover, aperte espaço. Use as setas para escolher o lugar, espaço para soltar e Esc para cancelar.' },
  announcements: {
    onDragStart: ({ active }: { active: Active }) => `${nameOf(active.id)} na mão.`,
    onDragOver: ({ active, over }: { active: Active; over: Over | null }) => (over && over.id !== active.id ? `Sobre ${nameOf(over.id)}.` : undefined),
    onDragEnd: ({ active, over }: { active: Active; over: Over | null }) => (over ? `${nameOf(active.id)} solto.` : `${nameOf(active.id)} voltou ao lugar.`),
    onDragCancel: ({ active }: { active: Active }) => `${nameOf(active.id)} voltou ao lugar.`,
  },
};

export function Area({ children }: { children: ReactNode }) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    settle(String(active.id), active.rect.current.translated);
    if (!over) return;
    const target = useHub.getState().snapshot!.items.find((i) => i.id === over.id);
    apply((s) => ops.moveItem(s, String(active.id), target?.groupId ?? String(over.id), target?.id));
  };
  return <DndContext accessibility={SPOKEN} sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>{children}</DndContext>;
}

export function List({ id, ids, children }: { id: string; ids: string[]; children: ReactNode }) {
  const drop = useDroppable({ id });
  return (
    <SortableContext items={ids} strategy={rectSortingStrategy}>
      <div ref={drop.setNodeRef} className="tiles">{children}</div>
    </SortableContext>
  );
}

export function Sortable({ id, children }: { id: string; children: (drag: DragProps) => ReactNode }) {
  // Grupo, e não botão: dentro dele há outros botões.
  const drag = useSortable({ id, attributes: { role: 'group', roleDescription: 'app arrastável' } });
  return children({
    ref: drag.setNodeRef,
    style: { transform: CSS.Translate.toString(drag.transform), transition: drag.transition, zIndex: drag.isDragging ? 5 : undefined, opacity: drag.isDragging ? 0.85 : 1 },
    'data-dragging': drag.isDragging || undefined,
    ...drag.attributes,
    ...drag.listeners,
  });
}
