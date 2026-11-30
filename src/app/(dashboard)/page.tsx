"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { WIDGET_CATALOG, getWidgetDefinition } from "@/shared/widgets/catalog";
import { ACTION_REGISTRY, getActionDefinition } from "@/server/widgets/actions";
import { useTheme } from "@/client/hooks/useTheme";
import { CSS } from "@dnd-kit/utilities";

import {
  useWidgetData,
  type WidgetDataError,
} from "@/client/hooks/useWidgetData";

import {
  SHOPIFY_PRODUCTS_QUERY_KEY,
  SHOPIFY_CUSTOMERS_QUERY_KEY,
  SHOPIFY_COLLECTIONS_QUERY_KEY,
  shopifyCollectionProductsQueryKey,
  useShopifyProducts,
  useShopifyCustomers,
  useShopifyCollections,
  useShopifyCollectionProducts,
  type ShopifyCollectionProductOption,
} from "@/client/hooks/useShopifyLists";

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



import {
  isConfigurableWidgetKey,
  normalizeWidgetConfig,
  WIDGET_DAY_OPTIONS,
  WIDGET_LIMIT_OPTIONS,
  type WidgetConfig,
} from "@/shared/widgets/config";

const DEFAULT_WIDGET_KEYS = [
  "revenue_30d",
  "orders_count",
  "customers_count",
  "top_products",
  "recent_orders",
];

type WidgetConfigMap = Record<string, WidgetConfig>;

type WidgetConfigChangeHandler = (
  widgetKey: string,
  config: WidgetConfig
) => Promise<void>;


function useSavedLayout() {
  return useQuery<{
    layout: string[];
    configs: WidgetConfigMap;
    initialized: boolean;
  }>({
    queryKey: ["layout"],
    queryFn: async () => {
      const res = await fetch("/api/layout");

      if (!res.ok) {
        throw new Error("Failed to load layout");
      }

      return res.json();
    },
  });
}

let layoutSaveQueue: Promise<void> = Promise.resolve();

function saveLayout(widgetKeys: string[]) {
  const snapshot = [...widgetKeys];

  layoutSaveQueue = layoutSaveQueue
    .then(async () => {
      const res = await fetch("/api/layout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ widgetKeys: snapshot }),
      });

      if (!res.ok) {
        const body = (await res.json().catch(() => null)) as {
          error?: string;
        } | null;

        throw new Error(body?.error ?? "Failed to save layout");
      }
    })
    .catch((error) => {
      console.error("Failed to save dashboard layout:", error);
    });

  return layoutSaveQueue;
}

