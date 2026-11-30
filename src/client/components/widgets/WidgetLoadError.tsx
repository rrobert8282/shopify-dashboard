import type { UseQueryResult } from "@tanstack/react-query";
import type { ApiError } from "@/client/api/request";

export function WidgetLoadError({ query }: { query: UseQueryResult<unknown, ApiError> }) {
  const { error, refetch, isFetching } = query;
  if (!error) return null;

  return (
    <div className="mt-2">
      <p className="text-xs text-red-500">{error.message}</p>

      {error.retryable && (
        <button
          type="button"
          onClick={() => void refetch()}
          disabled={isFetching}
          className="mt-2 rounded-md border border-red-200 px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
        >
          {isFetching ? "Retrying…" : "Try again"}
        </button>
      )}
    </div>
  );
}
