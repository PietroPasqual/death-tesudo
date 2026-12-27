/** Arrastar e soltar: carregado só no modo de edição (mantém o bundle inicial pequeno). */
import { DndContext, KeyboardSensor, MouseSensor, TouchSensor, closestCenter, useDroppable, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import type { ReactNode } from 'react';
import * as ops from '../../lib/ops';
import { apply, useHub } from '../../state/store';
import type { DragProps } from './Tile';

export function Area({ children }: { children: ReactNode }) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 250, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const onDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over) return;
    const target = useHub.getState().snapshot!.items.find((i) => i.id === over.id);
    apply((s) => ops.moveItem(s, String(active.id), target?.groupId ?? String(over.id), target?.id));
  };
  return <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd}>{children}</DndContext>;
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
  const drag = useSortable({ id });
  return children({
    ref: drag.setNodeRef,
    style: { transform: CSS.Translate.toString(drag.transform), transition: drag.transition, zIndex: drag.isDragging ? 5 : undefined, opacity: drag.isDragging ? 0.85 : 1 },
    ...drag.attributes,
    ...drag.listeners,
  });
}
