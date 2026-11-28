import { describe, expect, it } from "vitest";
import { createMutationQueue } from "./queue";

describe("mutation queue", () => {
  it("runs work in order even when started together", async () => {
    const enqueue = createMutationQueue();
    const seen: number[] = [];
    const first = enqueue(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
      seen.push(1);
    });
    const second = enqueue(async () => {
      seen.push(2);
    });
    await Promise.all([first, second]);
    expect(seen).toEqual([1, 2]);
  });
});
