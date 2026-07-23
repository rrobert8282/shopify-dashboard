"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useQuery } from "@tanstack/react-query";
import { WIDGET_CATALOG, getWidgetDefinition } from "@/lib/widgets/catalog";
import { useWidgetData } from "@/lib/widgets/useWidgetData";

// Used only to seed a brand-new user's layout on their very first
// load — after that, the saved layout in Postgres is authoritative.
const DEFAULT_WIDGET_KEYS = [
  "revenue_30d",
  "orders_count",
  "customers_count",
  "top_products",
  "recent_orders",
];

function useSavedLayout() {
  return useQuery<{ layout: string[]; initialized: boolean }>({
    queryKey: ["layout"],
    queryFn: async () => {
      const res = await fetch("/api/layout");
      if (!res.ok) throw new Error("Failed to load layout");
      return res.json();
    },
  });
}

async function saveLayout(widgetKeys: string[]) {
  await fetch("/api/layout", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ widgetKeys }),
  }).catch(() => {
    // Best-effort save — a failed persist shouldn't break the UI;
    // the next successful add/remove will retry with the latest state.
  });
}

export default function DashboardPage() {
  const { data: session } = useSession();
  const { data: savedLayout, isLoading: layoutLoading } = useSavedLayout();
  const [selectedKeys, setSelectedKeys] = useState<string[] | null>(null);

  // Initialize local state once the saved layout has loaded. New
  // users get the default set, seeded into Postgres immediately.
  useEffect(() => {
    if (selectedKeys !== null || layoutLoading || savedLayout === undefined) return;

    if (savedLayout.initialized) {
      setSelectedKeys(savedLayout.layout);
    } else {
      setSelectedKeys(DEFAULT_WIDGET_KEYS);
      saveLayout(DEFAULT_WIDGET_KEYS);
    }
  }, [savedLayout, layoutLoading, selectedKeys]);

  function addWidget(key: string) {
    setSelectedKeys((prev) => {
      const base = prev ?? [];
      if (base.includes(key)) return base;
      const next = [...base, key];
      saveLayout(next);
      return next;
    });
  }

  function removeWidget(key: string) {
    setSelectedKeys((prev) => {
      const next = (prev ?? []).filter((k) => k !== key);
      saveLayout(next);
      return next;
    });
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
      <WidgetGrid selectedKeys={selectedKeys} onRemoveWidget={removeWidget} />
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
          <p className="text-xs text-neutral-500">Store: demo-shop.myshopify.com</p>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <WidgetPicker selectedKeys={selectedKeys} onAddWidget={onAddWidget} />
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

function WidgetPicker({
  selectedKeys,
  onAddWidget,
}: {
  selectedKeys: string[];
  onAddWidget: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);

  // Phase 6 TODO: include "action" category widgets here too, once
  // create-product/collection/order are wired up.
  const available = WIDGET_CATALOG.filter(
    (w) => w.category !== "action" && !selectedKeys.includes(w.key)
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
            <p className="px-3 py-2 text-xs text-neutral-400">
              All widgets added
            </p>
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

function WidgetGrid({
  selectedKeys,
  onRemoveWidget,
}: {
  selectedKeys: string[];
  onRemoveWidget: (key: string) => void;
}) {
  const metricKeys = selectedKeys.filter(
    (k) => getWidgetDefinition(k)?.category === "metric"
  );
  const listKeys = selectedKeys.filter(
    (k) => getWidgetDefinition(k)?.category === "list"
  );

  return (
    <>
      {metricKeys.length > 0 && (
        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {metricKeys.map((key) => {
            const widget = getWidgetDefinition(key)!;
            return (
              <MetricCard
                key={key}
                title={widget.title}
                widgetKey={key}
                onRemove={() => onRemoveWidget(key)}
              />
            );
          })}
        </div>
      )}

      {listKeys.length > 0 && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {listKeys.map((key) => {
            const widget = getWidgetDefinition(key)!;
            return (
              <ListCard
                key={key}
                title={widget.title}
                widgetKey={key}
                onRemove={() => onRemoveWidget(key)}
              />
            );
          })}
        </div>
      )}

      {selectedKeys.length === 0 && (
        <p className="text-sm text-neutral-400">
          No widgets yet — use “Add widget” to build your dashboard.
        </p>
      )}
    </>
  );
}

function MetricCard({
  title,
  widgetKey,
  onRemove,
}: {
  title: string;
  widgetKey: string;
  onRemove: () => void;
}) {
  const { data, isLoading, isError } = useWidgetData(widgetKey);
  const value =
    isLoading ? "…" : isError ? "—" : data?.type === "metric" ? data.value : "—";

  return (
    <div className="group relative rounded-lg bg-neutral-50 p-4">
      <RemoveButton onRemove={onRemove} />
      <p className="mb-1 text-xs text-neutral-500">{title}</p>
      <p className="text-2xl font-medium text-neutral-900">{value}</p>
      {isError && <p className="mt-1 text-xs text-red-500">Couldn't load this widget</p>}
    </div>
  );
}

function ListCard({
  title,
  widgetKey,
  onRemove,
}: {
  title: string;
  widgetKey: string;
  onRemove: () => void;
}) {
  const { data, isLoading, isError } = useWidgetData(widgetKey);
  const rows = data?.type === "list" ? data.rows : [];

  return (
    <div className="group relative rounded-xl border border-neutral-200 p-4">
      <RemoveButton onRemove={onRemove} />
      <p className="mb-3 text-sm font-medium text-neutral-900">{title}</p>
      {isLoading ? (
        <p className="text-sm text-neutral-400">Loading…</p>
      ) : isError ? (
        <p className="text-sm text-red-500">Couldn't load this widget.</p>
      ) : rows.length === 0 ? (
        <p className="text-sm text-neutral-400">No data.</p>
      ) : (
        <table className="w-full text-sm">
          <tbody>
            {rows.map((row, i) => (
              <tr key={row.label} className={i > 0 ? "border-t border-neutral-100" : ""}>
                <td className="py-1.5 text-neutral-500">{row.label}</td>
                <td className="py-1.5 text-right text-neutral-900">{row.value}</td>
              </tr>
            ))}
          </tbody>
        </table>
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