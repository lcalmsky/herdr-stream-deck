import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  buildKeys, cellIdentity, commandFor, deckGeometry, deckScale, findCell, focusAnchor, followCursor, frontEllipsis, groupKeys, HISTORY_MAX,
  isHttpUrl, jiraUrl, jumpTargets, KEY_TOP, keyTopRow, layoutMode, liveFolder, locateKey, moveCursor, nameWidth, nextJump,
  MINI_PILL, MINI_PILL_TIGHT, MINI_ROW_W, miniRow, nextSettings, pageItems, PANEL, panelSections, parseCustomKeys, parseScan, remoteToHttps, STALL_MS, stepHistory,
  TERM_FONT, TERM_FONT_MAX, TERM_FONT_MIN, textWidth, visitHistory, wrapName, wrapText,
  STATUS_COLOR, STATUS_LABEL, STATUS_TEXT,
} from "./model.js";
import { demoAgents, demoScan, demoSeen } from "./demo.js";

const SLOTS = JSON.parse(readFileSync(new URL("./art/slots.json", import.meta.url), "utf8"));

const NOW = 10_000_000;
const RAW = (over = {}) => ({
  t: "s",
  sessionId: "s1",
  cwd: "/home/demo/Projects/payments-api",
  status: "busy",
  startedAt: NOW - 600_000,
  statusUpdatedAt: NOW - 120_000,
  lastMeaningfulAt: NOW - 30_000,
  background: { total: 0 },
  where: { kind: "herdr-app", terminalId: "t1" },
  agent: "claude",
  account: "studio",
  ...over,
});

const key = (i, name, status = "working", since = i) => ({
  type: "key",
  id: `k${i}`,
  name,
  status,
  since,
});

test("parseScan keeps session and meta lines", () => {
  const parsed = parseScan('{"t":"s","sessionId":"a"}\nnot json\n{"t":"meta","roots":1}\n');
  assert.equal(parsed.sessions.length, 1);
  assert.equal(parsed.sessions[0].sessionId, "a");
  assert.equal(parsed.meta.roots, 1);
});

test("buildKeys maps waiting to needs with a permission kind", () => {
  const [built] = buildKeys([RAW({ status: "waiting", waitingFor: "Claude needs permission to run Bash" })], [], NOW, new Set());
  assert.equal(built.status, "needs");
  assert.equal(built.kind, "permission");
  assert.match(built.ask, /permission/);
});

test("buildKeys maps quiet busy to stalled unless background work is running", () => {
  const quiet = NOW - STALL_MS - 1000;
  const [stalled] = buildKeys([RAW({ lastMeaningfulAt: quiet })], [], NOW, new Set());
  const [working] = buildKeys([RAW({ lastMeaningfulAt: quiet, background: { total: 2 } })], [], NOW, new Set());
  assert.equal(stalled.status, "stalled");
  assert.equal(stalled.background, 0);
  assert.equal(working.status, "working");
  assert.equal(working.background, 2);
});

test("buildKeys turns an opened done result into idle through its ack key", () => {
  const since = NOW - 120_000;
  const ack = `s1+${Math.floor(since / 1000)}`;
  const [done] = buildKeys([RAW({ status: "idle", statusUpdatedAt: since })], [], NOW, new Set());
  const [seen] = buildKeys([RAW({ status: "idle", statusUpdatedAt: since })], [], NOW, new Set([ack]));
  assert.equal(done.status, "done");
  assert.equal(seen.status, "idle");
});

test("buildKeys adds Herdr agents that have no scan row and maps their status", () => {
  const agents = [
    { address: "t2", status: "blocked", title: "auth-service", space_name: "Studio", tab_name: "Build", since: NOW - 1000, machine: null },
    { address: "t3", status: "done", title: "docs-site", since: NOW - 2000 },
    { address: "t4", status: "working", title: "search-index", since: NOW - 3000 },
    { address: "t5", status: "idle", title: "billing-worker", since: NOW - 4000 },
  ];
  const built = buildKeys([], agents, NOW, new Set());
  assert.deepEqual(built.map((item) => item.status).sort(), ["done", "idle", "needs", "working"]);
  assert.equal(built.find((item) => item.terminal === "t2").spaceName, "Studio");
});

test("buildKeys names this computer for terminals that report no machine", () => {
  const agents = [{ address: "t1", status: "working", machine: null, space_name: "Studio", since: NOW }];
  const [scanKey] = buildKeys([RAW()], agents, NOW, new Set(), "studio-mac");
  assert.equal(scanKey.machine, "studio-mac");
  const place = panelSections(scanKey, 300).find((section) => section.id === "place");
  assert.equal(place.machine, "studio-mac");

  const [agentKey] = buildKeys([], [{ address: "t9aa", status: "working", title: "payments-api", since: NOW }],
    NOW, new Set(), "studio-mac");
  assert.equal(agentKey.machine, "studio-mac");

  const [remote] = buildKeys([], [{ address: "t9bb", status: "working", title: "search-index", machine: "devbox", since: NOW }],
    NOW, new Set(), "studio-mac");
  assert.equal(remote.machine, "devbox");

  const [unnamed] = buildKeys([RAW()], agents, NOW, new Set());
  assert.equal(unnamed.machine, null);
});

test("buildKeys does not duplicate a scan session that matches a Herdr agent", () => {
  const agents = [{ address: "t1", status: "blocked", title: "payments-api", since: NOW }];
  const built = buildKeys([RAW()], agents, NOW, new Set());
  assert.equal(built.length, 1);
  assert.equal(built[0].id, "s1");
});

test("bare terminal-address sessions fold into one folder named for their space", () => {
  const agents = [
    { address: "t58v", status: "working", space_name: "deepseek", since: NOW - 1000 },
    { address: "t9ab", status: "blocked", space_name: "deepseek", since: NOW - 2000 },
  ];
  const built = buildKeys([], agents, NOW, new Set());
  assert.deepEqual(built.map((item) => item.name), ["deepseek", "deepseek"]);
  assert.deepEqual(built.map((item) => item.spaceName).sort(), ["t58v", "t9ab"]);
  const items = groupKeys(built);
  assert.equal(items.length, 1);
  assert.equal(items[0].type, "folder");
  assert.equal(items[0].name, "deepseek");
  assert.equal(items[0].list.length, 2);
  assert.equal(items[0].status, "needs");
});

test("a lone bare-address session shows the space name with the address in the place line", () => {
  const [built] = buildKeys([], [{ address: "t58v", status: "working", space_name: "deepseek", since: NOW }], NOW, new Set());
  assert.equal(built.name, "deepseek");
  assert.equal(built.spaceName, "t58v");
  assert.equal(built.terminal, "t58v");
  const items = groupKeys([built]);
  assert.equal(items.length, 1);
  assert.equal(items[0].type, "key");
  assert.equal(items[0].name, "deepseek");
});

test("a scan session named by its terminal address takes the space name", () => {
  const raw = RAW({ cwd: "/home/demo/lanes/t58v", where: { kind: "herdr-app", terminalId: "t58v" } });
  const agents = [{ address: "t58v", status: "working", space_name: "deepseek", since: NOW }];
  const [built] = buildKeys([raw], agents, NOW, new Set());
  assert.equal(built.name, "deepseek");
  assert.equal(built.spaceName, "t58v");
});

test("the longest demo name survives key building", () => {
  const [built] = buildKeys([RAW({ cwd: "/home/demo/Projects/customer-support-chat-worker" })], [], NOW, new Set());
  assert.equal(built.name, "customer-support-chat-worker");
});

test("groupKeys folds same names into one folder with the loudest status", () => {
  const keys = [
    { ...key(1, "checkout-ui", "done", 10) },
    { ...key(2, "payments-api", "done", 20) },
    { ...key(3, "payments-api", "needs", 5) },
    { ...key(4, "payments-api", "working", 30) },
  ];
  const items = groupKeys(keys);
  const folder = items.find((item) => item.type === "folder");
  const single = items.find((item) => item.type === "key");
  assert.equal(items.length, 2);
  assert.equal(folder.name, "payments-api");
  assert.equal(folder.list.length, 3);
  assert.equal(folder.status, "needs");
  assert.equal(single.name, "checkout-ui");
});

