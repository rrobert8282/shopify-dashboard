"use client";

import { useEffect, useState } from "react";
import { useSession, signOut } from "next-auth/react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { WIDGET_CATALOG, getWidgetDefinition } from "@/lib/widgets/catalog";
import { useWidgetData } from "@/lib/widgets/useWidgetData";
import { ACTION_REGISTRY, getActionDefinition } from "@/lib/widgets/actions";
import {
  SHOPIFY_PRODUCTS_QUERY_KEY,
  SHOPIFY_CUSTOMERS_QUERY_KEY,
  useShopifyProducts,
  useShopifyCustomers,
} from "@/lib/widgets/useShopifyLists";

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

  useEffect(() => {
    if (selectedKeys !== null || layoutLoading || savedLayout === undefined) return;

    if (savedLayout.initialized) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSelectedKeys(savedLayout.layout);
    } else {
      setSelectedKeys(DEFAULT_WIDGET_KEYS);
      saveLayout(DEFAULT_WIDGET_KEYS);
    }
  }, [savedLayout, layoutLoading, selectedKeys]);

  function addWidget(key: string) {
    if (selectedKeys === null || selectedKeys.includes(key)) return;

    const next = [...selectedKeys, key];
    setSelectedKeys(next);
    void saveLayout(next);
  }

  function removeWidget(key: string) {
    if (selectedKeys === null) return;

    const next = selectedKeys.filter((existingKey) => existingKey !== key);
    setSelectedKeys(next);
    void saveLayout(next);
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

function ResetDemoDataButton() {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<"idle" | "working" | "done" | "error">("idle");

  async function handleReset() {
    if (!confirm("This deletes every demo product/order created through this dashboard, for all users. Continue?")) {
      return;
    }
    setStatus("working");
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
    } catch {
      setStatus("error");
    }
    setTimeout(() => setStatus("idle"), 3000);
  }

  return (
    <button
      type="button"
      onClick={handleReset}
      disabled={status === "working"}
      className="rounded-md px-3 py-1.5 text-xs font-medium text-neutral-500 hover:bg-neutral-50 hover:text-neutral-700 disabled:opacity-50"
    >
      {status === "working" ? "Resetting…" : status === "done" ? "Reset ✓" : status === "error" ? "Failed" : "Reset demo data"}
    </button>
  );
}

// edit_product is a special case (dropdown + prefilled form), not the
// generic ACTION_REGISTRY fields-form pattern the other actions use.
const SPECIAL_ACTION_KEYS = ["edit_product"];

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

function WidgetGrid({
  selectedKeys,
  onRemoveWidget,
}: {
  selectedKeys: string[];
  onRemoveWidget: (key: string) => void;
}) {
  const metricKeys = selectedKeys.filter((k) => getWidgetDefinition(k)?.category === "metric");
  const listKeys = selectedKeys.filter((k) => getWidgetDefinition(k)?.category === "list");
  const actionKeys = selectedKeys.filter((k) => getWidgetDefinition(k)?.category === "action");

  return (
    <>
      {metricKeys.length > 0 && (
        <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          {metricKeys.map((key) => {
            const widget = getWidgetDefinition(key)!;
            return (
              <MetricCard key={key} title={widget.title} widgetKey={key} onRemove={() => onRemoveWidget(key)} />
            );
          })}
        </div>
      )}

      {listKeys.length > 0 && (
        <div className="mb-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {listKeys.map((key) => {
            const widget = getWidgetDefinition(key)!;
            return (
              <ListCard key={key} title={widget.title} widgetKey={key} onRemove={() => onRemoveWidget(key)} />
            );
          })}
        </div>
      )}

      {actionKeys.length > 0 && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {actionKeys.map((key) => {
            const widget = getWidgetDefinition(key)!;
            if (key === "edit_product") {
              return <EditProductCard key={key} onRemove={() => onRemoveWidget(key)} />;
            }

            if (key === "create_order") {
              return <CreateOrderCard key={key} onRemove={() => onRemoveWidget(key)} />;
            }

            return (
              <ActionCard key={key} title={widget.title} widgetKey={key} onRemove={() => onRemoveWidget(key)} />
            );
          })}
        </div>
      )}
      {selectedKeys.length === 0 && (
        <p className="text-sm text-neutral-400">
          No widgets yet — use &quot;Add widget&quot; to build your dashboard.
        </p>
      )}
    </>
  );
}

function MetricCard({ title, widgetKey, onRemove }: { title: string; widgetKey: string; onRemove: () => void }) {
  const { data, isLoading, isError } = useWidgetData(widgetKey);
  const value = isLoading ? "…" : isError ? "—" : data?.type === "metric" ? data.value : "—";

  return (
    <div className="group relative rounded-lg bg-neutral-50 p-4">
      <RemoveButton onRemove={onRemove} />
      <p className="mb-1 text-xs text-neutral-500">{title}</p>
      <p className="text-2xl font-medium text-neutral-900">{value}</p>
      {isError && <p className="mt-1 text-xs text-red-500">Couldn&apos;t load this widget</p>}
    </div>
  );
}

function ListCard({ title, widgetKey, onRemove }: { title: string; widgetKey: string; onRemove: () => void }) {
  const { data, isLoading, isError } = useWidgetData(widgetKey);
  const rows = data?.type === "list" ? data.rows : [];

  return (
    <div className="group relative rounded-xl border border-neutral-200 p-4">
      <RemoveButton onRemove={onRemove} />
      <p className="mb-3 text-sm font-medium text-neutral-900">{title}</p>
      {isLoading ? (
        <p className="text-sm text-neutral-400">Loading…</p>
      ) : isError ? (
        <p className="text-sm text-red-500">Couldn&apos;t load this widget.</p>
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
      if (!res.ok) throw new Error(body.error ?? "Failed");
      if (widgetKey === "create_product") {
        await queryClient.invalidateQueries({
          queryKey: SHOPIFY_PRODUCTS_QUERY_KEY,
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
    <div className="group relative rounded-lg border border-neutral-200 p-4">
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
  } = useShopifyProducts();

  const {
    data: customers = [],
    isLoading: customersLoading,
    isError: customersError,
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
    <div className="group relative rounded-lg border border-neutral-200 p-4">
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
          Couldn&apos;t load products.
        </p>
      ) : products.length === 0 ? (
        <p className="text-sm text-neutral-400">
          No products available.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-2">
          {customersError && (
            <p className="text-xs text-amber-600">
              Customers couldn&apos;t load. Guest drafts are still available.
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

      await queryClient.invalidateQueries({
        queryKey: SHOPIFY_PRODUCTS_QUERY_KEY,
      });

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

      await queryClient.invalidateQueries({
        queryKey: SHOPIFY_PRODUCTS_QUERY_KEY,
      });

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
    <div className="group relative rounded-lg border border-neutral-200 p-4">
      <RemoveButton onRemove={onRemove} />
      <p className="mb-3 text-sm font-medium text-neutral-900">Edit product</p>

      {productsLoading ? (
        <p className="text-sm text-neutral-400">Loading products…</p>
      ) : productsError ? (
        <p className="text-sm text-red-500">
          Couldn&apos;t load products.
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