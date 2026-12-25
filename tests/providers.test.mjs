import test from "node:test";
import assert from "node:assert/strict";
import { pull } from "../src/providers.ts";
const run = (service) =>
  pull(service, "test", new AbortController().signal, "2026-02-01");
test("Graph uses /me, bounds retries and checks every page origin", async (t) => {
  let urls = [];
  const mock = t.mock.method(globalThis, "fetch", async (url, options) => {
    urls.push(String(url));
    assert.equal(options.redirect, "error");
    if (urls.length === 1)
      return new Response(null, {
        status: 429,
        headers: { "retry-after": "0" },
      });
    return Response.json(
      urls.length === 2
        ? {
            value: [{ id: "a", subject: "Hello" }],
            "@odata.nextLink":
              "https://graph.microsoft.com/v1.0/me/messages?$skip=1",
          }
        : { value: [{ id: "b", subject: "Bye" }] },
    );
  });
  assert.deepEqual(
    (await run("Outlook Mail")).map((x) => x.title),
    ["Hello", "Bye"],
  );
  assert.match(urls[0], /v1.0\/me\/messages/);
  mock.mock.mockImplementation(async () =>
    Response.json({
      value: [],
      "@odata.nextLink": "https://untrusted.invalid/",
    }),
  );
  await assert.rejects(run("Outlook Mail"), /page/i);
  mock.mock.mockImplementation(async () => new Response(null, { status: 401 }));
  await assert.rejects(run("Planner"), /consent|authoriz/i);
});
test("Google pagination, time offsets and organizer preservation", async (t) => {
  const mock = t.mock.method(globalThis, "fetch", async (url) =>
    Response.json(
      String(url).includes("pageToken=")
        ? {
            items: [
              { id: "2", summary: "Later", start: { date: "2026-02-07" } },
            ],
          }
        : {
            nextPageToken: "more",
            items: [
              {
                id: "1",
                summary: "Sync",
                organizer: { displayName: "Test" },
                start: { dateTime: "2026-02-03T09:00:00+05:30" },
                end: { dateTime: "2026-02-03T10:00:00+05:30" },
              },
            ],
          },
    ),
  );
  const rows = await run("Google Calendar");
  assert.equal(mock.mock.callCount(), 2);
  assert.equal(rows[0].minutes, 60);
  assert.equal(rows[0].organizer, "Test");
  assert.equal(rows[1].date, "2026-02-07");
});