test("liveFolder rebuilds the open folder from fresh keys", () => {
  const keys = [{ ...key(1, "bgdir", "working", 10), terminal: null }, key(2, "bgdir", "done", 20)];
  const opened = groupKeys(keys).find((item) => item.type === "folder");
  const newKeys = [{ ...key(1, "bgdir", "idle", 10), terminal: "t9" }, key(2, "bgdir", "done", 20)];

  const fresh = liveFolder(newKeys, opened);
  assert.equal(fresh.type, "folder");
  assert.equal(fresh.name, "bgdir");
  assert.equal(fresh.id, opened.id);
  assert.equal(fresh.list.length, 2);

  const cells = pageItems(groupKeys(newKeys), [], 0, fresh).cells;
  assert.equal(cells[0].type, "back");
  const shown = cells.find((cell) => cell.id === "k1");
  assert.equal(shown.status, "idle");
  assert.equal(shown.terminal, "t9");

  const stale = pageItems(groupKeys(newKeys), [], 0, opened).cells.find((cell) => cell.id === "k1");
  assert.equal(stale.terminal, null, "the folder copy taken when it opened stays stale");
});

test("liveFolder keeps a folder that shrank to one key and drops one that lost every key", () => {
  const keys = [key(1, "bgdir", "working", 10), key(2, "bgdir", "done", 20)];
  const opened = groupKeys(keys).find((item) => item.type === "folder");

  const one = [key(1, "bgdir", "idle", 10)];
  const shrunk = liveFolder(one, opened);
  assert.equal(shrunk.list.length, 1);
  const cells = pageItems(groupKeys(one), [], 0, shrunk).cells;
  assert.equal(cells[0].type, "back");
  assert.equal(cells[1].id, "k1");

  const gone = liveFolder([key(9, "other", "working", 30)], opened);
  assert.equal(gone.list.length, 0);
  assert.equal(gone.status, opened.status);
});

test("liveFolder returns null without an open folder", () => {
  assert.equal(liveFolder([key(1, "bgdir")], null), null);
});

test("followCursor follows its key to the cell it moved to", () => {
  const before = pageItems(groupKeys([key(1, "alpha", "needs", 10), key(2, "beta", "working", 20), key(3, "gamma", "working", 5)])).cells;
  const after = pageItems(groupKeys([key(1, "alpha", "idle", 10), key(2, "beta", "needs", 20), key(3, "gamma", "stalled", 5)])).cells;
  assert.equal(before[0].id, "k1");
  assert.equal(after[2].id, "k1");
  assert.equal(followCursor(before, after, 0), 2);
});

test("followCursor keeps the old cursor when its key disappears", () => {
  const before = pageItems(groupKeys([key(1, "alpha", "needs", 10), key(2, "beta", "working", 20)])).cells;
  const after = pageItems(groupKeys([key(2, "beta", "needs", 20)])).cells;
  assert.equal(followCursor(before, after, 0), 0);
});

test("followCursor keeps the old cursor on an empty cell", () => {
  const before = pageItems(groupKeys([key(1, "alpha")])).cells;
  assert.equal(before[1].type, "empty");
  assert.equal(followCursor(before, before, 1), 1);
});

test("cellIdentity names each cell kind", () => {
  assert.equal(cellIdentity({ type: "empty" }), null);
  assert.equal(cellIdentity(null), null);
  const folder = groupKeys([key(1, "bgdir"), key(2, "bgdir")]).find((item) => item.type === "folder");
  assert.equal(cellIdentity(folder), "folder:folder:bgdir");
  assert.equal(cellIdentity({ type: "custom", key: { id: "c1" } }), "custom:c1");
  assert.equal(cellIdentity({ type: "back" }), "back");
});

test("pageItems pages 40 sessions with 15 cells and both page controls", () => {
  const items = Array.from({ length: 40 }, (_, i) => key(i, `session-${i}`));
  const first = pageItems(items, [], 0, null);
  assert.equal(first.cells.length, 15);
  assert.equal(first.pages, 3);
  assert.ok(first.cells.slice(0, 14).every((cell) => cell.type === "key"), "first page holds 14 keys");
  assert.equal(first.cells.at(-1).type, "next");
  assert.equal(first.cells.at(-1).page, 1);
  const second = pageItems(items, [], 1, null);
  assert.equal(second.cells[0].type, "prev");
  assert.equal(second.cells[0].page, 0);
  assert.equal(second.cells.at(-1).type, "next");
  const last = pageItems(items, [], 2, null);
  assert.equal(last.cells[0].type, "prev");
  assert.notEqual(last.cells.at(-1).type, "next");

  const seen = new Set();
  for (let page = 0; page < first.pages; page++) {
    const current = pageItems(items, [], page, null);
    assert.equal(current.cells.length, 15);
    for (const cell of current.cells) if (cell.type === "key") seen.add(cell.id);
  }
  assert.equal(seen.size, 40);
});

test("pageItems fills every non-final page before the next cell for 13/14/15/16/29/30 sessions", () => {
  const expected = [
    [13, 0, 1], [13, 4, 2],
    [14, 0, 1], [14, 4, 2],
    [15, 0, 1], [15, 4, 2],
    [16, 0, 2], [16, 4, 2],
    [29, 0, 3], [29, 4, 3],
    [30, 0, 3], [30, 4, 3],
  ];
  for (const [sessions, customs, pages] of expected) {
    const items = Array.from({ length: sessions }, (_, i) => key(i, `session-${i}`));
    const custom = Array.from({ length: customs }, (_, i) => ({ id: `c${i}`, label: `Custom ${i}`, type: "app", target: "X" }));
    const label = `${sessions} sessions + ${customs} custom`;
    const found = [];

    for (let page = 0; page < pages; page++) {
      const paged = pageItems(items, custom, page, null);
      const final = page === pages - 1;
      const hasPrev = pages > 1 && page > 0;
      const hasNext = pages > 1 && !final;
      assert.equal(paged.page, page, label);
      assert.equal(paged.pages, pages, `${label} page count`);
      assert.equal(paged.cells.length, 15, label);
      assert.equal(paged.cells[0]?.type === "prev", hasPrev, `${label} page ${page} prev cell`);
      assert.equal(paged.cells[14]?.type === "next", hasNext, `${label} page ${page} next cell`);
      if (!final) {
        assert.ok(paged.cells.every((cell) => cell.type !== "empty"),
          `${label} page ${page} leaves an empty cell before the next cell`);
      }
      const entries = paged.cells
        .map((cell, index) => (cell.type === "key" || cell.type === "custom" ? index : -1))
        .filter((index) => index >= 0);
      if (entries.length) {
        assert.equal(entries.length, entries.at(-1) - entries[0] + 1,
          `${label} page ${page} entries are contiguous`);
        assert.equal(entries[0], hasPrev ? 1 : 0, `${label} page ${page} first entry`);
      }
      for (const cell of paged.cells) {
        if (cell.type === "key") found.push(cell.id);
        if (cell.type === "custom") found.push(`custom:${cell.key.id}`);
      }
    }

    assert.equal(found.length, sessions + customs, `${label} kept every entry`);
    assert.equal(new Set(found).size, found.length, `${label} shows every entry once`);
    if (pages > 1) {
      const first = pageItems(items, custom, 0, null);
      assert.ok(first.cells.slice(0, 14).every((cell) => cell.type !== "empty"),
        `${label} page 1 holds 14 entries before the next cell`);
      assert.equal(first.cells[14].type, "next", label);
    }
  }
});

test("pageItems fills folder pages behind the back and prev cells", () => {
  const list = Array.from({ length: 30 }, (_, i) => ({ id: `f${i}`, name: `n${i}` }));
  const paged = [0, 1, 2].map((page) => pageItems([], [], page, { type: "folder", name: "deepseek", list }));
  assert.equal(paged[0].pages, 3);
  assert.equal(paged[0].cells[0].type, "back");
  assert.equal(paged[0].cells.at(-1).type, "next");
  assert.equal(paged[1].cells[0].type, "back");
  assert.equal(paged[1].cells[1].type, "prev");
  assert.equal(paged[2].cells[1].type, "prev");
  assert.notEqual(paged[2].cells.at(-1).type, "next");
  for (const page of paged.slice(0, 2)) {
    assert.ok(page.cells.every((cell) => cell.type !== "empty"), "non-final folder page is full");
  }
});

test("pageItems puts a back cell first in a folder view", () => {
  const list = [key(1, "customer-support-chat-worker"), key(2, "customer-support-chat-worker")];
  const paged = pageItems([], [], 0, { type: "folder", name: "customer-support-chat-worker", list });
  assert.equal(paged.cells[0].type, "back");
  assert.equal(paged.cells[0].count, 2);
  assert.equal(paged.cells[1].id, "k1");
  assert.equal(paged.cells[2].id, "k2");
  assert.equal(paged.cells.length, 15);
});

