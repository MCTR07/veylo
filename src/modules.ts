import { recordSla } from "./ticketSla.ts";
const school = [
  "Subjects",
  "Semester plan",
  "Timetable",
  "Attendance",
  "Assignments",
  "Exams",
  "Practicals",
  "Assessments",
  "Revision",
  "Study goals",
  "Grades",
  "Research",
  "Study sessions",
  "Academic calendar",
  "Notes",
];
const office = [
  "Meetings",
  "Reports",
  "Follow-ups",
  "Approvals",
  "Deadlines",
  "Objectives",
  "Timesheets",
  "Performance",
  "Documents",
];
export const catalog: Record<string, string[]> = {
  "IT employee": [
    "Service desk",
    "Sprints",
    "Backlog",
    "Releases",
    "Stand-ups",
    "Meetings",
    "Timesheets",
    "Knowledge base",
  ],
  Student: school,
  "IT student": [
    ...school,
    "Coding practice",
    "DSA",
    "Projects",
    "Internships",
    "Placement",
    "Certifications",
    "Labs",
  ],
  "Non-IT employee": office,
  Professional: office,
  Freelancer: [
    "Clients",
    "Projects",
    "Proposals",
    "Deliverables",
    "Revisions",
    "Invoices",
    "Payments",
    "Billable hours",
    "Budgets",
    "Contracts",
    "Deadlines",
    "Portfolio",
  ],
  "Business owner": [
    "Projects",
    "Objectives",
    "Clients",
    "Expenses",
    "Revenue",
    "Invoices",
    "Team plan",
    "Business calendar",
  ],
  Other: [
    "Habits",
    "Goals",
    "Routines",
    "Shopping",
    "Reading",
    "Travel",
    "Important dates",
    "Reminders",
    "Journal",
    "Gratitude",
    "Projects",
    "Notes",
  ],
};
export function metrics(items: any[], module: string) {
  const sum = (key: string) =>
    items.reduce((s, r) => s + (Number(r[key]) || 0), 0);
  const ratio = (n: number, d: number) => (d ? (n / d).toFixed(2) : "—");
  if (module === "Grades")
    return (
      "Weighted GPA · " +
      ratio(
        items.reduce(
          (s, r) => s + Number(r.credits || 0) * Number(r.points || 0),
          0,
        ),
        sum("credits"),
      )
    );
  if (module === "Attendance")
    return (
      "Attendance · " +
      (sum("classes")
        ? ratio(100 * sum("attended"), sum("classes")) + "%"
        : "—")
    );
  if (
    ["Expenses", "Revenue", "Payments", "Invoices", "Budgets"].includes(module)
  ) {
    const totals = new Map<string, number>();
    for (const item of items) {
      const unit = item.currency || "Unspecified currency";
      totals.set(
        unit,
        (totals.get(unit) || 0) + Math.round((Number(item.amount) || 0) * 100),
      );
    }
    return (
      [...totals]
        .map(([unit, cents]) => unit + " " + (cents / 100).toFixed(2))
        .join(" · ") || "No amounts recorded."
    );
  }
  if (["Timesheets", "Billable hours"].includes(module))
    return "Hours · " + (sum("minutes") / 60).toFixed(2);
  return (
    items.filter((r) => r.status === 3).length +
    " of " +
    items.length +
    " complete"
  );
}
export function sla(r: any, now: number) {
  if (r.status === 3) return "Resolved";
  if (!r.sla) return "No SLA";
  const delta = Date.parse(r.sla) - now;
  if (!Number.isFinite(delta)) return "Check SLA date";
  if (delta === 0) return "Due now";
  const mins = Math.ceil(Math.abs(delta) / 60000);
  return delta < 0 ? "Overdue by " + mins + " min" : mins + " min remaining";
}

