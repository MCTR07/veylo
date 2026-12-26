type Row = Record<string, any>;
export const retentionChoices = [0, 7, 30, 60, 90, 180, 365];
export function reviewArchive(board: Row, now: number): Row[] {
  const days = board.retentionDays;
  if (!days || !retentionChoices.includes(days)) return [];
  const ref = new Set<number>();
  for (const x of board.items) {
    for (const key of ["invoiceId", "billingEntry", "nextId"])
      if (x[key]) ref.add(+x[key]);
    for (const id of x.dependencies || []) ref.add(+id);
  }
  for (const f of board.sessions || []) if (f.task) ref.add(+f.task);
  const cutoff = now - days * 86400000;
  return board.items
    .filter(
      (r: Row) =>
        r.archived === true &&
        r.type === "Task" &&
        Number.isSafeInteger(r.archivedAt) &&
        r.archivedAt > 0 &&
        r.archivedAt <= cutoff &&
        !ref.has(r.id) &&
        !r.module &&
        !r.locked &&
        !r.repeat &&
        !r.series &&
        !r.nextId &&
        !r.links &&
        !r.dependencies?.length &&
        !r.sourceKey &&
        !r.meeting &&
        !r.attachmentKey &&
        !r.invoiceId &&
        !r.billingEntry &&
        !r.amount,
    )
    .map((r: Row) => structuredClone(r));
}
// Check every selection against the current state before mutating any row.
export function removeReviewed(board: Row, selection: Row[], now: number) {
  const current = new Map(reviewArchive(board, now).map((r) => [r.id, r]));
  const ids = new Set(selection.map((r) => r.id));
  if (
    new Set(board.items.map((r: Row) => r.id)).size !== board.items.length ||
    !ids.size ||
    ids.size !== selection.length ||
    selection.some(
      (s) => JSON.stringify(current.get(s.id)) !== JSON.stringify(s),
    )
  )
    throw Error("The archive changed. Review it again.");
  board.items = board.items.filter((r: Row) => !ids.has(r.id));
}
