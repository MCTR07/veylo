type Item = Record<string, any>;
export function swapPositions(items: Item[], from: number, to: number) {
  const i = items.findIndex((r) => r.id === from),
    j = items.findIndex((r) => r.id === to);
  if (
    i < 0 ||
    j < 0 ||
    i === j ||
    items[i].archived ||
    items[j].archived ||
    items[i].date !== items[j].date
  )
    return;
  [items[i], items[j]] = [items[j], items[i]];
}
const tones = ["#078771", "#e48b34", "#7370dc", "#d25570", "#3890ba"];
export const legacy = {
  name: "My workspace",
  prefix: "VY",
  counter: 13,
  height: 54,
  fields: ["status", "priority", "owner", "date", "tags"],
  titles: {
    title: "Ticket",
    status: "Status",
    priority: "Priority",
    owner: "Assignee",
    date: "Due date",
    tags: "Labels",
  },
  sizes: {},
  groups: [
    {
      id: "g1",
      name: "Product",
      color: tones[0],
      keywords: "prototype, feedback, feature, product",
      tags: "",
    },
    {
      id: "g2",
      name: "Creative",
      color: tones[1],
      keywords: "video, design, photo, copy",
      tags: "",
    },
    {
      id: "g3",
      name: "Planning",
      color: tones[2],
      keywords: "plan, budget, meeting",
      tags: "",
    },
  ],
  items: [
    ["Map out the customer journey", 1, 1, "Me", "Research"],
    ["Test the mobile prototype", 0, 2, "Riya Shah", "Testing"],
    ["Review feature requests", 2, 1, "Dev Rao", "Feedback"],
    ["Draft product launch brief", 3, 3, "Me", "Launch"],
    ["Edit the campaign video", 1, 0, "Zara Ali", "Video"],
    ["Design social templates", 2, 2, "Me", "Social"],
    ["Select cover photography", 0, 3, "Riya Shah", "Photo"],
    ["Write newsletter copy", 3, 1, "Dev Rao", "Content"],
    ["Plan quarterly workshop", 0, 2, "Me", "Events"],
    ["Prepare the budget", 1, 1, "Dev Rao", "Finance"],
    ["Book the meeting room", 3, 3, "Zara Ali", "Events"],
    ["Confirm launch schedule", 0, 1, "Me", "Launch"],
  ].map(([title, status, priority, owner, tags], i) => ({
    title,
    status,
    priority,
    owner,
    tags,
    id: 12 - i,
    type: i % 3 ? "Ticket" : "Task",
    group: "g" + (1 + Math.floor(i / 4)),
    date: new Date(Date.now() + 86400000 * (1 + i)).toISOString().slice(0, 10),
  })),
};
const inbox = {
  id: "inbox",
  name: "Inbox",
  color: "#9dbeb7",
  keywords: "",
  tags: "",
};
export const defaults = {
  ...legacy,
  counter: 1,
  groups: [inbox],
  items: [],
  titles: { ...legacy.titles, title: "Task" },
};
export function prepare(board: any) {
  if (!board) return structuredClone(defaults);
  if (board.v4) return board;
  const same = (a: any, b: any) => Object.keys(b).every((k) => a[k] === b[k]);
  const sample = (r: any) =>
    legacy.items.some(
      ({ date, ...row }) =>
        same(r, row) && Object.keys(r).every((k) => k === "date" || k in row),
    );
  const items = board.items.filter((r: any) => !sample(r));
  const groups = board.groups.filter(
    (g: any) =>
      items.some((r: any) => r.group === g.id) ||
      !legacy.groups.some((d) => same(g, d)),
  );
  return {
    ...board,
    items,
    groups: groups.length ? groups : [inbox],
    recovered: board.items.filter(sample),
    legacyGroups: board.groups,
  };
}

export function greeting(date: Date, name: string, birthday?: string) {
  const md = [date.getMonth() + 1, date.getDate()]
    .map((i) => String(i).padStart(2, "0"))
    .join("-");
  return (
    (birthday?.slice(-5) === md
      ? "Happy birthday"
      : date.getHours() < 12
        ? "Good morning"
        : date.getHours() < 18
          ? "Good afternoon"
          : "Good evening") +
    ", " +
    name +
    "."
  );
}
export function budgetFor(p: Item = {}) {
  const minutes = (time: string) => {
    const [h, m] = time.split(":").map(Number);
    return h * 60 + m;
  };
  return p.start && p.end
    ? (minutes(p.end) - minutes(p.start) + 1440) % 1440
    : 480;
}
export function initBoard(board: any) {
  const data = prepare(board);
  return { ...data, example: board ? !!board.example : true };
}