type RecordData = Record<string, any>;
export function invoiceBalance(invoice: RecordData, items: RecordData[]) {
  const cents = (value: string) => Math.round((+value + Number.EPSILON) * 100);
  const paid = items.filter(
    (x) =>
      !x.archived &&
      x.module === "Payments" &&
      x.invoiceId === invoice.id &&
      x.currency === invoice.currency,
  );
  return (
    (cents(invoice.amount) - paid.reduce((s, x) => s + cents(x.amount), 0)) /
    100
  );
}
export function attendanceNeeded(
  attended: number,
  total: number,
  target: number,
) {
  if (attended * 100 >= target * total) return 0;
  if (target >= 100) return null;
  return Math.max(
    0,
    Math.ceil((total * target - 100 * attended) / (100 - target)),
  );
}
export function gradeSummary(records: RecordData[]) {
  const buckets = new Map<string, number[]>();
  for (const r of records) {
    const term = r.term || "No semester";
    const totals = buckets.get(term) || [0, 0];
    totals[0] += Number(r.credits) * Number(r.points);
    totals[1] += Number(r.credits);
    buckets.set(term, totals);
  }
  return [...buckets.entries()].map(([term, [score, total]]) => [
    term,
    total ? (score / total).toFixed(2) : "—",
  ]);
}
export function activityStreak(dates: string[], today: string) {
  const days = new Set(dates);
  let count = 0;
  for (
    let t = Date.parse(today + "T00:00Z");
    Number.isFinite(t) && days.has(new Date(t).toISOString().slice(0, 10));
    t -= 86400000
  )
    count++;
  return count;
}
export function recordTransitions(
  previous: RecordData[],
  current: RecordData[],
  time: number,
  board: RecordData = {},
) {
  const byId = new Map(previous.map((r) => [r.id, r]));
  const imported = new Set(previous.map((r) => r.sourceKey).filter(Boolean));
  for (const r of current) {
    const old = byId.get(r.id);
    recordSla(r, old, board, time);
    if (!old) {
      // A duplicate or local recurrence is independent of the original provider record.
      if (r.sourceKey && imported.has(r.sourceKey)) {
        delete r.sourceKey;
        delete r.sourceTask;
      }
      r.createdAt = time;
      delete r.attachmentKey;
      delete r.completedAt;
      delete r.revisions;
    }
    if (r.status === 3 && old?.status !== 3) r.completedAt = time;
    if (r.status !== 3 && old?.status === 3) delete r.completedAt;
    if (r.archived && !old?.archived) r.archivedAt = time;
    if (!r.archived) delete r.archivedAt;
    if (
      r.type === "Ticket" &&
      old &&
      JSON.stringify(old) !== JSON.stringify(r)
    ) {
      r.revisions = [
        ...(old.revisions || []).slice(-49),
        {
          at: time,
          title: old.title,
          owner: old.owner,
          status: old.status,
          priority: old.priority,
          severity: old.severity,
          sla: old.sla,
          archived: !!old.archived,
        },
      ];
    }
  }
}
export const moduleFields: Record<string, string[]> = {
  Subjects: ["Course code", "Instructor"],
  "Semester plan": ["Term", "Credits"],
  Timetable: ["Course code", "Room", "Instructor"],
  Assignments: ["Subject", "Submission link"],
  Exams: ["Subject", "Exam room", "Syllabus"],
  Practicals: ["Subject", "Procedure"],
  Assessments: ["Subject", "Score", "Maximum"],
  Revision: ["Subject", "Topic"],
  "Study goals": ["Subject", "Target"],
  Research: ["Paper title", "Authors", "Publication", "DOI"],
  "Study sessions": ["Subject", "Topic"],
  "Academic calendar": ["Semester", "Location"],
  Labs: ["Subject", "Experiment", "Result"],
  "Coding practice": ["Language", "Problem URL", "Difficulty"],
  DSA: ["Topic", "Problem URL", "Complexity", "Difficulty"],
  Projects: ["Milestone", "Owner", "Outcome"],
  Internships: ["Company", "Stage", "Contact"],
  Placement: ["Company", "Interview round", "Preparation"],
  Certifications: ["Issuer", "Credential URL", "Expires"],
  Sprints: ["Sprint number", "Sprint goal", "Story points"],
  Backlog: ["Epic", "Story points"],
  Releases: ["Version", "Environment", "Release notes"],
  "Stand-ups": ["Yesterday", "Today", "Blockers"],
  Meetings: ["Participants", "Agenda", "Decisions", "Next steps"],
  "Knowledge base": ["Topic", "Source URL"],
  Timesheets: ["Client", "Project", "Work performed"],
  Reports: ["Period", "Recipient"],
  "Follow-ups": ["Contact", "Next step"],
  Approvals: ["Requested by", "Approver", "Decision", "Reason"],
  Deadlines: ["Project", "Deliverable"],
  Objectives: ["Key result", "Baseline", "Target", "Current"],
  Performance: ["Review period", "Measure", "Result"],
  Documents: ["Version", "Document URL", "Review date"],
  Clients: ["Contact name", "Email", "Organization"],
  Proposals: ["Client", "Quote", "Valid until"],
  Deliverables: ["Client", "Project", "Acceptance criteria"],
  Revisions: ["Client", "Requested changes", "Version"],
  "Billable hours": ["Client", "Hourly rate", "Currency"],
  Budgets: ["Client", "Project"],
  Contracts: ["Client", "Renewal terms"],
  Portfolio: ["Client", "Project URL"],
  Expenses: ["Vendor", "Receipt number"],
  Revenue: ["Customer", "Reference"],
  "Team plan": ["Member", "Responsibility", "Capacity"],
  "Business calendar": ["Location", "Participants"],
  Reading: ["Author", "Page", "Total pages"],
  Travel: ["Destination", "Booking reference", "Return date"],
  Shopping: ["Quantity", "Store"],
  "Important dates": ["Occasion"],
  Goals: ["Target", "Current"],
  Journal: ["Mood", "Reflection"],
  Gratitude: ["Grateful for"],
  Routines: ["Trigger", "Action"],
  Habits: ["Cue", "Reward"],
};
