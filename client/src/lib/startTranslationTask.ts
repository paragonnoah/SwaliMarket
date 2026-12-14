type TranslationJob = {
  id: number;
  [key: string]: unknown;
};

type ClaimResult = {
  taskId: number;
  [key: string]: unknown;
};

export async function startTranslationTask({
  job,
  claim,
  open,
}: {
  job: TranslationJob;
  claim: (input: { opportunityId: number }) => Promise<ClaimResult>;
  open: (task: TranslationJob & { taskId: number }) => void;
}) {
  const result = await claim({ opportunityId: job.id });
  open({ ...job, taskId: result.taskId });
  return result;
}
