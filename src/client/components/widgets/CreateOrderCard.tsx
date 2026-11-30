"use client";

import { useState, type FormEvent } from "react";
import { runCreateAction } from "@/client/api/endpoints";
import { Input, Select } from "@/client/components/ui/fields";
import { ErrorText, LoadErrorText, MutedText } from "@/client/components/ui/text";
import { ActionCard } from "@/client/components/widgets/ActionCard";
import { CreateButton } from "@/client/components/widgets/CreateButton";
import type { WidgetCardProps } from "@/client/components/widgets/types";
import { useAsyncAction } from "@/client/hooks/useAsyncAction";
import { useShopifyCustomers, useShopifyProducts } from "@/client/hooks/useShopifyLists";
import type { CustomerOption, ProductOption } from "@/shared/shopify-options";

export function CreateOrderCard({ title, onRemove }: WidgetCardProps) {
  const products = useShopifyProducts();
  const customers = useShopifyCustomers();

  function renderContent() {
    if (products.isLoading || customers.isLoading) return <MutedText>Loading products and customers…</MutedText>;
    if (products.isError) return <LoadErrorText>{products.error.message}</LoadErrorText>;
    if (!products.data?.length) return <MutedText>No products available.</MutedText>;

    return (
      <OrderForm
        products={products.data}
        customers={customers.data ?? []}
        customersError={customers.error?.message}
      />
    );
  }

  return (
    <ActionCard title={title} onRemove={onRemove}>
      {renderContent()}
    </ActionCard>
  );
}

interface OrderFormProps {
  products: ProductOption[];
  customers: CustomerOption[];
  customersError?: string;
}

function OrderForm({ products, customers, customersError }: OrderFormProps) {
  const [customerId, setCustomerId] = useState("");
  const [variantId, setVariantId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const { status, error, run } = useAsyncAction();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      await runCreateAction("create_order", { customerId, variantId, quantity });
      setQuantity("1");
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2">
      {customersError && (
        <p className="text-xs text-amber-600">{customersError} Guest drafts are still available.</p>
      )}

      <Select value={customerId} onChange={(event) => setCustomerId(event.target.value)}>
        <option value="">No customer — guest draft</option>
        {customers.map(({ id, displayName, email }) => (
          <option key={id} value={id}>
            {email ? `${displayName} — ${email}` : displayName}
          </option>
        ))}
      </Select>

      <Select required value={variantId} onChange={(event) => setVariantId(event.target.value)}>
        <option value="">Select a product…</option>
        {products.map((product) => (
          <option key={product.variantId} value={product.variantId}>
            {`${product.title} — $${product.price} (${product.stock} in stock)`}
          </option>
        ))}
      </Select>

      <Input
        required
        type="number"
        min="1"
        step="1"
        value={quantity}
        onChange={(event) => setQuantity(event.target.value)}
        placeholder="Quantity"
      />

      <CreateButton status={status} />
      <ErrorText>{error}</ErrorText>
    </form>
  );
}