test("pageItems folder view keeps inner sessions as key cells with their status", () => {
  const list = [
    { id: "k1", name: "deepseek", status: "needs", since: 10, terminal: "t1" },
    { id: "k2", name: "deepseek", status: "working", since: 20, terminal: "t2" },
  ];
  const paged = pageItems([], [], 0, { type: "folder", name: "deepseek", list });
  assert.equal(paged.cells[1].type, "key");
  assert.equal(paged.cells[1].status, "needs");
  assert.equal(paged.cells[2].type, "key");
  assert.equal(paged.cells[2].status, "working");
  assert.equal(list[0].type, undefined, "the folder list is not mutated");
});

test("pageItems places custom keys after session keys", () => {
  const paged = pageItems([key(0, "payments-api")], [{ id: "notes", label: "Notes", type: "app", target: "Notes" }], 0, null);
  assert.equal(paged.cells[0].type, "key");
  assert.equal(paged.cells[1].type, "custom");
  assert.equal(paged.cells[1].key.id, "notes");
  assert.equal(paged.cells[2].type, "empty");
});

test("moveCursor walks rows and stops at the grid edge", () => {
  assert.equal(moveCursor(0, "right", 3, 5), 1);
  assert.equal(moveCursor(2, "right", 3, 5), 2);
  assert.equal(moveCursor(2, "down", 3, 5), 5);
  assert.equal(moveCursor(13, "down", 3, 5), 13);
  assert.equal(moveCursor(0, "up", 3, 5), 0);
  assert.equal(moveCursor(4, "right", 5, 3), 4);
  assert.equal(moveCursor(4, "down", 5, 3), 9);
});

test("layoutMode switches at 1.0 and 1.2 and keeps the previous mode between", () => {
  assert.equal(layoutMode("side", 900, 1000), "bottom");
  assert.equal(layoutMode("bottom", 1300, 1000), "side");
  assert.equal(layoutMode("side", 1100, 1000), "side");
  assert.equal(layoutMode("bottom", 1100, 1000), "bottom");
  assert.equal(layoutMode("bottom", 0, 0), "bottom");
});

const edge = (a, b, label) => assert.ok(Math.abs(a - b) <= 1, `${label}: ${a} != ${b}`);

test("bottom strip panel sits left of a plate that spans the inner height", () => {
  const width = 1900;
  const height = 432;
  const g = deckScale("bottom", width, height);
  assert.equal(g.mode, "bottom");
  assert.equal(g.panelVisible, true);
  // SD-LAYOUT-6/8: the strip body is flush with the top, 8 in from the sides and the bottom.
  assert.deepEqual(g.body, { x: 8, y: 0, w: width - 16, h: height - 8 });
  assert.equal(g.panel.x, 16);
  edge(g.panel.y, 8, "panel y");
  edge(g.plate.y, 8, "plate y");
  edge(g.panel.h, height - 24, "panel h");
  edge(g.plate.h, height - 24, "plate h");
  edge(g.plate.x + g.plate.w, width - 16, "plate right edge");
  edge(g.panel.x + g.panel.w + 12, g.plate.x, "panel to plate gap");
  assert.equal(g.keys.length, 15);
  assert.equal(g.keys[0].y, g.keys[4].y, "five keys share the first row");
  assert.ok(g.keys[0].x < g.keys[1].x && g.keys[1].x < g.keys[2].x
    && g.keys[2].x < g.keys[3].x && g.keys[3].x < g.keys[4].x, "five columns");
  assert.ok(g.keys[0].y < g.keys[5].y && g.keys[5].y < g.keys[10].y, "three rows");
});

test("side deck panel stacks above a plate that spans the inner width", () => {
  const width = 440;
  const height = 1080;
  const g = deckScale("side", width, height);
  assert.equal(g.mode, "side");
  assert.equal(g.panelVisible, true);
  assert.deepEqual(g.body, { x: 8, y: 8, w: width - 16, h: height - 16 });
  assert.equal(g.panel.x, 16);
  assert.equal(g.plate.x, 16);
  edge(g.panel.w, width - 32, "panel w");
  edge(g.plate.w, width - 32, "plate w");
  edge(g.panel.y, 16, "panel y");
  edge(g.panel.y + g.panel.h + 12, g.plate.y, "panel to plate gap");
  edge(g.plate.y + g.plate.h, height - 16, "plate bottom");
  assert.equal(g.keys.length, 15);
  assert.equal(g.keys[0].x, g.keys[3].x, "three keys share the first column");
  assert.equal(g.keys[0].y, g.keys[1].y, "three keys share the first row");
  assert.ok(g.keys[0].y < g.keys[3].y && g.keys[3].y < g.keys[6].y
    && g.keys[6].y < g.keys[9].y && g.keys[9].y < g.keys[12].y, "five rows");
});

test("keys stay square, one size, with equal padding from the plate on every side", () => {
  for (const [mode, width, height] of [
    ["side", 440, 1080], ["side", 440, 1400], ["bottom", 1900, 300], ["bottom", 1900, 432], ["bottom", 1900, 560],
  ]) {
    const g = deckScale(mode, width, height);
    const label = `${mode} ${width}x${height}`;
    assert.equal(g.panelVisible, true, `${label} panel`);
    for (const key of g.keys) {
      assert.equal(key.w, key.h, `${label} key not square`);
      assert.equal(key.w, g.keys[0].w, `${label} keys differ in size`);
    }
    const last = g.keys.at(-1);
    const left = g.keys[0].x - g.plate.x;
    const top = g.keys[0].y - g.plate.y;
    const right = g.plate.x + g.plate.w - (last.x + last.w);
    const bottom = g.plate.y + g.plate.h - (last.y + last.h);
    edge(top, left, `${label} top padding`);
    edge(right, left, `${label} right padding`);
    edge(bottom, left, `${label} bottom padding`);
  }
});

test("every fitted geometry rect stays inside the block", () => {
  const check = (geometry, width, height) => {
    const rects = [geometry.body, geometry.plate, ...geometry.keys,
      ...(geometry.panel ? [geometry.panel, geometry.panel.text] : [])];
    for (const rect of rects) {
      assert.ok(rect.x >= 0 && rect.y >= 0, `left/top inside at ${geometry.mode} ${width}x${height}`);
      assert.ok(rect.x + rect.w <= width && rect.y + rect.h <= height, `right/bottom inside at ${geometry.mode} ${width}x${height}`);
    }
  };
  for (let height = 600; height <= 1600; height += 37) {
    for (const width of [320, 440, 700]) check(deckScale("side", width, height), width, height);
  }
  for (let width = 680; width <= 2000; width += 53) {
    for (const height of [300, 432, 560]) check(deckScale("bottom", width, height), width, height);
  }
});

test("side deck keeps its panel and edge alignment at both column heights", () => {
  for (const height of [1080, 1400]) {
    const label = `side 440x${height}`;
    const g = deckScale("side", 440, height);
    assert.equal(g.panelVisible, true, `${label} panel`);
    edge(g.panel.x, 16, `${label} panel x`);
    edge(g.plate.x, 16, `${label} plate x`);
    edge(g.panel.w, 440 - 32, `${label} panel w`);
    edge(g.plate.w, 440 - 32, `${label} plate w`);
    edge(g.panel.y, 16, `${label} panel y`);
    edge(g.panel.y + g.panel.h + 12, g.plate.y, `${label} panel to plate gap`);
    edge(g.plate.y + g.plate.h, height - 16, `${label} plate bottom`);
    assert.equal(g.keys.length, 15, `${label} keys`);
  }
});

test("bottom strip keeps its panel and grows the keys as the height increases", () => {
  let previous = 0;
  for (const height of [300, 432, 560]) {
    const label = `bottom 1900x${height}`;
    const g = deckScale("bottom", 1900, height);
    assert.equal(g.panelVisible, true, `${label} panel`);
    edge(g.plate.y, 8, `${label} plate y`);
    edge(g.plate.h, height - 24, `${label} plate h`);
    edge(g.plate.x + g.plate.w, 1900 - 16, `${label} plate right edge`);
    edge(g.panel.y, 8, `${label} panel y`);
    edge(g.panel.h, height - 24, `${label} panel h`);
    edge(g.panel.x + g.panel.w + 12, g.plate.x, `${label} panel to plate gap`);
    assert.equal(g.keys.length, 15, `${label} keys`);
    assert.equal(g.keys[0].w, g.keys[0].h, `${label} key square`);
    assert.ok(g.keys[0].w > previous, `${label} key should grow: ${g.keys[0].w} <= ${previous}`);
    previous = g.keys[0].w;
  }
});

