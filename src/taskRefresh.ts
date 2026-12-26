export type TaskSnapshot = {
  title: string;
  date: string;
  deadline: string;
  status: 0 | 3;
};
export type TaskChoice = "provider" | "local";
export type TaskChange = {
  field: keyof TaskSnapshot;
  before: string | number;
  after: string | number;
  conflict: boolean;
  key: string;
};
type Local = {
  title: string;
  date: string;
  deadline?: string;
  status?: number;
  sourceTask?: TaskSnapshot;
  sourceKey?: string;
};

export function changesToTask(
  local: Local,
  incoming: TaskSnapshot,
): TaskChange[] {
  const prior = local.sourceTask,
    fields: TaskChange[] = [];
  for (const field of ["title", "date", "deadline", "status"] as const) {
    // VEYLO needs a planning date even when the provider has no schedule.
    // Removing a source schedule must not move this task to the day of refresh.
    if (field === "date" && !incoming.date) continue;
    const before = local[field] ?? (field === "status" ? 0 : ""),
      after = incoming[field];
    if (before === after || prior?.[field] === after) continue;
    if (field === "status" && after === 0 && before !== 3) continue;
    const conflict = !prior || prior[field] !== before;
    fields.push({
      field,
      before,
      after,
      conflict,
      key: JSON.stringify([local.sourceKey, field, before, after]),
    });
  }
  return fields;
}
export function showChange(
  field: TaskChange["field"],
  value: TaskChange["before"],
) {
  if (field === "status")
    return (
      ["To do", "In progress", "Review", "Done"][Number(value)] ?? "Unknown"
    );
  return value || "None";
}
