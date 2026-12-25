type Suggestion = [string, string];
type Workspace = {
  heading: string;
  space: "Work" | "College" | "Personal";
  shortcut: string;
  categories: Suggestion[];
};
const roles: Record<string, Workspace> = {
  "IT employee": {
    heading: "IT workspace",
    space: "Work",
    shortcut: "Work queue",
    categories: [
      ["Incidents", "outage, incident, downtime"],
      ["Access requests", "access, permission, password"],
      ["Bugs", "bug, regression, defect"],
      ["Changes", "deployment, change request, release"],
    ],
  },
  "Non-IT employee": {
    heading: "Office workspace",
    space: "Work",
    shortcut: "Office work",
    categories: [
      ["Operations", "operations, process"],
      ["Approvals", "approval, sign-off"],
      ["Meetings", "meeting, agenda"],
      ["Reports", "report, review"],
    ],
  },
  "IT student": {
    heading: "IT study space",
    space: "College",
    shortcut: "College",
    categories: [
      ["Assignments", "assignment, homework"],
      ["Exams", "exam, quiz, revision"],
      ["Coding labs", "coding lab, practical"],
      ["Bugs", "bug, regression, defect"],
    ],
  },
  Student: {
    heading: "Study workspace",
    space: "College",
    shortcut: "College",
    categories: [
      ["Assignments", "assignment, homework"],
      ["Exams", "exam, quiz, revision"],
      ["Projects", "project, presentation"],
      ["Lab work", "lab, practical"],
    ],
  },
  Freelancer: {
    heading: "Freelance studio",
    space: "Work",
    shortcut: "Client work",
    categories: [
      ["Proposals", "proposal, quote"],
      ["Deliverables", "deliverable, handoff"],
      ["Revisions", "revision, feedback"],
      ["Invoices", "invoice, payment"],
    ],
  },
  Professional: {
    heading: "Professional",
    space: "Work",
    shortcut: "Work projects",
    categories: [
      ["Meetings", "meeting, agenda"],
      ["Follow-ups", "follow up, follow-up"],
      ["Reports", "report, review"],
    ],
  },
  "Business owner": {
    heading:"Business workspace",space:"Work",shortcut:"Business",
    categories:[["Clients","client, lead"],["Operations","budget, revenue, expense"],["Strategy","okr, objective"]]
  },
  Other: {
    heading: "Personal workspace",
    space: "Personal",
    shortcut: "Personal",
    categories: [
      ["Errands", "errand, shopping"],
      ["Goals", "goal, milestone"],
      ["Learning", "course, study"],
    ],
  },
};
export const professions = Object.keys(roles);
export function workspace(role?: string): Workspace {
  return role && Object.hasOwn(roles, role)
    ? roles[role]
    : {
        heading: "Workspace",
        space: "Personal",
        shortcut: "Personal",
        categories: [],
      };
}
export const queues = [
  "All tickets",
  "Open",
  "Critical",
  "Unassigned",
  "Resolved",
] as const;
export type Queue = (typeof queues)[number];
type Entry = {
  type?: string;
  archived?: boolean;
  status: number;
  priority: number;
  owner?: string;
};
export function ticketMatches(r: Entry, q: Queue) {
  if (r.archived || r.type !== "Ticket") return false;
  if (q === "All tickets") return true;
  if (q === "Resolved") return r.status === 3;
  return (
    r.status !== 3 &&
    (q === "Open" || (q === "Critical" ? r.priority === 0 : !r.owner?.trim()))
  );
}

type Preferences = {
  profession?: string;
  additionalRoles?: string[];
  workspaceLabel?: string;
  controls?: Record<string, boolean>;
};
export const switches = [
  "Tickets",
  "College",
  "Work",
  "Personal",
  "Calendar",
  "Focus",
  "Assigned to me",
  "Starred",
  "Microsoft Teams",
];
export function combination(p: Preferences = {}, existingTickets = false) {
  const primary = workspace(p.profession);
  const selected = professions.filter(
    (x) => x === p.profession || p.additionalRoles?.includes(x),
  );
  const spaces = selected.map((x) => workspace(x).space);
  const defaults = [
    "Calendar",
    "Focus",
    "Assigned to me",
    "Starred",
    "Microsoft Teams",
    primary.space,
    ...spaces,
  ];
  if (
    selected.some((x) => x === "IT employee" || x === "IT student") ||
    existingTickets
  )
    defaults.push("Tickets");
  const visible = (name: string) =>
    p.controls?.[name] ?? defaults.includes(name);
  const choices = selected.flatMap((x) => workspace(x).categories);
  const templates = [...new Map(choices).entries()];
  return {
    ...primary,
    heading: p.workspaceLabel?.trim() || primary.heading,
    visible,
    selected,
    templates,
    categories: templates.filter(
      ([name]) => p.controls?.["category:" + name] !== false,
    ),
  };
}