test("a narrow bottom strip hides the panel and centers the plate", () => {
  const width = 700;
  const height = 432;
  const g = deckScale("bottom", width, height);
  assert.equal(g.panel, null);
  assert.equal(g.panelVisible, false);
  assert.equal(g.leftColumn, "keys");
  edge(g.plate.x, width - (g.plate.x + g.plate.w), "left and right gaps");
  // The strip body is flush with the top, so its inner area runs from 8 to height - 16.
  edge(g.plate.y - 8, height - 16 - (g.plate.y + g.plate.h), "plate centered in the inner area");
  assert.ok(g.plate.y >= 8 && g.plate.y + g.plate.h <= height - 16, "plate inside the inner area");
});

test("a short side deck hides the panel and centers the plate vertically", () => {
  const height = 800;
  const g = deckScale("side", 440, height);
  assert.equal(g.panel, null);
  assert.equal(g.panelVisible, false);
  edge(g.plate.y, height - (g.plate.y + g.plate.h), "top and bottom gaps");
});

test("geometry carries no background layers or usage slots", () => {
  for (const geometry of [deckScale("side", 700, 982), deckScale("bottom", 1000, 432), deckGeometry("side", 440, 1080)]) {
    assert.equal("layers" in geometry, false, `${geometry.mode} has layers`);
    assert.equal("usage" in geometry, false, `${geometry.mode} has usage`);
    assert.equal("usageSlots" in geometry, false, `${geometry.mode} has usageSlots`);
  }
});

test("status label text uses the SD-COLOR-9 light tints", () => {
  assert.deepEqual(STATUS_TEXT, {
    needs: "#FFC04D", done: "#3FE09A", stalled: "#FF7A7E", working: "#7FB0FF", idle: "#B8C0CC",
  });
  for (const status of ["needs", "done", "stalled", "working"]) {
    assert.notEqual(STATUS_TEXT[status], STATUS_COLOR[status], `${status} text color is a border color`);
  }
});

test("the worst key top row Working +9 59m keeps the label and badge and drops the elapsed", () => {
  const width = SLOTS.keyLayers.text.topLine.w;
  const worst = keyTopRow(STATUS_LABEL.working, "+9", "59m", width);
  const kept = worst.labelWidth + KEY_TOP.gap + worst.badgeWidth;
  assert.ok(kept <= width, `label ${worst.labelWidth} + badge ${worst.badgeWidth} > ${width}`);
  assert.ok(kept + KEY_TOP.chipGap + textWidth("59m") > width, "the full row should not fit");
  assert.equal(worst.label, "Working");
  assert.equal(worst.badge, "+9");
  assert.equal(worst.elapsed, null, "the elapsed text drops, the label stays");

  const fitting = keyTopRow(STATUS_LABEL.working, "+1", "4m", width);
  assert.equal(fitting.elapsed, "4m", "a shorter row keeps the elapsed text");
  assert.ok(fitting.labelWidth + KEY_TOP.gap + fitting.badgeWidth + KEY_TOP.chipGap + textWidth("4m") <= width);
});

test("wrapName fits short names on one line and breaks long ones after a hyphen", () => {
  assert.deepEqual(wrapName("checkout-ui", 88), ["checkout-ui"]);
  assert.deepEqual(wrapName("mobile-app", 88), ["mobile-app"]);
  assert.deepEqual(wrapName("payments-api", 88), ["payments-", "api"]);
  assert.deepEqual(wrapName("billing-worker", 88), ["billing-", "worker"]);
  assert.deepEqual(wrapName("", 88), []);

  const wide = wrapName("customer-support-chat-worker", 88);
  assert.equal(wide.length, 2);
  assert.equal(wide[0], "customer-");
  assert.equal(wide[0].endsWith("…"), false);
  assert.equal(wide[1].endsWith("…"), true);
  assert.ok(wide.every((line) => nameWidth(line) <= 88), "each line fits the key");
});

test("wrapName keeps herdr-stream-deck inside the 88 px key line", () => {
  const lines = wrapName("herdr-stream-deck", 88);
  for (const line of lines) assert.ok(nameWidth(line) <= 88, `${line} is ${nameWidth(line)} px wide`);
  if (nameWidth("stream-deck") <= 88) {
    assert.deepEqual(lines, ["herdr-", "stream-deck"]);
  } else {
    assert.equal(lines.length, 2);
    assert.equal(lines[0], "herdr-");
    assert.ok(lines[1].endsWith("…"));
  }
});

test("panelSections follows the 250 and 460 tiers", () => {
  const agents = [{
    address: "t1", status: "blocked", space_name: "Studio", tab_name: "Build",
    machine: "studio-mac", branch: "feat/demo", ahead: 2, behind: 1, changes: 3,
  }];
  const raw = RAW({
    status: "waiting", waitingFor: "Claude needs permission to run Bash",
    lastPrompt: "Add retries to the sender.", lastAnswer: "May I run the integration tests?",
    lastSentence: "May I run the integration tests?", currentAction: "Edit src/sender.ts",
    lastToolName: "Edit", background: { total: 2 },
    deadhd: { counts: { done: 2, left: 1 }, total: 3 },
    identity: { handoff: "Harden webhook delivery", round: 3 },
  });
  const built = buildKeys([raw], agents, NOW, new Set())[0];
  const small = panelSections(built, 200).map((section) => section.id);
  const medium = panelSections(built, 300).map((section) => section.id);
  const largeIds = panelSections(built, 600).map((section) => section.id);
  assert.deepEqual(small, ["status", "name", "place", "ask"]);
  assert.ok(medium.includes("now"));
  assert.ok(medium.includes("links"));
  assert.ok(!medium.includes("talk"));
  assert.deepEqual(largeIds, [
    "status", "name", "place", "ask", "now", "links",
    "talk", "progress", "goal", "folder", "started",
  ]);

  const large = panelSections(built, 600);
  const status = large.find((section) => section.id === "status");
  assert.equal(status.status, "needs");
  assert.ok(status.elapsed, "status carries the elapsed text");
  assert.deepEqual(status.lines, ["Needs you"]);
  assert.equal(status.h, PANEL.headPadTop + PANEL.statusH);
  assert.equal(status.agent, "Claude Code");
  assert.equal(status.account, "studio");
  assert.deepEqual(status.backgroundKinds, { shells: 0, agents: 0, monitors: 0 });
  const name = large.find((section) => section.id === "name");
  assert.deepEqual(name.lines, [built.name]);
  assert.equal(name.h, PANEL.nameTop + PANEL.nameH);
  const place = large.find((section) => section.id === "place");
  assert.equal(place.h, PANEL.placeTop + PANEL.placeH + PANEL.headPadBottom + PANEL.headBorder);
  assert.equal(place.machine, "studio-mac");
  assert.equal(place.space, "Studio");
  assert.equal(place.tab, "Build");
  assert.equal(status.h + name.h + place.h,
    PANEL.headPadTop + PANEL.statusH + PANEL.nameTop + PANEL.nameH
    + PANEL.placeTop + PANEL.placeH + PANEL.headPadBottom + PANEL.headBorder);
});

const PANEL_KEY = (over = {}) => ({
  name: "payments-api",
  status: "working",
  since: NOW - 120_000,
  agent: "Claude Code",
  account: "studio",
  machine: "studio-mac",
  spaceName: "Studio",
  tabName: "Build",
  ask: "May I run the integration tests?",
  action: "Edit src/sender.ts",
  tool: { name: "Edit" },
  links: {
    branch: "feat/demo", ahead: 1, behind: 0, changes: 2,
    pr: { number: 42, url: null }, jira: "DEMO-42", slack: { channel: "payments-platform" },
    pages: [{ label: "Report", url: null }],
  },
  talk: [
    { you: "One", said: "First answer" },
    { you: "Two", said: "Second answer" },
  ],
  checklist: { done: 2, total: 3 },
  background: 1,
  doneTasks: 3,
  goal: "Ship the demo build",
  cwd: "~/Projects/payments-api",
  startedAt: NOW - 600_000,
  turns: 3,
  ...over,
});

