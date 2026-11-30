"use client";

import { getWidgetDefinition } from "@/shared/widgets/catalog";
import { CreateCard } from "@/client/components/widgets/CreateCard";
import { CreateOrderCard } from "@/client/components/widgets/CreateOrderCard";
import { DashboardHeader } from "@/client/components/dashboard/DashboardHeader";
import { CSS } from "@dnd-kit/utilities";

import { useDashboard } from "@/client/hooks/useDashboard";
import { EditCollectionCard } from "@/client/components/widgets/EditCollectionCard";
import { EditProductCard } from "@/client/components/widgets/EditProductCard";
import { ListCard } from "@/client/components/widgets/ListCard";
import { MetricCard } from "@/client/components/widgets/MetricCard";
import type { WidgetConfigMap } from "@/shared/widgets/layout";

import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";

import {
  SortableContext,
  rectSortingStrategy,
  arrayMove,
  useSortable,
} from "@dnd-kit/sortable";



import { normalizeWidgetConfig, type WidgetConfig } from "@/shared/widgets/config";

type WidgetConfigChangeHandler = (widgetKey: string, config: WidgetConfig) => Promise<void>;

export default function DashboardPage() {
  const { widgetKeys, configs, addWidget, removeWidget, reorderWidgets, configureWidget } = useDashboard();

  if (widgetKeys === null) {
    return (
      <main className="mx-auto max-w-6xl p-6">
        <p className="text-sm text-neutral-400">Loading your dashboard…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl p-6">
      <DashboardHeader selectedKeys={widgetKeys} onAddWidget={addWidget} />

      <WidgetGrid
        selectedKeys={widgetKeys}
        configs={configs}
        onConfigChange={configureWidget}
        onRemoveWidget={removeWidget}
        onReorder={reorderWidgets}
      />
    </main>
  );
}

function splitIntoColumns(keys: string[]): [string[], string[]] {
  const left: string[] = [];
  const right: string[] = [];
  keys.forEach((key, i) => (i % 2 === 0 ? left : right).push(key));
  return [left, right];
}

function WidgetGrid({
  selectedKeys,
  configs,
  onConfigChange,
  onRemoveWidget,
  onReorder,
}: {
  selectedKeys: string[];
  configs: WidgetConfigMap;
  onConfigChange: WidgetConfigChangeHandler;
  onRemoveWidget: (key: string) => void;
  onReorder: (next: string[]) => void;
}) {
  const metricKeys = selectedKeys.filter(
    (key) => getWidgetDefinition(key)?.category === "metric"
  );

  const listKeys = selectedKeys.filter(
    (key) => getWidgetDefinition(key)?.category === "list"
  );

  const actionKeys = selectedKeys.filter(
    (key) => getWidgetDefinition(key)?.category === "action"
  );

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 4 },
    })
  );

  function makeDragEndHandler(
    sectionKeys: string[],
    rebuild: (reordered: string[]) => string[]
  ) {
    return (event: DragEndEvent) => {
      const { active, over } = event;

      if (!over || active.id === over.id) {
        return;
      }

      const oldIndex = sectionKeys.indexOf(String(active.id));
      const newIndex = sectionKeys.indexOf(String(over.id));

      if (oldIndex === -1 || newIndex === -1) {
        return;
      }

      onReorder(
        rebuild(arrayMove(sectionKeys, oldIndex, newIndex))
      );
    };
  }

  return (
    <>
      {metricKeys.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={makeDragEndHandler(
            metricKeys,
            (reordered) => [
              ...reordered,
              ...listKeys,
              ...actionKeys,
            ]
          )}
        >
          <SortableContext
            items={metricKeys}
            strategy={rectSortingStrategy}
          >
            <div className="mb-3 grid grid-cols-1 items-start gap-3 sm:grid-cols-3">
              {metricKeys.map((key) => {
                const widget = getWidgetDefinition(key)!;

                return (
                  <SortableCard key={key} id={key}>
                    <MetricCard
                      title={widget.title}
                      widgetKey={key}
                      config={normalizeWidgetConfig(
                        key,
                        configs[key]
                      )}
                      onConfigure={(config) => onConfigChange(key, config)}
                      onRemove={() => onRemoveWidget(key)}
                    />
                  </SortableCard>
                );
              })}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {listKeys.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={makeDragEndHandler(
            listKeys,
            (reordered) => [
              ...metricKeys,
              ...reordered,
              ...actionKeys,
            ]
          )}
        >
          <SortableContext
            items={listKeys}
            strategy={rectSortingStrategy}
          >
            <div className="mb-3 flex flex-col gap-3 lg:flex-row lg:items-start">
              {splitIntoColumns(listKeys).map(
                (columnKeys, columnIndex) => (
                  <div
                    key={columnIndex}
                    className="flex flex-1 flex-col gap-3"
                  >
                    {columnKeys.map((key) => {
                      const widget =
                        getWidgetDefinition(key)!;

                      return (
                        <SortableCard key={key} id={key}>
                          <ListCard
                            title={widget.title}
                            widgetKey={key}
                            config={normalizeWidgetConfig(
                              key,
                              configs[key]
                            )}
                            onConfigure={(config) => onConfigChange(key, config)}
                            onRemove={() =>
                              onRemoveWidget(key)
                            }
                          />
                        </SortableCard>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {actionKeys.length > 0 && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={makeDragEndHandler(
            actionKeys,
            (reordered) => [
              ...metricKeys,
              ...listKeys,
              ...reordered,
            ]
          )}
        >
          <SortableContext
            items={actionKeys}
            strategy={rectSortingStrategy}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
              {splitIntoColumns(actionKeys).map(
                (columnKeys, columnIndex) => (
                  <div
                    key={columnIndex}
                    className="flex flex-1 flex-col gap-3"
                  >
                    {columnKeys.map((key) => {
                      const widget =
                        getWidgetDefinition(key)!;

                      const inner =
                        key === "edit_product" ? (
                          <EditProductCard
                            title={widget.title}
                            widgetKey={key}
                            onRemove={() =>
                              onRemoveWidget(key)
                            }
                          />
                        ) : key === "edit_collection" ? (
                          <EditCollectionCard
                            title={widget.title}
                            widgetKey={key}
                            onRemove={() =>
                              onRemoveWidget(key)
                            }
                          />
                        ) : key === "create_order" ? (
                          <CreateOrderCard
                            title={widget.title}
                            widgetKey={key}
                            onRemove={() =>
                              onRemoveWidget(key)
                            }
                          />
                        ) : (
                          <CreateCard
                            title={widget.title}
                            widgetKey={key}
                            onRemove={() =>
                              onRemoveWidget(key)
                            }
                          />
                        );

                      return (
                        <SortableCard key={key} id={key}>
                          {inner}
                        </SortableCard>
                      );
                    })}
                  </div>
                )
              )}
            </div>
          </SortableContext>
        </DndContext>
      )}

      {selectedKeys.length === 0 && (
        <p className="text-sm text-neutral-400">
          No widgets yet — use &quot;Add widget&quot; to build your
          dashboard.
        </p>
      )}
    </>
  );
}

function SortableCard({ id, children }: { id: string; children: React.ReactNode }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
  };

  return (
    <div ref={setNodeRef} style={style} className="relative">
      <button
        type="button"
        {...attributes}
        {...listeners}
        aria-label="Drag to reorder"
        className="absolute left-1 top-1 z-10 flex h-5 w-5 touch-none cursor-grab items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700 active:cursor-grabbing"
      >
        ⠿
      </button>
      {children}
    </div>
  );
}
