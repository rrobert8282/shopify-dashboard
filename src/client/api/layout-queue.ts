import { saveLayout } from "@/client/api/endpoints";

let queue: Promise<void> = Promise.resolve();

/** Saves layouts one at a time, so a slow save never overwrites a later one. */
export function queueLayoutSave(widgetKeys: string[]): Promise<void> {
  queue = queue
    .then(() => saveLayout(widgetKeys))
    .catch((error) => console.error("Failed to save dashboard layout:", error));
  return queue;
}

/** Resolves once every save queued so far has finished. */
export function pendingLayoutSaves(): Promise<void> {
  return queue;
}