test("panelSections drops whole sections in the SD-PANEL-8 order", () => {
  const order = ["progress", "talk", "links", "now", "started", "folder", "goal", "ask", "place"];
  const heavy = PANEL_KEY({
    ask: "A long question that keeps going and going ".repeat(16),
    action: "Edit a very long file name that wraps onto a second line ".repeat(4),
    talk: Array.from({ length: 3 }, () => ({
      you: "A long user turn that wraps across several lines of panel text ".repeat(3),
      said: "A long agent answer that also wraps across several lines ".repeat(3),
    })),
    links: {
      branch: "feat/demo", ahead: 1, behind: 0, changes: 2, pr: { number: 42, url: null }, jira: "DEMO-42",
      slack: { channel: "payments-platform" },
      pages: Array.from({ length: 8 }, (_, i) => ({ label: `Page ${i}`, url: null })),
    },
  });
  for (let height = 460; height <= 900; height += 7) {
    const ids = new Set(panelSections(heavy, height).map((section) => section.id));
    assert.ok(ids.has("status"), `status dropped at ${height}`);
    assert.ok(ids.has("name"), `name dropped at ${height}`);
    let keeping = false;
    for (const id of order) {
      if (ids.has(id)) {
        keeping = true;
      } else {
        assert.ok(!keeping, `${id} dropped after a higher-priority section was kept at ${height}`);
      }
    }
  }
});

test("panelSections puts the first kept row at 12 and later rows at 8", () => {
  const sections = panelSections(PANEL_KEY(), 600);
  const rows = sections.filter((section) => section.kind === "row");
  assert.ok(rows.length >= 5);
  assert.equal(rows[0].id, "ask");
  assert.equal(rows[0].top, 12);
  for (const row of rows.slice(1)) assert.equal(row.top, 8, `${row.id} top`);
  for (const row of rows) {
    assert.equal(row.h, row.top + row.lines.length * (row.lineH ?? PANEL.lineH), `${row.id} h`);
  }
  assert.equal(rows.find((row) => row.id === "links").lineH, PANEL.pillH, "link rows are pill height");
});

test("the head's bottom padding and rule move to the name line when the place line is missing", () => {
  const sections = panelSections(PANEL_KEY({ machine: null, spaceName: null, tabName: null }), 600);
  assert.ok(!sections.some((section) => section.id === "place"), "no place section without a space");
  const name = sections.find((section) => section.id === "name");
  assert.equal(name.h, PANEL.nameTop + PANEL.nameH + PANEL.headPadBottom + PANEL.headBorder);
  const status = sections.find((section) => section.id === "status");
  assert.equal(status.h + name.h,
    PANEL.headPadTop + PANEL.statusH + PANEL.nameTop + PANEL.nameH + PANEL.headPadBottom + PANEL.headBorder);
});

test("panelSections lists a folder's sessions and keeps only the rows that fit", () => {
  const list = Array.from({ length: 8 }, (_, i) => ({
    id: `f${i}`, name: "deepseek", status: i === 0 ? "needs" : "working", since: NOW - i * 60_000,
    ask: i === 0 ? "May I open the log?" : "", line: `Working on item ${i}`,
  }));
  const folder = { type: "folder", id: "folder:deepseek", name: "deepseek", list, status: "needs", since: NOW };
  const tall = panelSections(folder, 600);
  assert.deepEqual(tall.map((section) => section.id), ["status", "name", "sessions"]);
  assert.deepEqual(tall[0].lines, ["8 sessions"]);
  assert.equal(tall[0].status, "needs");
  assert.equal(tall[0].note, "Needs you");
  assert.equal(tall[1].lines[0], "deepseek");
  const section = tall.find((item) => item.id === "sessions");
  const headH = tall[0].h + tall[1].h;
  assert.equal(section.rows.length,
    Math.min(8, Math.floor((600 - headH - PANEL.firstRowTop) / PANEL.listRowH)));
  assert.equal(section.rows[0].status, "needs");
  assert.equal(section.rows[0].text, "May I open the log?");
  assert.equal(section.rows[1].text, "Working on item 1");
  assert.equal(section.h, PANEL.firstRowTop + section.rows.length * PANEL.listRowH);

  const short = panelSections(folder, 160);
  const shortRows = short.find((item) => item.id === "sessions")?.rows ?? [];
  assert.ok(shortRows.length < section.rows.length, "a shorter panel keeps fewer sessions");
  assert.deepEqual(shortRows[0], section.rows[0], "the top sessions stay, the bottom ones drop");

  for (const height of [120, 140, 200, 300, 600]) {
    const used = panelSections(folder, height).reduce((sum, item) => sum + item.h, 0);
    assert.ok(used <= height, `folder sections use ${used} at ${height}`);
  }
});

test("panelSections sizes the value column from the 52 px label column", () => {
  assert.equal(PANEL.labelW, 52);
  const key = PANEL_KEY({ cwd: "~/api" });
  for (const height of [140, 300, 600]) {
    for (const width of [160, 200, 360]) {
      const used = panelSections(key, height, {}, width).reduce((sum, section) => sum + section.h, 0);
      assert.ok(used <= height, `${width}x${height}: sections use ${used}`);
    }
  }
});

test("panelSections carries the background task count on the status section", () => {
  const busy = panelSections(PANEL_KEY({ background: 2 }), 600).find((section) => section.id === "status");
  assert.equal(busy.background, 2);
  assert.ok(busy.elapsed, "status keeps the elapsed text");
  const quiet = panelSections(PANEL_KEY({ background: 0 }), 600).find((section) => section.id === "status");
  assert.equal(quiet.background, 0);
});

test("panelSections fits the height for every demo session", () => {
  const keys = buildKeys(demoScan(), demoAgents(), Date.now(), demoSeen());
  for (const key of keys) {
    for (const width of [200, 252, 360, 684]) {
      for (let height = 120; height <= 900; height += 7) {
        const used = panelSections(key, height, {}, width).reduce((sum, section) => sum + section.h, 0);
        assert.ok(used <= height, `${key.name} at ${width}x${height}: sections use ${used}`);
      }
    }
  }
});

test("panelSections shows a value in every returned section for a demo session", () => {
  const key = buildKeys(demoScan(), demoAgents(), Date.now(), demoSeen())
    .find((item) => item.name === "payments-api");
  assert.ok(key, "demo session key");

  for (const height of [140, 300, 600]) {
    const sections = panelSections(key, height);
    assert.ok(sections.length > 0, `sections at ${height}`);
    for (const section of sections) {
      assert.ok(section.lines.length > 0, `${section.id} has no value at ${height}`);
      assert.ok(section.lines.every((line) => {
        const text = typeof line === "string" ? line : line.text;
        return typeof text === "string" && text.trim().length > 0;
      }), `${section.id} has a blank line at ${height}`);
    }
  }

  assert.deepEqual(panelSections(key, 140).map((section) => section.id),
    ["status", "name", "place", "ask"]);
  assert.ok(panelSections(key, 300).some((section) => section.id === "now"));
  const large = panelSections(key, 600).map((section) => section.id);
  assert.ok(large.includes("talk"));
  assert.ok(large.includes("links"));
});

test("panelSections marks who only on the first line of each talk entry", () => {
  const key = PANEL_KEY({
    talk: [{
      you: "A user message long enough to wrap over several panel lines in a narrow column ".repeat(2),
      said: "An agent answer that also needs to wrap over a few panel lines here ".repeat(2),
    }],
  });
  const section = panelSections(key, 900, {}, 200).find((item) => item.id === "talk");
  assert.ok(section, "talk section");
  assert.ok(section.lines.length >= 3, "talk text wraps");
  assert.equal(section.lines[0].who, "You");
  assert.equal(section.lines.filter((line) => line.who !== null).length, 2, "one marker per entry");
  assert.deepEqual([...new Set(section.lines.map((line) => line.who).filter(Boolean))], ["You", "Claude Code"]);
  for (let i = 1; i < section.lines.length; i++) {
    if (section.lines[i].who === null) assert.ok(section.lines[i - 1] !== undefined);
  }
  for (const line of section.lines) {
    const drawn = line.who ? `${line.who}: ${line.text}` : line.text;
    assert.ok(textWidth(drawn) * 14 / 12 <= 200 - PANEL.labelW - PANEL.labelGap + 1e-9,
      `"${drawn}" fits the value column with its name`);
  }
});

test("panelSections keeps the end of a long folder path with a front ellipsis", () => {
  const long = "/home/demo/Projects/customer-support-chat-worker";
  const key = PANEL_KEY({ cwd: long });
  const section = panelSections(key, 600, {}, 160).find((item) => item.id === "folder");
  assert.ok(section, "folder section");
  const [line] = section.lines;
  assert.ok(line.startsWith("…"), `line starts with ${line}`);
  assert.ok(line.endsWith("worker"), `line ends with ${line}`);
  assert.ok(textWidth(line) * 14 / 12 <= 160 - PANEL.labelW - PANEL.labelGap + 1e-9,
    "folder line fits the value column");

  const short = panelSections(PANEL_KEY({ cwd: "~/api" }), 600, {}, 160)
    .find((item) => item.id === "folder");
  assert.deepEqual(short.lines, ["~/api"]);
});

