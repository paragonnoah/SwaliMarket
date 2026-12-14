import { describe, expect, it, vi } from "vitest";

import { startTranslationTask } from "../client/src/lib/startTranslationTask";

describe("startTranslationTask", () => {
  it("opens the claimed task without refreshing or shuffling opportunities", async () => {
    const job = { id: 1_002_345, sourceText: "cup", targetLanguage: "Swahili" };
    const claim = vi.fn().mockResolvedValue({ taskId: 77, status: "claimed" });
    const open = vi.fn();

    await startTranslationTask({ job, claim, open });

    expect(claim).toHaveBeenCalledWith({ opportunityId: job.id });
    expect(open).toHaveBeenCalledWith({ ...job, taskId: 77 });
  });

  it("opens a stored Basic translation task immediately instead of queueing it", async () => {
    const job = { id: 42, sourceText: "welcome", targetLanguage: "Kikuyu" };
    const claim = vi.fn().mockResolvedValue({ success: true, taskId: 91, status: "claimed" });
    const open = vi.fn();

    await startTranslationTask({ job, claim, open });

    expect(open).toHaveBeenCalledWith({ ...job, taskId: 91 });
  });
});
