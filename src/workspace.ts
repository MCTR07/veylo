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