test("frontEllipsis keeps the tail and adds the leading ellipsis only when needed", () => {
  assert.equal(frontEllipsis("~/Projects/api", 200), "~/Projects/api");
  const cut = frontEllipsis("/home/demo/Projects/customer-support-chat-worker", 120);
  assert.ok(cut.startsWith("…"));
  assert.ok(cut.endsWith("chat-worker"));
  assert.ok(textWidth(cut) * 14 / 12 <= 120 + 1e-9);
});

test("wrapText never returns a line wider than the width", () => {
  const texts = [
    "The quick brown fox jumps over the lazy dog",
    "supercalifragilisticexpialidocious-and-then-some",
    "Turns 12 · Checklist 3/5 · Background +2",
    "one",
  ];
  for (const text of texts) {
    for (const width of [40, 80, 126, 286]) {
      for (const size of [12, 14]) {
        for (const maxLines of [1, 2, 3, 4]) {
          const lines = wrapText(text, width, size, maxLines);
          assert.ok(lines.length <= maxLines, `${text} ${width}/${size}: ${lines.length} lines`);
          for (const line of lines) {
            if ([...line].length <= 1) continue;
            assert.ok(textWidth(line) * size / 12 <= width + 1e-9,
              `${line} wider than ${width} at ${size}px`);
          }
        }
      }
    }
  }
  const cut = wrapText("The quick brown fox jumps over the lazy dog", 80, 14, 2);
  assert.equal(cut.length, 2);
  assert.ok(cut[1].endsWith("…"));
  assert.deepEqual(wrapText("", 80), []);
});

test("parseCustomKeys applies agent-deck's allowlist", () => {
  const text = JSON.stringify({
    keys: [
      { id: "notes", label: "Notes", type: "app", target: "Notes" },
      { id: "bad id", label: "Bad", type: "app", target: "Bad" },
      { id: "web", label: "Web", type: "url", target: "file:///etc/passwd" },
      { id: "home", label: "Home", type: "folder", target: "~/work" },
      { id: "focus", label: "Focus", type: "shortcut", target: "Start Focus" },
    ],
  });
  const parsed = parseCustomKeys(text, { home: "/home/demo", isDir: () => true });
  assert.deepEqual(parsed.keys.map((item) => item.id), ["notes", "home", "focus"]);
  assert.equal(parsed.keys[1].target, "/home/demo/work");
  assert.equal(parsed.errors.length, 2);
  assert.deepEqual(commandFor(parsed.keys[0]), { command: "open", args: ["-a", "Notes"] });
  assert.deepEqual(commandFor(parsed.keys[2]), { command: "shortcuts", args: ["run", "Start Focus"] });
});

test("jumpTargets keeps needs for turn and done for unread and nextJump cycles each list", () => {
  const keys = [
    { id: "a", status: "needs", terminal: "t1" },
    { id: "b", status: "done", terminal: "t2" },
    { id: "c", status: "needs", terminal: "t3" },
    { id: "d", status: "working", terminal: "t4" },
    { id: "e", status: "idle", terminal: "t5" },
    { id: "f", status: "done", terminal: "t6" },
  ];
  const turn = jumpTargets(keys, "turn");
  const unread = jumpTargets(keys, "unread");
  assert.deepEqual(turn.map((key) => key.id), ["a", "c"]);
  assert.deepEqual(unread.map((key) => key.id), ["b", "f"]);
  assert.equal(nextJump(turn, null).id, "a");
  assert.equal(nextJump(turn, "a").id, "c");
  assert.equal(nextJump(turn, "c").id, "a");
  assert.equal(nextJump(unread, "e").id, "b");
  assert.equal(nextJump([], null), null);
});

test("jumpTargets skips keys that have no terminal", () => {
  const keys = [
    { id: "bg-needs", status: "needs", terminal: null },
    { id: "bg-done", status: "done", terminal: null },
    { id: "term-needs", status: "needs", terminal: "t1" },
    { id: "term-done", status: "done", terminal: "t2" },
  ];
  assert.deepEqual(jumpTargets(keys, "turn").map((key) => key.id), ["term-needs"]);
  assert.deepEqual(jumpTargets(keys, "unread").map((key) => key.id), ["term-done"]);
});

test("remoteToHttps turns the scp, ssh and https remote forms into one browser URL", () => {
  assert.equal(remoteToHttps("git@github.com:example-org/payments-api.git"), "https://github.com/example-org/payments-api");
  assert.equal(remoteToHttps("ssh://git@github.com/example-org/payments-api.git"), "https://github.com/example-org/payments-api");
  assert.equal(remoteToHttps("https://github.com/example-org/payments-api.git"), "https://github.com/example-org/payments-api");
  assert.equal(remoteToHttps("https://github.com/example-org/payments-api"), "https://github.com/example-org/payments-api");
  assert.equal(remoteToHttps("https://github.com/example-org/payments-api/"), "https://github.com/example-org/payments-api");
  assert.equal(remoteToHttps("file:///tmp/repo.git"), null);
  assert.equal(remoteToHttps(""), null);
});

test("isHttpUrl accepts only http and https with a host", () => {
  assert.equal(isHttpUrl("https://example.com/pull/1"), true);
  assert.equal(isHttpUrl("http://example.com"), true);
  assert.equal(isHttpUrl("file:///tmp/demo/page.html"), false);
  assert.equal(isHttpUrl("javascript:alert(1)"), false);
  assert.equal(isHttpUrl("/relative/path"), false);
  assert.equal(isHttpUrl(""), false);
});

test("jiraUrl appends the ticket to the configured base and needs a host", () => {
  assert.equal(jiraUrl("https://example.atlassian.net/browse/", "DEMO-42"),
    "https://example.atlassian.net/browse/DEMO-42");
  assert.equal(jiraUrl("https://example.atlassian.net/browse", "DEMO-42"),
    "https://example.atlassian.net/browse/DEMO-42");
  assert.equal(jiraUrl(null, "DEMO-42"), null);
  assert.equal(jiraUrl("https://example.atlassian.net/browse/", null), null);
  assert.equal(jiraUrl("javascript:alert(1)", "DEMO-42"), null);
});

test("nextSettings steps font_size inside 9..28 and reset removes it without touching zoom", () => {
  assert.equal(TERM_FONT_MIN, 9);
  assert.equal(TERM_FONT_MAX, 28);
  assert.equal(nextSettings({ zoom: 1.2 }, "font_in", TERM_FONT).font_size, TERM_FONT + 1);
  assert.equal(nextSettings({ font_size: 27 }, "font_in").font_size, 28);
  assert.equal(nextSettings({ font_size: 10 }, "font_out").font_size, 9);
  const reset = nextSettings({ zoom: 1.2, font_size: 22 }, "font_reset");
  assert.equal(reset.font_size, undefined);
  assert.equal(reset.zoom, 1.2);
  assert.equal(nextSettings({}, "other"), null);
});

test("panel links carry a URL from the repo remote, the scan PR, Jira and the page", () => {
  const raw = RAW({
    status: "waiting",
    lastSentence: "May I run the tests?",
    pr: { number: 42, url: null },
    jira: "DEMO-42",
    identity: { thread: { channel: "payments-platform", url: "https://example.slack.com/archives/C1/p1" } },
    pages: [{ label: "Report", url: "https://example.com/report" }],
  });
  const agents = [{ address: "t1", status: "blocked", branch: "feat/demo", since: NOW }];
  const built = buildKeys([raw], agents, NOW, new Set())[0];
  const context = { remote: "https://github.com/example-org/payments-api", jiraBase: "https://example.atlassian.net/browse/" };
  const links = panelSections(built, 600, context).find((section) => section.id === "links");
  const items = links.rows.flat();
  const byKind = (kind) => items.find((item) => item.kind === kind);
  assert.equal(byKind("branch").url, "https://github.com/example-org/payments-api/tree/feat/demo");
  assert.equal(byKind("pr").url, "https://github.com/example-org/payments-api/pull/42");
  assert.equal(byKind("jira").url, "https://example.atlassian.net/browse/DEMO-42");
  assert.equal(byKind("slack").url, "https://example.slack.com/archives/C1/p1");
  assert.equal(byKind("page").url, "https://example.com/report");
});

