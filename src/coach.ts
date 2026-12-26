import { shiftDay } from "./suggest.ts";
type Row = Record<string, any>;
const minutes = (stamp: number) => Math.round(stamp / 60000);
function label(at: number) {
  const d = new Date(at * 60000),
    pad = (n: number) => String(n).padStart(2, "0");
  return (
    [d.getFullYear(), pad(d.getMonth() + 1), pad(d.getDate())].join("-") +
    " " +
    pad(d.getHours()) +
    ":" +
    pad(d.getMinutes())
  );
}
export function availableWindows(
  items: Row[],
  profile: Row,
  date: string,
  now: Date,
  rest: number,
) {
  const weekday = new Date(date + "T12:00").getDay();
  if (!(profile.days || [1, 2, 3, 4, 5]).includes(weekday)) return [];
  const from = profile.start || "09:00",
    to = profile.end || "17:00";
  const start = minutes(Date.parse(date + "T" + from));
  const end = minutes(Date.parse(shiftDay(date, to < from ? 1 : 0) + "T" + to));
  let cursor = Math.max(start, Math.ceil(now.valueOf() / 60000));
  const busy = items
    .filter((r) => !r.archived && r.status !== 3 && r.time && r.date)
    .map((r) => {
      const at = minutes(Date.parse(r.date + "T" + r.time));
      return {
        start: at - rest,
        end: at + Math.max(1, +r.minutes || 30) + rest,
      };
    })
    .filter((x) => x.end > cursor && x.start < end)
    .sort((a, b) => a.start - b.start);
  const gaps = [];
  for (const block of [...busy, { start: end, end }]) {
    if (cursor < block.start)
      gaps.push({
        start: label(cursor),
        end: label(block.start),
        minutes: block.start - cursor,
      });
    cursor = Math.max(cursor, block.end);
  }
  return gaps;
}
export function recommendPriority(r: Row, today: string) {
  if (r.archived || r.locked || r.status === 3 || r.meeting || r.priority === 0)
    return null;
  const due = r.deadline || r.date;
  if (!due) return null;
  const priority = due < today ? 0 : due <= shiftDay(today, 1) ? 1 : 2;
  if (priority >= r.priority || due > shiftDay(today, 7)) return null;
  return { priority, reason: (r.deadline ? "Deadline " : "Scheduled ") + due };
}
export function breakdown(title: string) {
  if (/exam|study|revise|revision|course/i.test(title))
    return [
      "List the topics and mark the difficult ones",
      "Review the first topic without notes",
      "Solve practice questions under a time limit",
      "Check errors and schedule the next revision",
    ];
  if (/research|report|essay|assignment|proposal|paper/i.test(title))
    return [
      "Confirm the question and submission requirements",
      "Collect evidence and record the sources",
      "Outline the main points and write a first draft",
      "Verify citations and proofread the final copy",
    ];
  if (/bug|software|website|implement|debug|build|app\b/i.test(title))
    return [
      "Define the expected behavior and edge cases",
      "Reproduce the problem or write a failing test",
      "Implement the smallest working change",
      "Run regression checks and document the result",
    ];
  if (/invoice|client|contract|payment/i.test(title))
    return [
      "Confirm the scope and agreed terms",
      "Check delivery and payment records",
      "Prepare the document for review",
      "Check figures and record the next follow-up",
    ];
  return [
    "Define the outcome and how to check it",
    "List the resources and dependencies",
    "Complete the first usable version",
    "Compare the result with the goal and note remaining work",
  ];
}
export function addSteps(existing: Row[], titles: string[]) {
  const result = [...existing];
  const seen = new Set(result.map((x) => x.title.trim().toLowerCase()));
  for (const input of titles) {
    const title = input.trim();
    if (!title || seen.has(title.toLowerCase())) continue;
    if (title.length > 500 || result.length >= 100)
      throw Error("Use up to 100 subtasks of 500 characters each.");
    seen.add(title.toLowerCase());
    result.push({ title, done: false });
  }
  return result;
}
