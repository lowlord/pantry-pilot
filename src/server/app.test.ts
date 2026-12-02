import { afterEach, beforeEach, expect, test } from "bun:test";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Database } from "bun:sqlite";
import { createApp } from "./app";
import { openDb, recordEvent } from "./db";

let dir: string;
let db: Database;

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "app-test-"));
  db = openDb(join(dir, "app.db"));
});

afterEach(() => {
  db.close(); // close before deleting: Windows refuses to delete an open file
  rmSync(dir, { recursive: true, force: true });
});

test("health answers ok", async () => {
  const res = await createApp(db).request("/health");
  expect(res.status).toBe(200);
  expect(await res.text()).toBe("ok");
});

test("events are counted by type, with zeros for types not seen", async () => {
  expect(await (await createApp(db).request("/api/events/count")).json()).toEqual({ opened: 0 });
  recordEvent(db, "opened");
  recordEvent(db, "opened");
  expect(await (await createApp(db).request("/api/events/count")).json()).toEqual({ opened: 2 });
});

test("stats prints the same format with no database at all", () => {
  const empty = mkdtempSync(join(tmpdir(), "stats-test-"));
  try {
    const p = Bun.spawnSync(["bun", "scripts/stats.ts"], { env: { ...process.env, DATA_DIR: empty }, stdout: "pipe" });
    expect(p.stdout.toString().trim()).toBe("opened 0");
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }
});

test("GET /api/grocery-list with no recipes returns empty array", async () => {
  const res = await createApp(db).request("/api/grocery-list");
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual([]);
});

test("GET /api/grocery-list returns all ingredients with recipe names", async () => {
  const app = createApp(db);
  await app.request("/api/recipes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Pasta",
      ingredients: [
        { name: "spaghetti", quantity: "500", unit: "g" },
        { name: "tomatoes", quantity: "3", unit: "" },
      ],
    }),
  });
  const res = await app.request("/api/grocery-list");
  expect(res.status).toBe(200);
  const list = await res.json();
  expect(list).toHaveLength(2);
  expect(list[0].name).toBe("spaghetti");
  expect(list[0].quantity).toBe("500");
  expect(list[0].unit).toBe("g");
  expect(list[0].recipeName).toBe("Pasta");
  expect(list[1].name).toBe("tomatoes");
  expect(list[1].quantity).toBe("3");
  expect(list[1].recipeName).toBe("Pasta");
});
