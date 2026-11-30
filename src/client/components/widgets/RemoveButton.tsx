export function RemoveButton({ onRemove }: { onRemove: () => void }) {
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
