import { expect, it, vi } from "vitest";
import { saveLayout } from "@/client/api/endpoints";
import { pendingLayoutSaves, queueLayoutSave } from "./layout-queue";

vi.mock("@/client/api/endpoints", () => ({ saveLayout: vi.fn() }));

it("runs saves in order and continues after a failure", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const log: string[] = [];
  vi.mocked(saveLayout).mockImplementation(async ([key]) => {
    log.push(`start ${key}`);
    await Promise.resolve();
    if (key === "a") throw new Error("offline");
    log.push(`end ${key}`);
  });

  void queueLayoutSave(["a"]);
  void queueLayoutSave(["b"]);
  void queueLayoutSave(["c"]);
  await pendingLayoutSaves();

  expect(log).toEqual(["start a", "start b", "end b", "start c", "end c"]);
});
