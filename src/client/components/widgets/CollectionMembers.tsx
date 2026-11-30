"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { addProductToCollection, removeProductFromCollection } from "@/client/api/endpoints";
import { queryKeys } from "@/client/api/query-keys";
import { Button } from "@/client/components/ui/Button";
import { Select } from "@/client/components/ui/fields";
import { ErrorText } from "@/client/components/ui/text";
import { useAsyncAction } from "@/client/hooks/useAsyncAction";
import { useInvalidate } from "@/client/hooks/useInvalidate";
import { useShopifyCollectionProducts, useShopifyProducts } from "@/client/hooks/useShopifyLists";
import type { CollectionProduct } from "@/shared/shopify-options";

/** Shopify removes products asynchronously; wait before reading them again. */
const REMOVAL_REFETCH_MS = 1500;

export function CollectionMembers({ collectionId }: { collectionId: string }) {
  const members = useShopifyCollectionProducts(collectionId);
  const products = useShopifyProducts();
  const loadError = members.error ?? products.error;

  function renderContent() {
    if (members.isLoading || products.isLoading) return <p className="text-xs text-neutral-400">Loading products…</p>;
    if (loadError) return <ErrorText>{loadError.message}</ErrorText>;

    return <MemberEditor collectionId={collectionId} members={members.data ?? []} products={products.data ?? []} />;
  }

  return (
    <div className="mt-2 border-t border-neutral-100 pt-3">
      <p className="mb-2 text-xs font-medium text-neutral-700">Products in collection</p>
      {renderContent()}
    </div>
  );
}

interface MemberEditorProps {
  collectionId: string;
  members: CollectionProduct[];
  products: CollectionProduct[];
}

function MemberEditor({ collectionId, members, products }: MemberEditorProps) {
  const [productIdToAdd, setProductIdToAdd] = useState("");
  const { status, isWorking, error, run } = useAsyncAction();
  const queryClient = useQueryClient();
  const invalidate = useInvalidate();

  const membersKey = queryKeys.collectionProducts(collectionId);
  const memberIds = new Set(members.map(({ id }) => id));
  const available = products.filter(({ id }) => !memberIds.has(id));

  function handleAdd() {
    void run(async () => {
      await addProductToCollection(collectionId, productIdToAdd);
      await invalidate(membersKey);
      setProductIdToAdd("");
    });
  }

  function handleRemove(productId: string) {
    void run(async () => {
      await removeProductFromCollection(collectionId, productId);
      queryClient.setQueryData<CollectionProduct[]>(membersKey, (current = []) =>
        current.filter(({ id }) => id !== productId)
      );
      setTimeout(() => void invalidate(membersKey), REMOVAL_REFETCH_MS);
    });
  }

  return (
    <div className="flex flex-col gap-2">
      <MemberList members={members} disabled={isWorking} onRemove={handleRemove} />

      {available.length > 0 ? (
        <div className="flex gap-2">
          <Select
            value={productIdToAdd}
            onChange={(event) => setProductIdToAdd(event.target.value)}
            className="min-w-0 flex-1"
          >
            <option value="">Select a product to add…</option>
            {available.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </Select>

          <Button onClick={handleAdd} disabled={isWorking || !productIdToAdd}>
            Add
          </Button>
        </div>
      ) : (
        <p className="text-xs text-neutral-400">All available products are already included.</p>
      )}

      {status === "done" && <p className="text-xs text-green-600">Updated ✓</p>}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

interface MemberListProps {
  members: CollectionProduct[];
  disabled: boolean;
  onRemove: (productId: string) => void;
}

function MemberList({ members, disabled, onRemove }: MemberListProps) {
  if (members.length === 0) return <p className="text-xs text-neutral-400">No products in this collection.</p>;

  return (
    <div className="flex flex-col gap-1">
      {members.map(({ id, title }) => (
        <div key={id} className="flex items-center justify-between rounded-md bg-neutral-50 px-2 py-1.5">
          <span className="truncate text-xs text-neutral-700">{title}</span>
          <button
            type="button"
            onClick={() => onRemove(id)}
            disabled={disabled}
            className="ml-2 text-xs text-red-500 hover:text-red-700 disabled:opacity-50"
          >
            Remove
          </button>
        </div>
      ))}
    </div>
  );
}