test("panel links stay unclickable without a remote, a Jira base or a permalink", () => {
  const built = buildKeys([RAW({ status: "waiting", jira: "DEMO-42" })], [], NOW, new Set())[0];
  const links = panelSections(built, 600).find((section) => section.id === "links");
  for (const item of links.rows.flat()) assert.equal(item.url, null, `${item.kind} should not link`);
});

test("demo links point only at example.com", () => {
  const raw = RAW({
    status: "waiting",
    branch: "feat/demo",
    jira: "DEMO-42",
    pr: { number: 42, url: "https://github.com/example-org/payments-api/pull/42" },
    pages: [{ label: "Report", url: "https://example.com/report" }],
  });
  const built = buildKeys([raw], [], NOW, new Set())[0];
  const context = { demo: true, remote: "https://example.com", jiraBase: null };
  const items = panelSections(built, 600, context).find((section) => section.id === "links").rows.flat();
  assert.equal(items.find((item) => item.kind === "pr").url, "https://example.com/pull/42");
  assert.equal(items.find((item) => item.kind === "branch").url, "https://example.com/tree/feat/demo");
  assert.equal(items.find((item) => item.kind === "jira").url, null);
  assert.equal(items.find((item) => item.kind === "page").url, null);
});

test("visitHistory appends, ignores repeats and null, drops forward entries and caps at HISTORY_MAX", () => {
  assert.deepEqual(visitHistory({ list: [], at: -1 }, "t1"), { list: ["t1"], at: 0 });

  const once = { list: ["t1"], at: 0 };
  assert.equal(visitHistory(once, "t1"), once, "same terminal twice in a row is one visit");
  assert.equal(visitHistory(once, null), once, "a null terminal is not a visit");

  const back = { list: ["t1", "t2", "t3"], at: 1 };
  assert.deepEqual(visitHistory(back, "t4"), { list: ["t1", "t2", "t4"], at: 2 });

  let history = { list: [], at: -1 };
  for (let i = 0; i < 60; i++) history = visitHistory(history, `t${i}`);
  assert.equal(HISTORY_MAX, 50);
  assert.equal(history.list.length, 50);
  assert.equal(history.list.at(-1), "t59");
  assert.equal(history.list[0], "t10");
  assert.equal(history.at, 49);
});

test("stepHistory steps both ways, skips dead and current entries, and stops at either end", () => {
  const all = new Set(["a", "b", "c"]);
  const back = stepHistory({ list: ["a", "b", "c"], at: 2 }, -1, all);
  assert.equal(back.target, "b");
  assert.equal(back.history.at, 1);
  const forward = stepHistory(back.history, 1, all);
  assert.equal(forward.target, "c");
  assert.equal(forward.history.at, 2);

  const dead = stepHistory({ list: ["a", "b", "c"], at: 2 }, -1, new Set(["a", "c"]));
  assert.equal(dead.target, "a");
  assert.equal(dead.history.at, 0);

  const same = stepHistory({ list: ["a", "a"], at: 1 }, -1, new Set(["a"]));
  assert.equal(same.target, null, "an entry equal to the current terminal is skipped");

  const start = { list: ["a", "b"], at: 0 };
  const atStart = stepHistory(start, -1, all);
  assert.equal(atStart.target, null);
  assert.equal(atStart.history, start);
  const atEnd = stepHistory({ list: ["a", "b"], at: 1 }, 1, all);
  assert.equal(atEnd.target, null);
});

test("both layout sections bind cmd-[ and cmd-] to the history walk and keep ctrl-alt-p", () => {
  const layouts = JSON.parse(readFileSync(new URL("../../layouts/stream-deck.keys.json", import.meta.url), "utf8"));
  for (const name of ["layout:stream-deck", "layout:stream-deck-demo"]) {
    assert.equal(layouts[name]["cmd-["], "stream-deck.history_back", `${name} cmd-[`);
    assert.equal(layouts[name]["cmd-]"], "stream-deck.history_forward", `${name} cmd-]`);
    assert.equal(layouts[name]["ctrl-alt-p"], "stream-deck.toggle", `${name} ctrl-alt-p`);
  }
});

test("ui.js takes the folder count pill height already scaled from the geometry", () => {
  const source = readFileSync(new URL("./ui.js", import.meta.url), "utf8");
  assert.ok(source.includes(".h(icons.count.h)") && !source.includes("icons.count.h * s"));
});

test("ui.js gives every motion element a stable cell id", () => {
  const source = readFileSync(new URL("./ui.js", import.meta.url), "utf8");
  for (const id of ["stream-deck-key-${index}`", "stream-deck-key-${index}-pressed",
    "stream-deck-key-${index}-cursor", "stream-deck-key-${index}-tint"]) {
    assert.ok(source.includes(id), `ui.js is missing ${id}`);
  }
});

test("main.js leaves cmd-[ and cmd-] to keys.json and gates each history case on the active copy", () => {
  const source = readFileSync(new URL("./main.js", import.meta.url), "utf8");
  const start = source.indexOf("onKey(event, cx) {");
  const onKey = source.slice(start, source.indexOf("\n  isActiveCopy()"));
  assert.ok(start >= 0 && onKey.length > 0, "onKey body found");
  assert.ok(!onKey.includes("cmd-["), "onKey handles cmd-[");
  assert.ok(!onKey.includes("cmd-]"), "onKey handles cmd-]");

  for (const name of ["stream-deck.history_back", "stream-deck.history_forward"]) {
    const at = source.indexOf(`case "${name}":`);
    assert.ok(at >= 0, `${name} case found`);
    const next = source.indexOf("case ", at + 1);
    const body = source.slice(at, next < 0 ? undefined : next);
    assert.ok(body.includes("isActiveCopy"), `${name} is not gated on isActiveCopy`);
  }
});

test("deckScale keeps key-local slots free of the centering offset", () => {
  const near = (a, b) => Math.abs(a - b) <= 1;
  const side = deckScale("side", 650, 930);
  assert.ok(side.plate.x > 32 * side.scale, "side content should carry an ox at 650x930");
  const strip = deckScale("bottom", 800, 600);
  assert.ok(strip.plate.y > 28 * strip.scale, "bottom content should carry an oy at 800x600");
  for (const [label, g] of [["side", side], ["bottom", strip]]) {
    const s = g.scale;
    assert.ok(near(g.keyText.label.x, 12 * s) && near(g.keyText.label.y, 52 * s), `${label} label offset`);
    assert.ok(near(g.keyText.name.x, 12 * s) && near(g.keyText.name.y, 68 * s), `${label} name offset`);
    assert.ok(near(g.keyText.sub.x, 12 * s) && near(g.keyText.sub.y, 86 * s), `${label} sub offset`);
    assert.ok(near(g.keyIcon.x, 6 * s) && near(g.keyIcon.y, 6 * s), `${label} icon offset`);
    assert.ok(near(g.keyIcon.gear.x, 32 * s) && near(g.keyIcon.gear.y, 5 * s), `${label} gear offset`);
    assert.ok(near(g.keyIcon.mini.x, 12 * s) && near(g.keyIcon.mini.y, 46 * s), `${label} mini offset`);
    assert.ok(near(g.keyText.title.x, 12 * s) && near(g.keyText.title.y, 72 * s), `${label} title offset`);
    assert.ok(near(g.keyIcon.count.x, 52 * s) && near(g.keyIcon.count.y, 15 * s), `${label} count offset`);
  }
});

test("a turn that ended with background jobs still running reads as Working, even once opened", () => {
  const now = 1_000_000;
  const [shell] = buildKeys([{ sessionId: "s-shell", status: "shell", statusUpdatedAt: now - 5000, background: { total: 1 },
    where: { terminalId: "t1" } }], [], now);
  assert.equal(shell.status, "working");
  assert.equal(shell.background, 1);
  const [opened] = buildKeys([{ sessionId: "s-shell", status: "shell", statusUpdatedAt: now - 5000,
    where: { terminalId: "t1" } }], [], now, new Set([shell.ackKey]));
  assert.equal(opened.status, "working");
  const [idle] = buildKeys([{ sessionId: "s-idle2", status: "idle", where: { terminalId: "t3" } }], [], now);
  assert.equal(idle.status, "done");
  const [blocked] = buildKeys([{ sessionId: "s-ask", status: "shell", deadhd: { total: 3, counts: { blocked: 1 } } }], [], now);
  assert.equal(blocked.status, "needs");
  const [busy] = buildKeys([{ sessionId: "s-busy", status: "busy", lastMeaningfulAt: now, background: { total: 1 } }], [], now);
  assert.equal(busy.status, "working");
});