export default function DashboardPage() {
  const { data: session } = useSession();
  const { data: savedLayout, isLoading: layoutLoading } = useSavedLayout();
  const [selectedKeys, setSelectedKeys] = useState<string[] | null>(null);
  const [widgetConfigs, setWidgetConfigs] =
    useState<WidgetConfigMap>({});

  useEffect(() => {
    if (
      selectedKeys !== null ||
      layoutLoading ||
      savedLayout === undefined
    ) {
      return;
    }

    if (savedLayout.initialized) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedKeys(savedLayout.layout);
      setWidgetConfigs(savedLayout.configs ?? {});
    } else {
      const defaultConfigs = Object.fromEntries(
        DEFAULT_WIDGET_KEYS.map((key) => [
          key,
          normalizeWidgetConfig(key, null),
        ])
      );

      setSelectedKeys(DEFAULT_WIDGET_KEYS);
      setWidgetConfigs(defaultConfigs);

      void saveLayout(DEFAULT_WIDGET_KEYS);
    }
  }, [savedLayout, layoutLoading, selectedKeys]);

  function addWidget(key: string) {
    if (selectedKeys === null || selectedKeys.includes(key)) return;

    const next = [...selectedKeys, key];
    setSelectedKeys(next);
    setWidgetConfigs((current) => ({
      ...current,
      [key]: normalizeWidgetConfig(key, null),
    }));
    void saveLayout(next);
  }

  function removeWidget(key: string) {
    if (selectedKeys === null) return;

    const next = selectedKeys.filter((existingKey) => existingKey !== key);
    setSelectedKeys(next);
    setWidgetConfigs((current) =>
      Object.fromEntries(
        Object.entries(current).filter(
          ([widgetKey]) => widgetKey !== key
        )
      )
    );
    void saveLayout(next);
  }

  function reorderWidgets(next: string[]) {
    setSelectedKeys(next);
    void saveLayout(next);
  }

  async function updateWidgetConfig(
    widgetKey: string,
    requestedConfig: WidgetConfig
  ) {
    const previousConfig = normalizeWidgetConfig(
      widgetKey,
      widgetConfigs[widgetKey]
    );

    const nextConfig = normalizeWidgetConfig(
      widgetKey,
      requestedConfig
    );

    setWidgetConfigs((current) => ({
      ...current,
      [widgetKey]: nextConfig,
    }));

    try {
      // If this widget was just added, wait for its UserWidget row.
      await layoutSaveQueue;

      const res = await fetch("/api/layout", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          widgetKey,
          config: nextConfig,
        }),
      });

      const body = await res.json();

      if (!res.ok) {
        throw new Error(
          body.error ?? "Failed to save widget settings"
        );
      }

      const savedConfig = normalizeWidgetConfig(
        widgetKey,
        body.config
      );

      setWidgetConfigs((current) => ({
        ...current,
        [widgetKey]: savedConfig,
      }));
    } catch (error) {
      setWidgetConfigs((current) => ({
        ...current,
        [widgetKey]: previousConfig,
      }));

      throw error;
    }
  }

  if (selectedKeys === null) {
    return (
      <main className="mx-auto max-w-6xl p-6">
        <p className="text-sm text-neutral-400">Loading your dashboard…</p>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-6xl p-6">
      <DashboardHeader
        selectedKeys={selectedKeys}
        onAddWidget={addWidget}
        userName={session?.user?.name ?? session?.user?.email ?? "…"}
      />

      <WidgetGrid
        selectedKeys={selectedKeys}
        configs={widgetConfigs}
        onConfigChange={updateWidgetConfig}
        onRemoveWidget={removeWidget}
        onReorder={reorderWidgets}
      />
    </main>
  );
}

function DashboardHeader({
  selectedKeys,
  onAddWidget,
  userName,
}: {
  selectedKeys: string[];
  onAddWidget: (key: string) => void;
  userName: string;
}) {
  return (
    <div className="mb-6 flex items-center justify-between border-b border-neutral-200 pb-4">
      <div className="flex items-center gap-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-full bg-neutral-900 text-sm font-medium text-white">
          {userName.slice(0, 2).toUpperCase()}
        </div>
        <div>
          <p className="text-sm font-medium text-neutral-900">{userName}</p>
          <p className="text-xs text-neutral-500">
            Store:{" "}
            {process.env.NEXT_PUBLIC_SHOPIFY_STORE_DOMAIN ??
              "Shopify demo store"}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <WidgetPicker selectedKeys={selectedKeys} onAddWidget={onAddWidget} />
        <ThemeToggle />
        <ResetDemoDataButton />
        <button
          type="button"
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="rounded-md px-3 py-1.5 text-xs font-medium text-neutral-500 hover:bg-neutral-50 hover:text-neutral-700"
        >
          Log out
        </button>
      </div>
    </div>
  );
}

function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const dark = theme === "dark";

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={`Switch to ${dark ? "light" : "dark"} theme`}
      title={`Switch to ${dark ? "light" : "dark"} theme`}
      className="rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
    >
      {dark ? "Light mode" : "Dark mode"}
    </button>
  );
}

function ResetDemoDataButton() {
  const queryClient = useQueryClient();
  const [status, setStatus] =
    useState<"idle" | "working" | "done" | "error">("idle");
  const [errorMessage, setErrorMessage] =
    useState<string | null>(null);

  async function handleReset() {
    if (
      !confirm(
        "This deletes every demo product/order created through this dashboard, for all users. Continue?"
      )
    ) {
      return;
    }

    setStatus("working");
    setErrorMessage(null);

    try {
      const res = await fetch("/api/admin/reset-demo-data", {
        method: "POST",
      });

      const body = await res.json();

      if (!res.ok) {
        throw new Error(body.error ?? "Reset failed");
      }

      if (body.errors?.length > 0) {
        throw new Error(body.errors.join(", "));
      }

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: ["shopify"],
        }),
        queryClient.invalidateQueries({
          queryKey: ["widget"],
        }),
      ]);

      setStatus("done");
    } catch (error) {
      setStatus("error");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "Reset failed"
      );
    }

    setTimeout(() => {
      setStatus("idle");
      setErrorMessage(null);
    }, 5000);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={handleReset}
        disabled={status === "working"}
        className="rounded-md px-3 py-1.5 text-xs font-medium text-neutral-500 hover:bg-neutral-50 hover:text-neutral-700 disabled:opacity-50"
      >
        {status === "working"
          ? "Resetting…"
          : status === "done"
            ? "Reset ✓"
            : status === "error"
              ? "Failed"
              : "Reset demo data"}
      </button>

      {status === "error" && errorMessage && (
        <p className="absolute right-0 top-full z-20 mt-2 w-72 rounded-md border border-red-200 bg-white p-2 text-xs text-red-600 shadow-lg">
          {errorMessage}
        </p>
      )}
    </div>
  );
}

