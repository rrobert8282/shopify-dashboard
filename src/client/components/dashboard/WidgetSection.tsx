"use client";

import type { ReactNode } from "react";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import { SortableContext, arrayMove, rectSortingStrategy } from "@dnd-kit/sortable";
import { SortableCard } from "@/client/components/dashboard/SortableCard";
import { splitIntoColumns } from "@/client/components/dashboard/sections";

const DRAG_DISTANCE_PX = 4;

interface WidgetSectionProps {
  widgetKeys: string[];
  className: string;
  /** Stacks cards in two independent columns instead of a grid. */
  columns?: boolean;
  onReorder: (widgetKeys: string[]) => void;
  renderCard: (widgetKey: string) => ReactNode;
}

/** A group of widgets that can be reordered among themselves. */
export function WidgetSection({ widgetKeys, className, columns, onReorder, renderCard }: WidgetSectionProps) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: DRAG_DISTANCE_PX } })
  );

  function handleDragEnd({ active, over }: DragEndEvent) {
    if (!over || active.id === over.id) return;

    const from = widgetKeys.indexOf(String(active.id));
    const to = widgetKeys.indexOf(String(over.id));
    if (from !== -1 && to !== -1) onReorder(arrayMove(widgetKeys, from, to));
  }

  const renderCards = (keys: string[]) =>
    keys.map((key) => (
      <SortableCard key={key} id={key}>
        {renderCard(key)}
      </SortableCard>
    ));

  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
      <SortableContext items={widgetKeys} strategy={rectSortingStrategy}>
        <div className={className}>
          {columns
            ? splitIntoColumns(widgetKeys).map((columnKeys, index) => (
                <div key={index} className="flex flex-1 flex-col gap-3">
                  {renderCards(columnKeys)}
                </div>
              ))
            : renderCards(widgetKeys)}
        </div>
      </SortableContext>
    </DndContext>
  );
}
