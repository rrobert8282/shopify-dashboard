"use client";

import { useState } from "react";
import { deleteProduct, updateProduct } from "@/client/api/endpoints";
import { queryKeys } from "@/client/api/query-keys";
import { Input, Select } from "@/client/components/ui/fields";
import { ErrorText, LoadErrorText, MutedText } from "@/client/components/ui/text";
import { ActionCard } from "@/client/components/widgets/ActionCard";
import { SaveDeleteButtons } from "@/client/components/widgets/SaveDeleteButtons";
import type { WidgetCardProps } from "@/client/components/widgets/types";
import { useAsyncAction } from "@/client/hooks/useAsyncAction";
import { useInvalidate } from "@/client/hooks/useInvalidate";
import { useShopifyProducts } from "@/client/hooks/useShopifyLists";
import type { ProductOption } from "@/shared/shopify-options";

export function EditProductCard({ title, onRemove }: WidgetCardProps) {
  const products = useShopifyProducts();

  function renderContent() {
    if (products.isLoading) return <MutedText>Loading products…</MutedText>;
    if (products.isError) return <LoadErrorText>{products.error.message}</LoadErrorText>;
    return <ProductEditor products={products.data ?? []} />;
  }

  return (
    <ActionCard title={title} onRemove={onRemove}>
      {renderContent()}
    </ActionCard>
  );
}

function ProductEditor({ products }: { products: ProductOption[] }) {
  const [selectedId, setSelectedId] = useState("");
  const selected = products.find(({ id }) => id === selectedId);

  return (
    <div className="flex flex-col gap-2">
      <Select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
        <option value="">Select a product…</option>
        {products.map(({ id, title }) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </Select>

      {selected && <ProductForm key={selected.id} product={selected} onDeleted={() => setSelectedId("")} />}
    </div>
  );
}

interface ProductFormProps {
  product: ProductOption;
  onDeleted: () => void;
}

/** Mounted per product, so selecting another one starts from its values. */
function ProductForm({ product, onDeleted }: ProductFormProps) {
  const [title, setTitle] = useState(product.title);
  const [price, setPrice] = useState(product.price);
  const [stock, setStock] = useState(String(product.stock));
  const { status, error, run } = useAsyncAction();
  const invalidate = useInvalidate();

  const refresh = () => invalidate(queryKeys.products, queryKeys.widget("top_products"));

  function handleSave() {
    void run(async () => {
      await updateProduct(product, { title, price, stock });
      await refresh();
    });
  }

  function handleDelete() {
    if (!confirm(`Delete "${product.title}" permanently?`)) return;

    void run(
      async () => {
        await deleteProduct(product.id);
        await refresh();
        onDeleted();
      },
      { showDone: false }
    );
  }

  return (
    <>
      <Input type="text" value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Title" />
      <Input type="number" value={price} onChange={(event) => setPrice(event.target.value)} placeholder="Price" />
      <Input type="number" value={stock} onChange={(event) => setStock(event.target.value)} placeholder="Stock" />

      <SaveDeleteButtons status={status} saveLabel="Save" onSave={handleSave} onDelete={handleDelete} />
      <ErrorText>{error}</ErrorText>
    </>
  );
}