// Edit widgets use dropdowns and prefilled forms instead of the
// generic ACTION_REGISTRY fields-form pattern.
const SPECIAL_ACTION_KEYS = ["edit_product", "edit_collection"];

function WidgetPicker({
  selectedKeys,
  onAddWidget,
}: {
  selectedKeys: string[];
  onAddWidget: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);

  const available = WIDGET_CATALOG.filter(
    (w) =>
      !selectedKeys.includes(w.key) &&
      (w.category !== "action" || w.key in ACTION_REGISTRY || SPECIAL_ACTION_KEYS.includes(w.key))
  );

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="rounded-md border border-neutral-300 px-3 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50"
      >
        + Add widget
      </button>

      {open && (
        <div className="absolute right-0 z-10 mt-2 w-56 rounded-lg border border-neutral-200 bg-white p-1 shadow-lg">
          {available.length === 0 ? (
            <p className="px-3 py-2 text-xs text-neutral-400">All widgets added</p>
          ) : (
            available.map((widget) => (
              <button
                key={widget.key}
                type="button"
                onClick={() => {
                  onAddWidget(widget.key);
                  setOpen(false);
                }}
                className="block w-full rounded-md px-3 py-2 text-left text-sm text-neutral-700 hover:bg-neutral-50"
              >
                {widget.title}
              </button>
            ))
          )}
        </div>
      )}
    </div>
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
                      onConfigChange={onConfigChange}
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
                            onConfigChange={onConfigChange}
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
                            onRemove={() =>
                              onRemoveWidget(key)
                            }
                          />
                        ) : key === "edit_collection" ? (
                          <EditCollectionCard
                            onRemove={() =>
                              onRemoveWidget(key)
                            }
                          />
                        ) : key === "create_order" ? (
                          <CreateOrderCard
                            onRemove={() =>
                              onRemoveWidget(key)
                            }
                          />
                        ) : (
                          <ActionCard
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

function WidgetLoadError({
  error,
  onRetry,
  isRetrying,
}: {
  error: WidgetDataError;
  onRetry: () => void;
  isRetrying: boolean;
}) {
  return (
    <div className="mt-2">
      <p className="text-xs text-red-500">{error.message}</p>

      {error.retryable && (
        <button
          type="button"
          onClick={onRetry}
          disabled={isRetrying}
          className="mt-2 rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          {isRetrying ? "Retrying…" : "Try again"}
        </button>
      )}
    </div>
  );
}

function MetricCard({
  title,
  widgetKey,
  config,
  onConfigChange,
  onRemove,
}: {
  title: string;
  widgetKey: string;
  config: WidgetConfig;
  onConfigChange: WidgetConfigChangeHandler;
  onRemove: () => void;
}) {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useWidgetData(widgetKey, config);

  const value = isLoading
    ? "…"
    : isError
      ? "—"
      : data?.type === "metric"
        ? data.value
        : "—";

  const displayTitle =
    widgetKey === "revenue_30d"
      ? `${title} (${config.days ?? 30}d)`
      : title;

  return (
    <div className="group relative rounded-lg bg-neutral-50 p-4">
      <RemoveButton onRemove={onRemove} />

      <WidgetSettingsButton
        widgetKey={widgetKey}
        config={config}
        onConfigChange={onConfigChange}
      />

      <p className="mb-1 text-xs text-neutral-500">
        {displayTitle}
      </p>

      <p className="text-2xl font-medium text-neutral-900">
        {value}
      </p>

      {isError && error && (
        <WidgetLoadError
          error={error}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      )}
    </div>
  );
}

function ListCard({
  title,
  widgetKey,
  config,
  onConfigChange,
  onRemove,
}: {
  title: string;
  widgetKey: string;
  config: WidgetConfig;
  onConfigChange: WidgetConfigChangeHandler;
  onRemove: () => void;
}) {
  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    isFetching,
  } = useWidgetData(widgetKey, config);

  const rows = data?.type === "list" ? data.rows : [];

  return (
    <div className="group relative rounded-xl border border-neutral-200 p-4">
      <RemoveButton onRemove={onRemove} />

      <WidgetSettingsButton
        widgetKey={widgetKey}
        config={config}
        onConfigChange={onConfigChange}
      />

      <p className="mb-3 text-sm font-medium text-neutral-900">
        {title}
      </p>

      {isLoading ? (
        <p className="text-sm text-neutral-400">Loading…</p>
      ) : isError && error ? (
        <WidgetLoadError
          error={error}
          onRetry={() => void refetch()}
          isRetrying={isFetching}
        />
      ) : rows.length === 0 ? (
        <p className="text-sm text-neutral-400">No data.</p>
      ) : (
        <table className="w-full text-sm">
          <tbody>
            {rows.map((row, index) => (
              <tr
                key={row.label}
                className={
                  index > 0 ? "border-t border-neutral-100" : ""
                }
              >
                <td className="py-1.5 text-neutral-500">
                  {row.label}
                </td>

                <td className="py-1.5 text-right text-neutral-900">
                  {row.value}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

function WidgetSettingsButton({
  widgetKey,
  config,
  onConfigChange,
}: {
  widgetKey: string;
  config: WidgetConfig;
  onConfigChange: WidgetConfigChangeHandler;
}) {
  const [open, setOpen] = useState(false);
  const [status, setStatus] =
    useState<"idle" | "saving" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  if (!isConfigurableWidgetKey(widgetKey)) {
    return null;
  }

  const usesDays = widgetKey === "revenue_30d";

  const value = usesDays
    ? String(config.days ?? 30)
    : String(config.limit ?? 5);

  const options = usesDays
    ? WIDGET_DAY_OPTIONS
    : WIDGET_LIMIT_OPTIONS;

  async function handleChange(rawValue: string) {
    const numericValue = Number(rawValue);

    const nextConfig = normalizeWidgetConfig(
      widgetKey,
      usesDays
        ? { days: numericValue }
        : { limit: numericValue }
    );

    setStatus("saving");
    setError(null);

    try {
      await onConfigChange(widgetKey, nextConfig);
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error
          ? err.message
          : "Failed to save settings"
      );
    }
  }

  return (
    <div className="absolute right-8 top-2 z-20">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label={`Configure ${widgetKey}`}
        className="flex h-5 w-5 items-center justify-center rounded-full text-xs text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700"
      >
        ⚙
      </button>

      {open && (
        <div className="absolute right-0 top-7 w-40 rounded-lg border border-neutral-200 bg-white p-3 shadow-lg">
          <label className="mb-1 block text-xs font-medium text-neutral-700">
            {usesDays ? "Date range" : "Rows shown"}
          </label>

          <select
            value={value}
            disabled={status === "saving"}
            onChange={(event) => {
              void handleChange(event.target.value);
            }}
            className="w-full rounded-md border border-neutral-300 px-2 py-1.5 text-xs disabled:opacity-50"
          >
            {options.map((option) => (
              <option key={option} value={option}>
                {usesDays
                  ? `${option} days`
                  : `${option} rows`}
              </option>
            ))}
          </select>

          {status === "saving" && (
            <p className="mt-1 text-xs text-neutral-400">
              Saving…
            </p>
          )}

          {error && (
            <p className="mt-1 text-xs text-red-500">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

function ActionCard({ title, widgetKey, onRemove }: { title: string; widgetKey: string; onRemove: () => void }) {
  const queryClient = useQueryClient();
  const action = getActionDefinition(widgetKey);
  const [values, setValues] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  if (!action) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("working");
    setError(null);
    try {
      const res = await fetch(`/api/widgets/${widgetKey}/create`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const body = await res.json();

      if (!res.ok) {
        throw new Error(body.error ?? "Failed");
      }

      if (widgetKey === "create_product") {
        await queryClient.invalidateQueries({
          queryKey: SHOPIFY_PRODUCTS_QUERY_KEY,
        });
      }

      if (widgetKey === "create_collection") {
        await queryClient.invalidateQueries({
          queryKey: SHOPIFY_COLLECTIONS_QUERY_KEY,
        });
      }

      if (widgetKey === "create_customer") {
        await Promise.all([
          queryClient.invalidateQueries({
            queryKey: SHOPIFY_CUSTOMERS_QUERY_KEY,
          }),
          queryClient.invalidateQueries({
            queryKey: ["widget", "customers_count"],
          }),
        ]);
      }
      setStatus("done");
      setValues({});
      setTimeout(() => setStatus("idle"), 2000);
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Failed to complete action");
    }
  }

  return (
    <div className="group relative rounded-lg border border-neutral-200 border-l-4 border-l-indigo-400 p-4">
      <RemoveButton onRemove={onRemove} />
      <p className="mb-3 text-sm font-medium text-neutral-900">{title}</p>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        {action.fields.map((field) => (
          <input
            key={field.name}
            type={field.type}
            required={field.required}
            placeholder={field.label}
            value={values[field.name] ?? ""}
            onChange={(e) => setValues((v) => ({ ...v, [field.name]: e.target.value }))}
            className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          />
        ))}
        <button
          type="submit"
          disabled={status === "working"}
          className="rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
        >
          {status === "working" ? "Creating…" : status === "done" ? "Created ✓" : "Create"}
        </button>
        {error && <p className="text-xs text-red-500">{error}</p>}
      </form>
    </div>
  );
}


function CreateOrderCard({ onRemove }: { onRemove: () => void }) {
  const {
    data: products = [],
    isLoading: productsLoading,
    isError: productsError,
    error: productsLoadError,
  } = useShopifyProducts();

  const {
    data: customers = [],
    isLoading: customersLoading,
    isError: customersError,
    error: customersLoadError,
  } = useShopifyCustomers();


  const [customerId, setCustomerId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [status, setStatus] =
    useState<"idle" | "working" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);


  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setStatus("working");
    setError(null);

    try {
      const res = await fetch("/api/widgets/create_order/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId, variantId, quantity }),
      });

      const body = await res.json();

      if (!res.ok) {
        throw new Error(body.error ?? "Failed to create draft order");
      }

      setStatus("done");
      setQuantity("1");
      setTimeout(() => setStatus("idle"), 2000);
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error ? err.message : "Failed to create draft order"
      );
    }
  }

  return (
    <div className="group relative rounded-lg border border-neutral-200 border-l-4 border-l-indigo-400 p-4">
      <RemoveButton onRemove={onRemove} />
      <p className="mb-3 text-sm font-medium text-neutral-900">
        Create order
      </p>

      {productsLoading || customersLoading ? (
        <p className="text-sm text-neutral-400">
          Loading products and customers…
        </p>
      ) : productsError ? (
        <p className="text-sm text-red-500">
          {productsLoadError?.message ??
            "Couldn't load products."}
        </p>
      ) : products.length === 0 ? (
        <p className="text-sm text-neutral-400">
          No products available.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          {customersError && (
            <p className="text-xs text-amber-600">
              {customersLoadError?.message ??
                "Customers couldn't load."}{" "}
              Guest drafts are still available.
            </p>
          )}
          <select
            value={customerId}
            onChange={(event) => setCustomerId(event.target.value)}
            className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          >
            <option value="">No customer — guest draft</option>

            {customers.map((customer) => (
              <option key={customer.id} value={customer.id}>
                {customer.displayName}
                {customer.email ? ` — ${customer.email}` : ""}
              </option>
            ))}
          </select>

          <select
            required
            value={variantId}
            onChange={(event) => setVariantId(event.target.value)}
            className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          >
            <option value="">Select a product…</option>

            {products.map((product) => (
              <option key={product.variantId} value={product.variantId}>
                {product.title} — ${product.price} ({product.stock} in stock)
              </option>
            ))}
          </select>

          <input
            required
            type="number"
            min="1"
            step="1"
            value={quantity}
            onChange={(event) => setQuantity(event.target.value)}
            placeholder="Quantity"
            className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          />

          <button
            type="submit"
            disabled={status === "working"}
            className="rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
          >
            {status === "working"
              ? "Creating…"
              : status === "done"
                ? "Created ✓"
                : "Create"}
          </button>

          {error && <p className="text-xs text-red-500">{error}</p>}
        </form>
      )}
    </div>
  );
}
function EditProductCard({ onRemove }: { onRemove: () => void }) {
  const queryClient = useQueryClient();

  const {
    data: products = [],
    isLoading: productsLoading,
    isError: productsError,
    error: productsLoadError,
  } = useShopifyProducts();

  const [selectedId, setSelectedId] = useState("");
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("");
  const [stock, setStock] = useState("");
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");
  const [error, setError] = useState<string | null>(null);

  const selected = products?.find((p) => p.id === selectedId) ?? null;

  function handleSelect(id: string) {
    setSelectedId(id);
    const product = products?.find((p) => p.id === id);
    if (product) {
      setTitle(product.title);
      setPrice(product.price);
      setStock(String(product.stock));
    }
    setStatus("idle");
    setError(null);
  }

  async function handleSave() {
    if (!selected) return;
    setStatus("working");
    setError(null);
    try {
      const res = await fetch("/api/widgets/edit_product", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selected.id,
          variantId: selected.variantId,
          inventoryItemId: selected.inventoryItemId,
          title,
          price,
          stock,
        }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "Failed");
      }

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: SHOPIFY_PRODUCTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["widget", "top_products"],
        }),
      ]);

      setStatus("done");
      setTimeout(() => setStatus("idle"), 2000);
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Failed to save");
    }
  }

  async function handleDelete() {
    if (!selected) return;
    if (!confirm(`Delete "${selected.title}" permanently?`)) return;
    setStatus("working");
    setError(null);
    try {
      const res = await fetch("/api/widgets/edit_product", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productId: selected.id }),
      });
      const body = await res.json();
      if (!res.ok) {
        throw new Error(body.error ?? "Failed");
      }

      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: SHOPIFY_PRODUCTS_QUERY_KEY,
        }),
        queryClient.invalidateQueries({
          queryKey: ["widget", "top_products"],
        }),
      ]);

      setSelectedId("");
      setTitle("");
      setPrice("");
      setStock("");
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(err instanceof Error ? err.message : "Failed to delete");
    }
  }

  return (
    <div className="group relative rounded-lg border border-neutral-200 border-l-4 border-l-indigo-400 p-4">
      <RemoveButton onRemove={onRemove} />
      <p className="mb-3 text-sm font-medium text-neutral-900">Edit product</p>

      {productsLoading ? (
        <p className="text-sm text-neutral-400">Loading products…</p>
      ) : productsError ? (
        <p className="text-sm text-red-500">
          {productsLoadError?.message ??
            "Couldn't load products."}
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <select
            value={selectedId}
            onChange={(e) => handleSelect(e.target.value)}
            className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          >
            <option value="">Select a product…</option>
            {products.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>

          {selected && (
            <>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Title"
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
              />
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Price"
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
              />
              <input
                type="number"
                value={stock}
                onChange={(e) => setStock(e.target.value)}
                placeholder="Stock"
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={status === "working"}
                  className="flex-1 rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                >
                  {status === "working" ? "Saving…" : status === "done" ? "Saved ✓" : "Save"}
                </button>
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={status === "working"}
                  className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>
              {error && <p className="text-xs text-red-500">{error}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

function EditCollectionCard({ onRemove }: { onRemove: () => void }) {
  const queryClient = useQueryClient();

  const {
    data: collections = [],
    isLoading: collectionsLoading,
    isError: collectionsError,
    error: collectionsLoadError,
  } = useShopifyCollections();

  const {
    data: allProducts = [],
    isLoading: productsLoading,
    isError: productsError,
    error: productsLoadError,
  } = useShopifyProducts();

  const [selectedId, setSelectedId] = useState("");
  const [title, setTitle] = useState("");
  const [productIdToAdd, setProductIdToAdd] = useState("");

  const {
    data: collectionProducts = [],
    isLoading: membershipLoading,
    isError: membershipError,
    error: membershipLoadError,
  } = useShopifyCollectionProducts(selectedId);

  const [status, setStatus] =
    useState<"idle" | "working" | "done" | "error">("idle");

  const [membershipStatus, setMembershipStatus] =
    useState<"idle" | "working" | "done" | "error">("idle");

  const [error, setError] = useState<string | null>(null);
  const [membershipErrorMessage, setMembershipErrorMessage] =
    useState<string | null>(null);

  const selected =
    collections.find((collection) => collection.id === selectedId) ?? null;

  const collectionProductIds = new Set(
    collectionProducts.map((product) => product.id)
  );

  const availableProducts = allProducts.filter(
    (product) => !collectionProductIds.has(product.id)
  );

  function handleSelect(id: string) {
    setSelectedId(id);

    const collection = collections.find((item) => item.id === id);
    setTitle(collection?.title ?? "");

    setProductIdToAdd("");
    setStatus("idle");
    setMembershipStatus("idle");
    setError(null);
    setMembershipErrorMessage(null);
  }

  async function handleSave() {
    if (!selected || !title.trim()) return;

    setStatus("working");
    setError(null);

    try {
      const res = await fetch("/api/widgets/edit_collection", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          collectionId: selected.id,
          title,
        }),
      });

      const body = await res.json();

      if (!res.ok) {
        throw new Error(body.error ?? "Failed to update collection");
      }

      await queryClient.invalidateQueries({
        queryKey: SHOPIFY_COLLECTIONS_QUERY_KEY,
      });

      setStatus("done");
      setTimeout(() => setStatus("idle"), 2000);
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error ? err.message : "Failed to update collection"
      );
    }
  }

  async function handleDelete() {
    if (!selected) return;

    if (!confirm(`Delete "${selected.title}" permanently?`)) {
      return;
    }

    setStatus("working");
    setError(null);

    try {
      const res = await fetch("/api/widgets/edit_collection", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          collectionId: selected.id,
        }),
      });

      const body = await res.json();

      if (!res.ok) {
        throw new Error(body.error ?? "Failed to delete collection");
      }

      queryClient.removeQueries({
        queryKey: shopifyCollectionProductsQueryKey(selected.id),
      });

      await queryClient.invalidateQueries({
        queryKey: SHOPIFY_COLLECTIONS_QUERY_KEY,
      });

      setSelectedId("");
      setTitle("");
      setProductIdToAdd("");
      setStatus("idle");
    } catch (err) {
      setStatus("error");
      setError(
        err instanceof Error ? err.message : "Failed to delete collection"
      );
    }
  }

  async function handleAddProduct() {
    if (!selected || !productIdToAdd) return;

    setMembershipStatus("working");
    setMembershipErrorMessage(null);

    try {
      const res = await fetch(
        "/api/widgets/edit_collection/products",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            collectionId: selected.id,
            productId: productIdToAdd,
          }),
        }
      );

      const body = await res.json();

      if (!res.ok) {
        throw new Error(
          body.error ?? "Failed to add product to collection"
        );
      }

      await queryClient.invalidateQueries({
        queryKey: shopifyCollectionProductsQueryKey(selected.id),
      });

      setProductIdToAdd("");
      setMembershipStatus("done");
      setTimeout(() => setMembershipStatus("idle"), 2000);
    } catch (err) {
      setMembershipStatus("error");
      setMembershipErrorMessage(
        err instanceof Error
          ? err.message
          : "Failed to add product to collection"
      );
    }
  }

  async function handleRemoveProduct(productId: string) {
    if (!selected) return;

    setMembershipStatus("working");
    setMembershipErrorMessage(null);

    try {
      const res = await fetch(
        "/api/widgets/edit_collection/products",
        {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            collectionId: selected.id,
            productId,
          }),
        }
      );

      const body = await res.json();

      if (!res.ok) {
        throw new Error(
          body.error ?? "Failed to remove product from collection"
        );
      }

      const membershipKey =
        shopifyCollectionProductsQueryKey(selected.id);

      queryClient.setQueryData<ShopifyCollectionProductOption[]>(
        membershipKey,
        (current) =>
          (current ?? []).filter((product) => product.id !== productId)
      );

      // Shopify processes collection removal asynchronously. Refetch
      // shortly afterward to reconcile the optimistic UI with Shopify.
      setTimeout(() => {
        void queryClient.invalidateQueries({
          queryKey: membershipKey,
        });
      }, 1500);

      setMembershipStatus("done");
      setTimeout(() => setMembershipStatus("idle"), 2000);
    } catch (err) {
      setMembershipStatus("error");
      setMembershipErrorMessage(
        err instanceof Error
          ? err.message
          : "Failed to remove product from collection"
      );
    }
  }

  return (
    <div className="group relative rounded-lg border border-neutral-200 border-l-4 border-l-indigo-400 p-4">
      <RemoveButton onRemove={onRemove} />

      <p className="mb-3 text-sm font-medium text-neutral-900">
        Edit collection
      </p>

      {collectionsLoading ? (
        <p className="text-sm text-neutral-400">Loading collections…</p>
      ) : collectionsError ? (
        <p className="text-sm text-red-500">
          {collectionsLoadError?.message ??
            "Couldn't load collections."}
        </p>
      ) : collections.length === 0 ? (
        <p className="text-sm text-neutral-400">
          No collections available.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          <select
            value={selectedId}
            onChange={(event) => handleSelect(event.target.value)}
            className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
          >
            <option value="">Select a collection…</option>

            {collections.map((collection) => (
              <option key={collection.id} value={collection.id}>
                {collection.title}
              </option>
            ))}
          </select>

          {selected && (
            <>
              <input
                required
                type="text"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Collection title"
                className="rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
              />

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={status === "working" || !title.trim()}
                  className="flex-1 rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                >
                  {status === "working"
                    ? "Saving…"
                    : status === "done"
                      ? "Saved ✓"
                      : "Save title"}
                </button>

                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={status === "working"}
                  className="rounded-md border border-red-200 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                >
                  Delete
                </button>
              </div>

              <div className="mt-2 border-t border-neutral-100 pt-3">
                <p className="mb-2 text-xs font-medium text-neutral-700">
                  Products in collection
                </p>

                {membershipLoading || productsLoading ? (
                  <p className="text-xs text-neutral-400">
                    Loading products…
                  </p>
                ) : membershipError || productsError ? (
                  <p className="text-xs text-red-500">
                    {membershipLoadError?.message ??
                      productsLoadError?.message ??
                      "Couldn't load collection products."}
                  </p>
                ) : (
                  <div className="flex flex-col gap-2">
                    {collectionProducts.length === 0 ? (
                      <p className="text-xs text-neutral-400">
                        No products in this collection.
                      </p>
                    ) : (
                      <div className="flex flex-col gap-1">
                        {collectionProducts.map((product) => (
                          <div
                            key={product.id}
                            className="flex items-center justify-between rounded-md bg-neutral-50 px-2 py-1.5"
                          >
                            <span className="truncate text-xs text-neutral-700">
                              {product.title}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                handleRemoveProduct(product.id)
                              }
                              disabled={membershipStatus === "working"}
                              className="ml-2 text-xs text-red-500 hover:text-red-700 disabled:opacity-50"
                            >
                              Remove
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    {availableProducts.length > 0 ? (
                      <div className="flex gap-2">
                        <select
                          value={productIdToAdd}
                          onChange={(event) =>
                            setProductIdToAdd(event.target.value)
                          }
                          className="min-w-0 flex-1 rounded-md border border-neutral-300 px-2 py-1.5 text-sm"
                        >
                          <option value="">Select a product to add…</option>

                          {availableProducts.map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.title}
                            </option>
                          ))}
                        </select>

                        <button
                          type="button"
                          onClick={handleAddProduct}
                          disabled={
                            membershipStatus === "working" ||
                            !productIdToAdd
                          }
                          className="rounded-md bg-neutral-900 px-3 py-1.5 text-xs font-medium text-white disabled:opacity-50"
                        >
                          Add
                        </button>
                      </div>
                    ) : (
                      <p className="text-xs text-neutral-400">
                        All available products are already included.
                      </p>
                    )}

                    {membershipStatus === "done" && (
                      <p className="text-xs text-green-600">Updated ✓</p>
                    )}

                    {membershipErrorMessage && (
                      <p className="text-xs text-red-500">
                        {membershipErrorMessage}
                      </p>
                    )}
                  </div>
                )}
              </div>
            </>
          )}

          {error && <p className="text-xs text-red-500">{error}</p>}
        </div>
      )}
    </div>
  );
}

function RemoveButton({ onRemove }: { onRemove: () => void }) {
  return (
    <button
      type="button"
      onClick={onRemove}
      aria-label="Remove widget"
      className="absolute right-2 top-2 hidden h-5 w-5 items-center justify-center rounded-full text-neutral-400 hover:bg-neutral-200 hover:text-neutral-700 group-hover:flex"
    >
      ×
    </button>
  );
}