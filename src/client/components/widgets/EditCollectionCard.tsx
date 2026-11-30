"use client";

import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { deleteCollection, renameCollection } from "@/client/api/endpoints";
import { queryKeys } from "@/client/api/query-keys";
import { Input, Select } from "@/client/components/ui/fields";
import { ErrorText, LoadErrorText, MutedText } from "@/client/components/ui/text";
import { ActionCard } from "@/client/components/widgets/ActionCard";
import { CollectionMembers } from "@/client/components/widgets/CollectionMembers";
import { SaveDeleteButtons } from "@/client/components/widgets/SaveDeleteButtons";
import type { WidgetCardProps } from "@/client/components/widgets/types";
import { useAsyncAction } from "@/client/hooks/useAsyncAction";
import { useInvalidate } from "@/client/hooks/useInvalidate";
import { useShopifyCollections } from "@/client/hooks/useShopifyLists";
import type { CollectionOption } from "@/shared/shopify-options";

export function EditCollectionCard({ title, onRemove }: WidgetCardProps) {
  const collections = useShopifyCollections();

  function renderContent() {
    if (collections.isLoading) return <MutedText>Loading collections…</MutedText>;
    if (collections.isError) return <LoadErrorText>{collections.error.message}</LoadErrorText>;
    if (!collections.data?.length) return <MutedText>No collections available.</MutedText>;
    return <CollectionEditor collections={collections.data} />;
  }

  return (
    <ActionCard title={title} onRemove={onRemove}>
      {renderContent()}
    </ActionCard>
  );
}

function CollectionEditor({ collections }: { collections: CollectionOption[] }) {
  const [selectedId, setSelectedId] = useState("");
  const selected = collections.find(({ id }) => id === selectedId);

  return (
    <div className="flex flex-col gap-2">
      <Select value={selectedId} onChange={(event) => setSelectedId(event.target.value)}>
        <option value="">Select a collection…</option>
        {collections.map(({ id, title }) => (
          <option key={id} value={id}>
            {title}
          </option>
        ))}
      </Select>

      {selected && <CollectionForm key={selected.id} collection={selected} onDeleted={() => setSelectedId("")} />}
    </div>
  );
}

interface CollectionFormProps {
  collection: CollectionOption;
  onDeleted: () => void;
}

/** Mounted per collection, so selecting another one starts from its values. */
function CollectionForm({ collection, onDeleted }: CollectionFormProps) {
  const [title, setTitle] = useState(collection.title);
  const { status, error, run } = useAsyncAction();
  const queryClient = useQueryClient();
  const invalidate = useInvalidate();

  function handleSave() {
    void run(async () => {
      await renameCollection(collection.id, title);
      await invalidate(queryKeys.collections);
    });
  }

  function handleDelete() {
    if (!confirm(`Delete "${collection.title}" permanently?`)) return;

    void run(
      async () => {
        await deleteCollection(collection.id);
        queryClient.removeQueries({ queryKey: queryKeys.collectionProducts(collection.id) });
        await invalidate(queryKeys.collections);
        onDeleted();
      },
      { showDone: false }
    );
  }

  return (
    <>
      <Input
        required
        type="text"
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Collection title"
      />

      <SaveDeleteButtons
        status={status}
        saveLabel="Save title"
        canSave={title.trim() !== ""}
        onSave={handleSave}
        onDelete={handleDelete}
      />

      <CollectionMembers collectionId={collection.id} />
      <ErrorText>{error}</ErrorText>
    </>
  );
}
