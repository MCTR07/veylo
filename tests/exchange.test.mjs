import { test } from "node:test";
import assert from "node:assert/strict";
import { csv, ics, readCSV, readICS, clean, append } from "../src/exchange.ts";
test("file import, duplicate control and spreadsheet safety", () => {
  const task = {
    title: 'Discuss "A", B',
    date: "2026-12-25",
    time: "09:15",
    notes: "one\ntwo",
    id: 1,
  };
  const list = readCSV(csv([task]), "");
  assert.equal(list[0].title, task.title);
  assert.equal(list[0].notes, task.notes);
  assert.equal(readICS(ics([task], "QA"))[0].time, "09:15");
  assert.match(csv([{ ...task, title: "=1+2" }]), /'=1/);
  assert.throws(() => clean([{ ...task, date: "2026-02-30" }], []));
  const board = { groups: [{ id: "general" }], counter: 1, items: [] };
  append(board, list);
  append(board, list);
  assert.equal(board.items.length, 1);
});
test("weekly ICS, DST, exclusions and exact duplicate keys", () => {
  const body = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "BEGIN:VEVENT",
    "UID:ABC",
    "SUMMARY:Math",
    "DTSTART;TZID=America/New_York:20260301T090000",
    "DTEND;TZID=America/New_York:20260301T100000",
    "RRULE:FREQ=WEEKLY;COUNT=4",
    "EXDATE;TZID=America/New_York:20260315T090000",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
  const rows = readICS(body);
  assert.equal(rows.length, 3);
  assert.equal(new Set(rows.map((r) => r.sourceKey)).size, 3);
  assert.equal(rows[0].minutes, 60);
  assert.equal(
    new Date(rows[1].date + "T" + rows[1].time).toISOString(),
    "2026-03-08T13:00:00.000Z",
  );
  assert.equal(clean(rows, rows).length, 0);
  assert.throws(() => readICS(body.replace("WEEKLY", "SECONDLY")));
  assert.throws(() =>
    readICS(body.replace("20260301T090000", "20260230T090000")),
  );
});
import { reviewRows, acceptRows } from "../src/exchange.ts";
test("review, accept, update, archive and repeat without creating duplicates", () => {
  const record = {
    title: "Original",
    sourceKey: "cal:1",
    date: "2026-12-25",
    time: "09:00",
  };
  const b = { counter: 1, groups: [{ id: "inbox" }], items: [] };
  acceptRows(b, [record], "cal");
  b.items[0].priority = 0;
  const changes = [{ ...record, title: "New title" }];
  assert.equal(reviewRows(changes, b.items).changes.size, 1);
  assert.equal(b.items[0].title, "Original");
  acceptRows(b, changes, "cal");
  assert.equal(b.items[0].title, "New title");
  assert.equal(b.items[0].priority, 0);
  assert.equal(reviewRows(changes, b.items).list.length, 0);
  acceptRows(b, [{ ...record, cancelled: true }], "cal");
  assert.equal(b.items.length, 1);
  assert.equal(b.items[0].archived, true);
});
import { archiveSource } from "../src/exchange.ts";
test("disconnect archives only selected provider records, preserves local work and prevents duplicate archiving", () => {
  const board = {
    items: [
      { sourceKey: "Outlook Calendar:123" },
      { sourceKey: "Google Calendar:123" },
      { title: "local" },
    ],
  };
  assert.equal(archiveSource(board, "Google Calendar"), 1);
  assert.equal(archiveSource(board, "Google Calendar"), 0);
  assert.deepEqual(
    board.items.map((r) => !!r.archived),
    [false, true, false],
  );
  assert.equal(board.syncHistory.length, 1);
});
