// This server route can read task lists only. Never forward arbitrary provider URLs
// or return provider response bodies, descriptions or OAuth errors to the client.
export async function readJSON(response, max = 65536) {
  if (
    !response.body ||
    !/^application\/json\b/i.test(response.headers.get("content-type") || "") ||
    Number(response.headers.get("content-length")) > max
  )
    throw Error("Invalid reply");
  const reader = response.body.getReader(),
    decoder = new TextDecoder("utf-8", { fatal: true });
  let data = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      max -= value.length;
      if (max < 0) throw Error("Response too large");
      data += decoder.decode(value, { stream: true });
    }
    return JSON.parse(data + decoder.decode());
  } finally {
    await reader.cancel().catch(() => {});
  }
}
function identifier(value) {
  if (typeof value !== "string" || !/^[\w+=-]{1,1024}$/.test(value))
    throw Error("Invalid ID");
  return value;
}
function task(row) {
  const value = { id: identifier(row.id) };
  if (row.deleted === true) return { ...value, deleted: true };
  if (typeof row.title !== "string" || row.title.length > 1024)
    throw Error("Invalid title");
  value.title = row.title;
  for (const key of ["due", "status", "completedDateTime"]) {
    if (typeof row[key] === "string" && row[key].length <= 64)
      value[key] = row[key];
  }
  if (Number.isInteger(row.percentComplete))
    value.percentComplete = row.percentComplete;
  const due = row.dueDateTime?.dateTime ?? row.dueDateTime;
  if (typeof due === "string" && due.length <= 64) value.dueDateTime = due;
  if (row.deadline?.date) {
    const { year, month, day } = row.deadline.date;
    if (![year, month, day].every(Number.isInteger))
      throw Error("Invalid deadline");
    value.deadline = { date: { year, month, day } };
  }
  return value;
}
export async function taskFeed(service, token) {
  const google = service === "Google Tasks";
  const graph = "https://graph.microsoft.com/v1.0/me/";
  const signal = AbortSignal.timeout(20000);
  let calls = 0;
  async function pages(address, limit = 1000) {
    const initial = new URL(address),
      visited = new Set(),
      out = [];
    let page = initial;
    while (page) {
      if (
        ++calls > 55 ||
        page.origin !== initial.origin ||
        page.pathname !== initial.pathname ||
        page.hash ||
        page.username ||
        page.password ||
        visited.has(page.href)
      )
        throw Error("Invalid page");
      visited.add(page.href);
      let res;
      for (let attempt = 0; attempt < 3; attempt++) {
        res = await fetch(page, {
          method: "GET",
          headers: { Authorization: "Bearer " + token },
          redirect: "error",
          cache: "no-store",
          signal,
        });
        if (res.ok) break;
        await res.body?.cancel();
        const delay = Number(res.headers.get("retry-after") ?? 2 ** attempt);
        if (
          attempt === 2 ||
          ![429, 502, 503, 504].includes(res.status) ||
          !Number.isFinite(delay) ||
          delay < 0 ||
          delay > 3
        )
          throw Error("Retry later");
        await new Promise((done) => setTimeout(done, delay * 1000));
      }
      const data = await readJSON(res, 2_000_000);
      const rows = data.items ?? data.value ?? [];
      if (!Array.isArray(rows) || out.length + rows.length > limit)
        throw Error("List limit reached");
      out.push(...rows);
      if (google && data.nextPageToken) {
        page = new URL(address);
        page.searchParams.set("pageToken", data.nextPageToken);
      } else if (!google && data["@odata.nextLink"])
        page = new URL(data["@odata.nextLink"]);
      else page = null;
    }
    return out;
  }
  if (google)
    return (
      await pages(
        "https://tasks.googleapis.com/tasks/v1/lists/@default/tasks?showDeleted=true&showCompleted=true&showHidden=true&maxResults=100",
      )
    ).map(task);
  if (service === "Planner")
    return (await pages(graph + "planner/tasks")).map(task);
  if (service !== "Microsoft To Do") throw Error("Unknown service");
  const tasks = [];
  for (const list of await pages(graph + "todo/lists", 20)) {
    tasks.push(
      ...(
        await pages(
          graph + "todo/lists/" + identifier(list.id) + "/tasks",
          1000 - tasks.length,
        )
      ).map(task),
    );
  }
  return tasks;
}
