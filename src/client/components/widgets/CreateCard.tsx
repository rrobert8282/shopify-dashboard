"use client";

import { useState, type FormEvent } from "react";
import type { QueryKey } from "@tanstack/react-query";
import { runCreateAction } from "@/client/api/endpoints";
import { queryKeys } from "@/client/api/query-keys";
import { Input } from "@/client/components/ui/fields";
import { ErrorText } from "@/client/components/ui/text";
import { ActionCard } from "@/client/components/widgets/ActionCard";
import { CreateButton } from "@/client/components/widgets/CreateButton";
import type { WidgetCardProps } from "@/client/components/widgets/types";
import { useAsyncAction } from "@/client/hooks/useAsyncAction";
import { useInvalidate } from "@/client/hooks/useInvalidate";
import { getActionFields } from "@/shared/widgets/action-fields";

/** Data that becomes stale after each create action. */
const STALE_KEYS: Record<string, QueryKey[]> = {
  create_product: [queryKeys.products],
  create_collection: [queryKeys.collections],
  create_customer: [queryKeys.customers, queryKeys.widget("customers_count")],
};

/** A create form generated from the widget's field definitions. */
export function CreateCard({ widgetKey, title, onRemove }: WidgetCardProps) {
  const [values, setValues] = useState<Record<string, string>>({});
  const { status, error, run } = useAsyncAction();
  const invalidate = useInvalidate();

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void run(async () => {
      await runCreateAction(widgetKey, values);
      await invalidate(...(STALE_KEYS[widgetKey] ?? []));
      setValues({});
    });
  }

  return (
    <ActionCard title={title} onRemove={onRemove}>
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        {getActionFields(widgetKey)?.map(({ name, label, type, required }) => (
          <Input
            key={name}
            type={type}
            required={required}
            placeholder={label}
            value={values[name] ?? ""}
            onChange={(event) => setValues((current) => ({ ...current, [name]: event.target.value }))}
          />
        ))}
        <CreateButton status={status} />
        <ErrorText>{error}</ErrorText>
      </form>
    </ActionCard>
  );
}
