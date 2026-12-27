// Run from the repo root. Use temporary dev tools, never real accounts.
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { resolve } from "node:path";
import puppeteer from "puppeteer-core";
import lighthouse, { desktopConfig } from "lighthouse";
const { defaults } = await import(pathToFileURL(resolve("src/dailyModel.ts")));
const origin = "http://127.0.0.1:3189";
const person = { id: crypto.randomUUID(), email: "qa@example.test" };
const tasks = Array.from({ length: 50 }, (_, i) => ({
  id: i + 1,
  title: "Check item " + (i + 1),
  type: "Task",
  date: new Date().toISOString().slice(0, 10),
  owner: "Me",
  group: "inbox",
  status: i % 4,
  priority: i % 4,
}));
const board = {
  ...defaults,
  items: tasks,
  v4: true,
  example: false,
  counter: 51,
  profile: { name: "Test", theme: "system", days: [1, 2, 3, 4, 5] },
};
for (const mode of ["mobile", "desktop"]) {
  const browser = await puppeteer.launch({
    executablePath: process.env.CHROMIUM,
    headless: true,
    args: [
      "--no-sandbox",
      "--disable-gpu",
      "--disable-dev-shm-usage",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost, EXCLUDE 127.0.0.1",
    ],
  });
  try {
    const page = await browser.newPage();
    const errors = [],
      unhandled = [];
    let reads = 0,
      homes = 0;
    page.on("console", (msg) => {
      if (msg.text() === "fixture-home-loaded") homes++;
    });
    page.on("pageerror", (e) => errors.push(e.name));
    await page.setRequestInterception(true);
    page.on("request", (req) => {
      const url = new URL(req.url());
      if (url.origin === origin || /^(data|blob):$/.test(url.protocol))
        return req.continue();
      if (url.origin !== "https://veylotest.supabase.co") return req.abort();
      const name = url.pathname.split("/").at(-1);
      let result = {};
      if (req.method() !== "OPTIONS") {
        if (name === "settings") result = { external: { google: false } };
        else if (name === "user") result = person;
        else if (name === "veylo_devices") result = [{ current: true }];
        else if (name === "veylo_control_state")
          result = {
            owner: false,
            elevated: false,
            suspended: false,
            maintenance: false,
            flags: { teams: true, category_suggestions: true },
            announcements: [],
          };
        else if (name === "veylo_workspaces" && req.method() === "GET") {
          reads++;
          result = [{ owner: person.id, board, revision: 1 }];
        } else unhandled.push(name);
      }
      return req.respond({
        status: 200,
        headers: {
          "access-control-allow-origin": origin,
          "access-control-allow-headers":
            req.headers()["access-control-request-headers"] || "*",
          "access-control-allow-methods": "GET,POST,OPTIONS",
          "content-type": "application/json",
        },
        body: JSON.stringify(result),
      });
    });
    await page.evaluateOnNewDocument(
      (url, user) => {
        if (location.origin !== url) return;
        const observer = new MutationObserver(() => {
          if (
            document.querySelector(".greet") &&
            document.querySelector(".dock")
          ) {
            observer.disconnect();
            console.log("fixture-home-loaded");
          }
        });
        observer.observe(document, { childList: true, subtree: true });
        sessionStorage.setItem(
          "sb-veylotest-auth-token",
          JSON.stringify({
            user,
            expires_at: Math.floor(Date.now() / 1000) + 3600,
            expires_in: 3600,
            token_type: "bearer",
            access_token: "mock.token.only",
            refresh_token: "fixture",
          }),
        );
      },
      origin,
      person,
    );
    const { lhr } = await lighthouse(
      origin + "/",
      {
        output: "json",
        onlyCategories: ["performance", "accessibility"],
        logLevel: "error",
      },
      mode === "desktop" ? desktopConfig : undefined,
      page,
    );
    const ready = homes > 0;
    console.log(mode, reads, ready, errors, unhandled);

    assert.ok(ready && reads > 0 && !unhandled.length && !errors.length);
    const { performance, accessibility } = lhr.categories;
    assert.equal(lhr.runtimeError, undefined);
    assert.ok(performance.score !== null && accessibility.score !== null);
    console.log(
      JSON.stringify({
        mode,
        score: performance.score,
        a11y: accessibility.score,
        lcp: lhr.audits["largest-contentful-paint"].numericValue,
        cls: lhr.audits["cumulative-layout-shift"].numericValue,
        blocking: lhr.audits["total-blocking-time"].numericValue,
        issues: accessibility.auditRefs
          .map((a) => lhr.audits[a.id])
          .filter((a) => a.score === 0)
          .map((a) => [
            a.id,
            a.details?.items?.slice(0, 3).map((i) => i.node?.selector),
          ]),
        warnings: lhr.runWarnings,
      }),
    );
  } finally {
    await browser.close();
  }
}