test("a background session without a terminal carries the name to attach it by", () => {
  const keys = buildKeys([
    { sessionId: "bg-1", jobId: "bg1job", kind: "bg", name: "lane-1203-01", status: "waiting" },
    { sessionId: "it-1", kind: "interactive", status: "idle", where: { terminalId: "t2" } },
    { sessionId: "bg-2", kind: "bg", name: "lane-1203-01", status: "idle" },
  ], [], 1000);
  assert.equal(keys.find((key) => key.id === "bg-1").attach, "lane-1203-01");
  assert.equal(keys.find((key) => key.id === "bg-1").attachId, "bg1job");
  assert.equal(keys.find((key) => key.id === "bg-2").attachId, "bg-2");
  assert.equal(keys.find((key) => key.id === "it-1").attachId, null);
  assert.equal(keys.find((key) => key.id === "bg-1").terminal, null);
  assert.equal(keys.find((key) => key.id === "it-1").attach, null);
});

test("main.js marks a result seen only when a terminal opens", () => {
  const source = readFileSync(new URL("./main.js", import.meta.url), "utf8");
  const body = source.slice(source.indexOf("  openSession(key, cx) {"), source.indexOf("  jump(kind, cx) {"));
  assert.ok(body.indexOf("if (!key?.terminal)") >= 0, "terminal check missing");
  assert.ok(body.indexOf("if (!key?.terminal)") < body.indexOf("this.seen.add"), "seen is recorded before the terminal check");
});

test("main.js lets only the shown copy act on a command", () => {
  const source = readFileSync(new URL("./main.js", import.meta.url), "utf8");
  const body = source.slice(source.indexOf("  command(raw, cx) {"), source.indexOf("  trackVisit() {"));
  const gate = body.indexOf("if (!this.isActiveCopy()) return;");
  assert.ok(gate >= 0, "command has no active-copy gate");
  assert.ok(gate < body.indexOf("switch (name)"), "the gate comes after the switch");
});

test("main.js leaves the deck by focusing the terminal, with pane.go only as a fallback", () => {
  const source = readFileSync(new URL("./main.js", import.meta.url), "utf8");
  const body = source.slice(source.indexOf("  leaveDeck() {"), source.indexOf("  openSession(key, cx) {"));
  const focus = body.indexOf('run("pane.focus", { terminal })');
  assert.ok(focus >= 0, "leaveDeck does not focus the terminal");
  assert.ok(focus < body.indexOf('run("pane.go"'), "pane.go comes before pane.focus");
});

test("main.js opens a terminal-less background session with claude attach in a new tab, once per settle window", () => {
  const source = readFileSync(new URL("./main.js", import.meta.url), "utf8");
  const body = source.slice(source.indexOf("  attachSession(key, cx) {"), source.indexOf("  jump(kind, cx) {"));
  assert.match(body, /run\("tab\.new", \{ name: key\.attach, argv: \["claude", "attach", key\.attachId \?\? key\.attach\]/);
  assert.match(body, /ATTACH_SETTLE_MS/);
  const open = source.slice(source.indexOf("  openSession(key, cx) {"), source.indexOf("  attachSession(key, cx) {"));
  assert.match(open, /if \(key\?\.attach\) this\.attachSession\(key, cx\)/);
});

test("locateKey finds a key cell or the folder that holds it", () => {
  const cells = [
    { type: "key", id: "a" },
    { type: "folder", id: "f", list: [{ id: "b" }, { id: "c" }] },
    { type: "empty" },
  ];
  assert.equal(locateKey(cells, "a"), 0);
  assert.equal(locateKey(cells, "c"), 1);
  assert.equal(locateKey(cells, "z"), -1);
  assert.equal(locateKey(cells, null), -1);
});

test("findCell follows a key that re-sorted to another index on the same page", () => {
  const cells = [{ type: "key", id: "b" }, { type: "key", id: "a" }];
  assert.deepEqual(findCell(() => cells, 1, 0, "key:a"), { page: 0, index: 1 });
});

test("findCell follows a key that moved to another page, current page first", () => {
  const pages = [[{ type: "key", id: "b" }], [{ type: "prev", page: 0 }, { type: "key", id: "a" }]];
  assert.deepEqual(findCell((p) => pages[p], 2, 0, "key:a"), { page: 1, index: 1 });
});

test("findCell finds a key folded into a folder", () => {
  const cells = [{ type: "folder", id: "folder:x", list: [{ id: "a" }] }];
  assert.deepEqual(findCell(() => cells, 1, 0, "key:a"), { page: 0, index: 0 });
});

test("findCell returns null for no anchor or a vanished cell, and keeps paging cells on their page", () => {
  const pages = [[{ type: "key", id: "b" }], [{ type: "next", page: 2 }]];
  assert.equal(findCell((p) => pages[p], 2, 0, null), null);
  assert.equal(findCell((p) => pages[p], 2, 0, "key:gone"), null);
  assert.equal(findCell((p) => pages[p], 2, 0, "next:2"), null);
});

test("focusAnchor names the key of the focused terminal, and findCell finds it inside its folder", () => {
  const keys = [{ id: "a", terminal: "t1" }, { id: "b", terminal: "t2" }];
  assert.equal(focusAnchor(keys, "t2"), "key:b");
  assert.equal(focusAnchor(keys, "t9"), null);
  assert.equal(focusAnchor(keys, null), null);
  const cells = [{ type: "empty" }, { type: "folder", id: "x", list: [keys[1]] }];
  assert.deepEqual(findCell(() => cells, 1, 0, focusAnchor(keys, "t2")), { page: 0, index: 1 });
});

test("panel link pills wrap to the next line instead of passing the panel edge", () => {
  const key = {
    status: "done", name: "billing-worker", since: Date.now(), action: "Review", question: "Q",
    links: { branch: "feat/invoice-dry-run", behind: 1, changes: 1, pr: { number: 111 }, jira: "DEMO-151", slack: { channel: "billing-ops" } },
  };
  const rowsAt = (width) => panelSections(key, 400, {}, width).find((section) => section.id === "links")?.rows ?? [];
  const wide = rowsAt(900);
  const narrow = rowsAt(300);
  assert.ok(narrow.length > wide.length, `narrow ${narrow.length} rows vs wide ${wide.length}`);
  assert.deepEqual(narrow.flat().map((item) => item.kind), wide.flat().map((item) => item.kind));
});

test("the background pill row stays inside the key cap, and the numbers always show", () => {
  assert.equal(MINI_ROW_W, 88, "the row leaves the same 12 px on the right as on the left of the 112 cap");
  const two = miniRow({ shells: 2, monitors: 1 });
  assert.deepEqual(two.map((pill) => pill.label), ["2", "1"]);
  assert.equal(two[0].m, MINI_PILL);
  assert.ok(two[1].x >= two[0].x + two[0].w, "pills do not overlap");
  const three = miniRow({ shells: 1, agents: 1, monitors: 1 });
  assert.deepEqual(three.map((pill) => pill.kind), ["shell", "agent", "monitor"]);
  assert.equal(three[0].m, MINI_PILL_TIGHT);
  for (let i = 1; i < three.length; i++) assert.ok(three[i].x >= three[i - 1].x + three[i - 1].w, "pills do not overlap");
  const last = three[three.length - 1];
  assert.ok(last.x + last.w <= MINI_ROW_W, `row ${last.x + last.w} fits ${MINI_ROW_W}`);
  assert.deepEqual(miniRow({}), []);
  assert.equal(MINI_PILL_TIGHT.text, 12, "SD-TYPE-4: never below 12 px");
  for (const kinds of [{ shells: 12, agents: 1, monitors: 1 }, { shells: 12, agents: 10, monitors: 11 },
    { shells: 120, agents: 300, monitors: 99 }]) {
    const row = miniRow(kinds);
    const end = row.at(-1).x + row.at(-1).w;
    assert.ok(end <= MINI_ROW_W, `${JSON.stringify(kinds)} ends at ${end}`);
    const shown = row.reduce((sum, pill) => sum + Number(pill.label.replace("+", "")), 0);
    assert.equal(shown, kinds.shells + kinds.agents + kinds.monitors, "every job is counted");
  }
  const folded = miniRow({ shells: 12, agents: 10, monitors: 11 });
  assert.equal(folded.at(-1).kind, null);
  assert.ok(folded.at(-1).label.startsWith("+"));
});
