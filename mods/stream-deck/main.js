// Stream deck view: scans sessions, reads custom keys, renders the 3x5 or 5x3 keypad through ui.js,
// and drives the deck from the keyboard or the mouse.
import { View, div } from "gpui-kit";
import {
  agents, appHome, exec, focused, home, nextCommand, props, readTextFile, run, setShared, settings, shared, spaces,
  terminals, writeTextFile,
} from "herdr";
import * as herdrApi from "herdr";
import {
  buildKeys, cellIdentity, commandFor, deckScale, findCell, focusAnchor, followCursor, groupKeys, isHttpUrl, jumpTargets, layoutMode, liveFolder, locateKey, moveCursor,
  nextJump, nextSettings, pageItems, parseCustomKeys, parseScan, remoteToHttps, stepHistory,
  TERM_FONT, visitHistory,
} from "./model.js";
import { deckSurface } from "./ui.js";
import { demoAgents, demoCustomKeys, demoScan, demoSeen } from "./demo.js";

const SIDE_W = 440;
// Window width beside the path bar: the card's 8 px left margin plus the deck column, or both 8 px margins.
const FRAME_SIDE = 8 + SIDE_W;
const FRAME_BOTTOM = 16;
const POLL_MS = 5000;
const TAP_MS = 700;
const SEEN_KEY = "stream-deck.seen";
const SIZE_KEY = "stream-deck.size";
const MODE_KEY = "stream-deck.mode";
const FLASH_MS = 2500;
const FOCUS_WATCH_MS = 200;
const NAV_SETTLE_MS = 1000;
const SCROLL_STEP = 24;
const RESIZE_MS = 800;
const ATTACH_SETTLE_MS = 15_000;
const SIDE_RANGE = { min: 320, max: 700, fallback: 440 };
const BOTTOM_RANGE = { min: 300, max: 560, fallback: 432 };

const isChecking = () => typeof herdrApi.checking === "function" && herdrApi.checking() === true;

export default class StreamDeck extends View {
  // A cursor set by hand drops the anchor; render re-anchors to the cell under it and follows that cell after any re-sort.
  get cursor() { return this._cursor; }
  set cursor(index) {
    this._cursor = index;
    this.anchor = null;
  }

  init(_props, cx) {
    this.opts = props() ?? {};
    this.role = this.opts.role === "bottom" ? "bottom" : this.opts.role === "probe" ? "probe" : "side";
    this.demo = this.opts.demo === true;
    this.handle = cx.focus_handle();
    this.size = { width: 0, height: 0 };
    this.sessions = [];
    this.meta = null;
    this.err = null;
    this.scanning = false;
    this.custom = [];
    this.keyErrors = [];
    this.seen = new Set();
    this.page = 0;
    this.cursor = 0;
    this.pressed = null;
    this.openFolder = null;
    this.lastTap = new Map();
    this.flash = null;
    this.turnCursor = null;
    this.unreadCursor = null;
    this.scrollAcc = 0;
    this.resizePx = null;
    this.resizeAt = 0;
    this.remotes = new Map();
    this.remotePending = new Set();
    this.jiraBase = null;
    this.localName = null;
    this.history = { list: [], at: -1 };
    this.navTarget = null;
    this.navUntil = 0;
    this.attaching = new Map();
    this.followed = null;
    this.followMissed = false;
    this.deckHadFocus = false;
    // TEMP(state-trace): remove after the status round
    this.diag = { renders: 0, ticks: 0, polls: 0, skipped: 0, pollStart: null, pollEnd: null, spawnError: null, beatAt: 0, beatSig: "" };

    if (isChecking()) return;
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        this.command(command, cx);
        cx.notify();
      }
    });
    if (this.demo) return;

    cx.spawn(async (cx) => {
      this.localName = await this.machineName();
      cx.notify();
    });
    this.loadSeen();
    cx.spawn(async (cx) => {
      await this.loadCustomKeys();
      cx.notify();
    });
    cx.spawn(async (cx) => {
      await this.loadLinkConfig();
      cx.notify();
    });
    if (this.role !== "probe") this.poll(cx);
    cx.timer.every(POLL_MS, (cx) => {
      this.beat(); // TEMP(state-trace)
      if (this.isActiveCopy()) this.poll(cx);
    });
    // Side and bottom both record, so a side/bottom switch keeps the history; only the shown copy walks it.
    if (this.role !== "probe") cx.timer.every(FOCUS_WATCH_MS, (cx) => {
      this.trackVisit();
      this.followFocus(cx);
    });
  }

  snapshot() {
    const now = Date.now();
    const liveAgents = this.demo ? demoAgents() : agents().map((agent) => {
      const space = spaces().find((item) => item.id === agent.space);
      return {
        ...agent,
        machine: space?.machine ?? null,
        branch: space?.branch ?? null,
        ahead: space?.ahead ?? null,
        behind: space?.behind ?? null,
        changes: space?.changes ?? null,
      };
    });
    const keys = buildKeys(
      this.demo ? demoScan() : this.sessions,
      liveAgents,
      now,
      this.demo ? demoSeen() : this.seen,
      this.demo ? null : this.localName,
    );
    const items = groupKeys(keys);
    const folder = liveFolder(keys, this.openFolder);
    const paged = pageItems(items, this.demo ? demoCustomKeys : this.custom, this.page, folder);
    return { now, keys, items, paged, folder };
  }

  render(cx) {
    if (this.diag) this.diag.renders += 1; // TEMP(state-trace)
    if (this.role === "probe") {
      return div().id("stream-deck-probe").size_full().relative()
        .on_size_change((size) => {
          if (size.height > 0) this.report("probeH", Math.round(size.height));
        });
    }

    let snap = this.snapshot();
    if (snap.paged.page !== this.page) this.page = snap.paged.page;
    snap = this.followAnchor(snap);
    if (this.cursor >= snap.paged.cells.length) this.cursor = snap.paged.cells.length - 1;
    this.anchor = cellIdentity(snap.paged.cells[this.cursor]);

    const fallbackW = this.role === "bottom" ? 1080 : SIDE_W;
    const fallbackH = this.role === "bottom" ? 432 : 800;
    // on_size_change reports window px; deckGeometry and the style values are written at zoom 1.
    const zoom = Number(settings()?.zoom) > 0 ? Number(settings().zoom) : 1;
    const width = this.size.width > 0 ? Math.round(this.size.width / zoom) : fallbackW;
    const height = this.size.height > 0 ? Math.round(this.size.height / zoom) : fallbackH;
    const geometry = deckScale(this.role === "bottom" ? "bottom" : "side", width, height);
    const panelKey = this.panelKey(snap);
    if (panelKey) this.ensureRemote(panelKey, cx);

    return deckSurface({
      geometry,
      cells: snap.paged.cells,
      cursor: this.cursor,
      pressed: this.pressed,
      panelKey,
      links: this.linksContext(panelKey),
      flash: this.flash,
      now: snap.now,
      onActivate: (index, context) => this.activateAt(index, context),
      onOpenLink: (url) => this.openLink(url),
    })
      .id("stream-deck")
      .track_focus(this.handle)
      .on_key_down((event, context) => this.onKey(event, context))
      .on_scroll_wheel((event, context) => this.onWheel(event, context))
      .on_size_change((size, context) => {
        this.size = size;
        context.notify();
      });
  }

  followAnchor(snap) {
    const custom = this.demo ? demoCustomKeys : this.custom;
    const cellsOf = (page) => (page === snap.paged.page ? snap.paged.cells : pageItems(snap.items, custom, page, snap.folder).cells);
    // A cell that vanished (its session closed) hands the cursor to the session on screen.
    const spot = findCell(cellsOf, snap.paged.pages, snap.paged.page, this.anchor)
      ?? (this.anchor ? findCell(cellsOf, snap.paged.pages, snap.paged.page, focusAnchor(snap.keys, focused()?.terminal ?? null)) : null);
    if (!spot) return snap;
    this._cursor = spot.index;
    if (spot.page === snap.paged.page) return snap;
    this.page = spot.page;
    return this.snapshot();
  }

  panelKey(snap) {
    const cell = snap.paged.cells[this.cursor];
    if (cell?.type === "key") return cell;
    // A folder key shows every session it holds (SD-PANEL-12), not just the loudest one.
    if (cell?.type === "folder") return cell;
    const focusedAgent = focused()?.agent;
    return snap.keys.find((key) => key.terminal === focusedAgent) ?? snap.keys[0] ?? null;
  }

  onKey(event, cx) {
    // TEMP(esc-trace): remove after the Esc round
    this.trace("key", { keystroke: event.keystroke, key: event.key });
    const key = event.keystroke;
    let handled = true;
    if (key === "left" || key === "right" || key === "up" || key === "down") this.move(key);
    else if (key === "enter" || key === "return") this.activateAt(this.cursor, cx);
    else if (key === "space") this.jump("turn", cx);
    else if (key === "shift-space") this.jump("unread", cx);
    else if (key === "escape" || key === "backspace") this.back(cx);
    else if (key === "pageup" || key === "[") this.prevPage(cx);
    else if (key === "pagedown" || key === "]") this.nextPage(cx);
    else handled = false;
    if (handled) {
      cx.stop_propagation?.();
      cx.notify();
    }
  }

  isActiveCopy() {
    if (this.role === "probe") return false;
    return deckMode() === this.role;
  }

  command(raw, cx) {
    const name = `stream-deck.${String(raw).replace(/^stream-deck[.:]/, "")}`;
    // TEMP(esc-trace): remove after the Esc round
    this.trace("command", { name });
    if (name === "stream-deck.dump") { // TEMP(state-trace): remove after the status round
      this.dump();
      return;
    }
    if (name.startsWith("stream-deck.press:")) { // TEMP(esc-trace): remove after the Esc round
      if (this.isActiveCopy()) {
        const keystroke = name.slice("stream-deck.press:".length);
        this.onKey({ keystroke, key: keystroke.split("-").pop() }, cx);
      }
      return;
    }
    // Every copy receives every command; a hidden copy acting on one steals focus or opens terminals.
    if (!this.isActiveCopy()) return;
    switch (name) {
      case "stream-deck.focus": this.handle.focus(); break;
      case "stream-deck.toggle":
        if (this.handle.is_focused()) this.leaveDeck();
        else this.handle.focus();
        break;
      case "stream-deck.left": this.move("left"); break;
      case "stream-deck.right": this.move("right"); break;
      case "stream-deck.up": this.move("up"); break;
      case "stream-deck.down": this.move("down"); break;
      case "stream-deck.select": this.activateAt(this.cursor, cx); break;
      case "stream-deck.back": this.back(cx); break;
      case "stream-deck.next": this.nextPage(cx); break;
      case "stream-deck.prev": this.prevPage(cx); break;
      case "stream-deck.next_turn": this.jump("turn", cx); break;
      case "stream-deck.next_unread": this.jump("unread", cx); break;
      case "stream-deck.history_back": if (this.isActiveCopy()) this.walkHistory(-1); break;
      case "stream-deck.history_forward": if (this.isActiveCopy()) this.walkHistory(1); break;
      case "stream-deck.font_in":
      case "stream-deck.font_out":
      case "stream-deck.font_reset":
        if (this.isActiveCopy()) this.changeFont(name.replace("stream-deck.", ""));
        break;
      default: break;
    }
  }

  // The terminals visited, for ⌘[ / ⌘]. A walk's own target is not recorded as a new visit.
  trackVisit() {
    const terminal = focused()?.terminal ?? null;
    if (!terminal) return;
    if (this.navTarget) {
      if (terminal === this.navTarget) {
        this.navTarget = null;
        return;
      }
      if (Date.now() < this.navUntil) return;
      this.navTarget = null;
    }
    this.history = visitHistory(this.history, terminal);
  }

  // While the deck holds the keyboard the person's own cursor stays; on leaving it, the cursor returns to the screen.
  followFocus(cx) {
    if (this.demo) return;
    const deckFocused = this.handle.is_focused();
    if (deckFocused !== this.deckHadFocus) {
      this.deckHadFocus = deckFocused;
      if (!deckFocused) this.followed = null;
    }
    if (deckFocused) return;
    const terminal = focused()?.terminal ?? null;
    if (!terminal || terminal === this.followed) return;
    this.followed = terminal;
    const snap = this.snapshot();
    const anchor = focusAnchor(snap.keys, terminal);
    this.followMissed = !anchor;
    if (!anchor) return;
    if (snap.folder && !snap.folder.list.some((key) => `key:${key.id}` === anchor)) this.openFolder = null;
    this.anchor = anchor;
    cx.notify();
  }

  walkHistory(delta) {
    if (this.demo) return;
    const alive = new Set((terminals() ?? [])
      .filter((terminal) => terminal.state === "live" && !String(terminal.address).includes("/"))
      .map((terminal) => terminal.address));
    const { history, target } = stepHistory(this.history, delta, alive);
    if (!target) return;
    this.history = history;
    this.navTarget = target;
    this.navUntil = Date.now() + NAV_SETTLE_MS;
    run("pane.focus", { terminal: target });
  }

  // TEMP(esc-trace): remove after the Esc round
  trace(what, extra = {}) {
    if (this.demo || isChecking()) return;
    const line = JSON.stringify({
      at: new Date().toISOString(), role: this.role, what, focused: this.handle.is_focused(),
      folder: Boolean(this.openFolder), active: this.isActiveCopy(), ...extra,
    });
    exec("sh", ["-c", 'printf "%s\\n" "$1" >> "$2"', "sh", line, `${appHome()}/stream-deck-keys.log`]).catch(() => {});
  }

  // TEMP(state-trace): remove after the status round
  beat() {
    if (this.demo || isChecking()) return;
    this.diag.ticks += 1;
    const d = this.diag;
    const sig = `${this.isActiveCopy()}|${this.scanning}|${d.spawnError}|${this.err}`;
    const now = Date.now();
    if (sig === d.beatSig && now - d.beatAt < 60_000) return;
    d.beatSig = sig;
    d.beatAt = now;
    this.trace("beat", {
      mode: deckMode(), scanning: this.scanning, renders: d.renders, ticks: d.ticks, polls: d.polls,
      skipped: d.skipped, pollStart: d.pollStart, pollEnd: d.pollEnd, spawnError: d.spawnError, err: this.err,
    });
  }

  // TEMP(state-trace): remove after the status round
  dump() {
    if (this.demo || isChecking()) return;
    const snap = this.snapshot();
    const live = new Map(agents().map((agent) => [agent.address, agent.status]));
    this.trace("dump", {
      mode: deckMode(), scanning: this.scanning, diag: this.diag, err: this.err,
      metaAt: this.meta?.updatedAt ?? null,
      cursor: this.cursor,
      cells: snap.paged.cells.map((cell) => `${cell.type}:${String(cell.id ?? cell.name ?? cell.key?.id ?? "").slice(0, 20)}:${cell.status ?? ""}:${cell.terminal ?? ""}`),
      keys: snap.keys.map((key) => ({
        id: String(key.id).slice(0, 8), status: key.status, terminal: key.terminal, herdr: live.get(key.terminal) ?? null,
        raw: this.sessions.find((raw) => raw.sessionId === key.id)?.status ?? null,
      })),
    });
  }

  move(direction) {
    const [cols, rows] = this.role === "bottom" ? [5, 3] : [3, 5];
    this.cursor = moveCursor(this.cursor, direction, cols, rows);
  }

  nextPage(cx) {
    const snap = this.snapshot();
    if (this.page < snap.paged.pages - 1) {
      this.page += 1;
      this.cursor = 0;
    }
    cx.notify();
  }

  prevPage(cx) {
    if (this.page > 0) {
      this.page -= 1;
      this.cursor = 0;
    }
    cx.notify();
  }

  back(cx) {
    if (this.openFolder) {
      // TEMP(esc-trace): remove after the Esc round
      this.trace("back:folder");
      this.openFolder = null;
      this.page = 0;
      this.cursor = 0;
    } else {
      // TEMP(esc-trace): remove after the Esc round
      this.trace("back:leave");
      this.leaveDeck();
    }
    cx.notify();
  }

  activateAt(index, cx) {
    const snap = this.snapshot();
    this.cursor = Math.max(0, Math.min(index, snap.paged.cells.length - 1));
    const pressedAt = this.cursor;
    const cell = snap.paged.cells[pressedAt];
    this.activate(cell, cx);
    // Opening a key marks it seen, which re-sorts the page at once; other cells move the cursor themselves.
    if (cell?.type === "key") this.cursor = followCursor(snap.paged.cells, this.snapshot().paged.cells, pressedAt);
    this.press(cell?.type === "key" ? this.cursor : pressedAt, cx);
    cx.notify();
  }

  press(index, cx) {
    this.pressed = index;
    if (!cx?.timer) return;
    cx.timer.after(140, (inner) => {
      if (this.pressed === index) {
        this.pressed = null;
        inner.notify();
      }
    });
  }

  activate(cell, cx) {
    if (!cell) return;
    switch (cell.type) {
      case "folder":
        this.openFolder = cell;
        this.page = 0;
        this.cursor = 0;
        break;
      case "back":
        this.openFolder = null;
        this.page = 0;
        this.cursor = 0;
        break;
      case "prev":
      case "next":
        this.page = cell.page;
        this.cursor = 0;
        break;
      case "key":
        this.openSession(cell, cx);
        break;
      case "custom":
        this.runCustom(cell.key, cx);
        break;
      default:
        break;
    }
  }

  // A released focus handle throws on the next focus(), so the keyboard is handed back by command.
  // pane.go from the deck lands on the zero-width probe or nowhere, so the terminal is named.
  leaveDeck() {
    const terminal = focused()?.terminal ?? this.history.list[this.history.at] ?? null;
    if (terminal) run("pane.focus", { terminal });
    else run("pane.go", { direction: this.role === "bottom" ? "up" : "left" });
  }

  openSession(key, cx) {
    if (!key?.terminal) {
      if (key?.attach) this.attachSession(key, cx);
      // Nothing else opens without a terminal, so the result stays unread.
      else this.flashMessage("No terminal shows this session", cx);
      return;
    }
    if (key.ackKey && !this.demo) {
      this.seen.add(key.ackKey);
      try { localStorage.setItem(SEEN_KEY, JSON.stringify([...this.seen].slice(-300))); } catch {}
    }
    if (this.demo) return;
    run("agent.focus", { terminal: key.terminal });
    run("pane.focus", { terminal: key.terminal });
  }

  // A background session gets a tab of its own; the next scan finds the `claude attach` there.
  attachSession(key, cx) {
    if (this.demo) return;
    const now = Date.now();
    if (now - (this.attaching.get(key.id) ?? 0) < ATTACH_SETTLE_MS) {
      this.flashMessage(`Opening ${key.attach}`, cx);
      return;
    }
    this.attaching.set(key.id, now);
    const folder = this.rawCwd(key);
    run("tab.new", { name: key.attach, argv: ["claude", "attach", key.attachId ?? key.attach], ...(folder ? { folder } : {}) });
    this.flashMessage(`Opening ${key.attach}`, cx);
  }

  jump(kind, cx) {
    const list = jumpTargets(this.snapshot().keys, kind);
    const target = nextJump(list, kind === "unread" ? this.unreadCursor : this.turnCursor);
    if (!target) {
      this.flashMessage(kind === "unread" ? "No unread result" : "No session is waiting for you", cx);
      return;
    }
    if (kind === "unread") this.unreadCursor = target.id;
    else this.turnCursor = target.id;
    this.flash = null;
    this.openSession(target, cx);
    this.showKey(target.id);
  }

  // Space jumps open a session without a press, so the cursor is moved onto it here, page included.
  showKey(id) {
    let snap = this.snapshot();
    let index = locateKey(snap.paged.cells, id);
    // A target outside the open folder is shown at the root, where its key or folder lives.
    if (index < 0 && this.openFolder) {
      this.openFolder = null;
      this.page = 0;
      snap = this.snapshot();
      index = locateKey(snap.paged.cells, id);
    }
    if (index < 0) {
      const start = this.page;
      for (let page = 0; page < snap.paged.pages && index < 0; page += 1) {
        this.page = page;
        index = locateKey(this.snapshot().paged.cells, id);
      }
      if (index < 0) this.page = start;
    }
    if (index >= 0) this.cursor = index;
  }

  flashMessage(text, cx) {
    this.flash = text;
    if (cx?.timer) {
      cx.timer.after(FLASH_MS, (inner) => {
        if (this.flash === text) {
          this.flash = null;
          inner.notify();
        }
      });
    }
  }

  rawCwd(key) {
    const value = key?.cwd;
    if (typeof value !== "string" || !value) return null;
    if (value === "~") return home();
    return value.startsWith("~/") ? `${home()}/${value.slice(2)}` : value;
  }

  ensureRemote(key, cx) {
    if (this.demo || isChecking()) return;
    const dir = this.rawCwd(key);
    if (!dir || this.remotes.has(dir) || this.remotePending.has(dir)) return;
    this.remotePending.add(dir);
    cx.spawn(async (cx) => {
      let remote = null;
      try {
        const result = await exec("git", ["-C", dir, "remote", "get-url", "origin"]);
        if (result.code === 0) remote = remoteToHttps(result.stdout.trim());
      } catch {}
      this.remotePending.delete(dir);
      this.remotes.set(dir, remote);
      cx.notify();
    });
  }

  linksContext(key) {
    if (this.demo) return { demo: true, remote: "https://example.com", jiraBase: null };
    const dir = this.rawCwd(key);
    return { remote: dir ? this.remotes.get(dir) ?? null : null, jiraBase: this.jiraBase };
  }

  openLink(url) {
    if (!isHttpUrl(url)) return;
    if (this.demo) {
      try {
        if (new URL(url).hostname !== "example.com") return;
      } catch {
        return;
      }
    }
    exec("open", [url]).catch(() => {});
  }

  async changeFont(command) {
    const file = `${appHome()}/settings.json`;
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const raw = await readTextFile(file);
        const next = nextSettings(raw ? JSON.parse(raw) : {}, command, Number(settings()?.font_size) || TERM_FONT);
        if (!next) return;
        await writeTextFile(file, `${JSON.stringify(next, null, 2)}\n`, raw);
        return;
      } catch {}
    }
  }

  onWheel(event, cx) {
    if (!this.isActiveCopy()) return;
    const pixels = Number(event?.delta?.y) || 0;
    const lines = Number(event?.delta_lines?.y) || 0;
    const raw = lines !== 0 ? lines * SCROLL_STEP : pixels;
    if (!raw) return;
    this.scrollAcc = (this.scrollAcc ?? 0) + raw;
    const direction = this.scrollAcc > 0 ? 1 : -1;
    const steps = Math.trunc(Math.abs(this.scrollAcc) / SCROLL_STEP);
    if (!steps) return;
    this.scrollAcc -= direction * steps * SCROLL_STEP;
    this.resizeDeck(direction * steps * SCROLL_STEP);
    cx.stop_propagation?.();
  }

  resizeDeck(delta) {
    const bottom = this.role === "bottom";
    const range = bottom ? BOTTOM_RANGE : SIDE_RANGE;
    const zoom = Number(settings()?.zoom) > 0 ? Number(settings().zoom) : 1;
    const measured = bottom ? this.size.height : this.size.width;
    const now = Date.now();
    if (this.resizePx == null || now - this.resizeAt > RESIZE_MS) {
      this.resizePx = measured > 0 ? Math.round(measured / zoom) : range.fallback;
    }
    const px = Math.max(range.min, Math.min(range.max, this.resizePx + delta));
    if (px === this.resizePx) return;
    this.resizePx = px;
    this.resizeAt = now;
    run("layout.resize", { id: bottom ? "bottom" : "side", px });
  }

  runCustom(key, cx) {
    if (this.demo) return;
    const command = commandFor(key);
    if (!command) return;
    if (!this.tapped(key.id)) return;
    cx.spawn(async (cx) => {
      try {
        await exec(command.command, command.args);
      } catch (error) {
        this.err = String(error?.message ?? error);
        cx.notify();
      }
    });
  }

  tapped(id) {
    const now = Date.now();
    const previous = this.lastTap.get(id);
    if (previous != null && now - previous < TAP_MS) return false;
    this.lastTap.set(id, now);
    return true;
  }

  // Herdr reports term.machine as null on this computer, so the deck needs its own name for it.
  async machineName() {
    try {
      const result = await exec("scutil", ["--get", "ComputerName"]);
      const name = result.code === 0 ? result.stdout.trim() : "";
      if (name) return name;
    } catch {}
    try {
      const result = await exec("hostname", ["-s"]);
      return result.code === 0 ? result.stdout.trim() || null : null;
    } catch {
      return null;
    }
  }

  poll(cx) {
    if (this.scanning && !this.demo) this.diag.skipped += 1; // TEMP(state-trace)
    if (this.demo || this.scanning || isChecking()) return;
    this.scanning = true;
    this.diag.polls += 1; // TEMP(state-trace)
    this.diag.pollStart = Date.now(); // TEMP(state-trace)
    try { // TEMP(state-trace): records a synchronous spawn failure
    cx.spawn(async (cx) => {
      try {
        const result = await exec("sh", [`${appHome()}/mods/stream-deck/scan.sh`]);
        if (result.code !== 0) throw new Error((result.stderr || result.stdout || "").trim() || `scan.sh exited ${result.code}`);
        const parsed = parseScan(result.stdout);
        this.sessions = parsed.sessions;
        this.meta = parsed.meta;
        this.err = parsed.meta?.error ?? null;
      } catch (error) {
        this.err = String(error?.message ?? error);
      }
      this.scanning = false;
      this.diag.pollEnd = Date.now(); // TEMP(state-trace)
      // A session the last scan had not found yet gets followed once this scan has it.
      if (this.followMissed) this.followed = null;
      if (this.openFolder && !liveFolder(this.snapshot().keys, this.openFolder).list.length) {
        this.openFolder = null;
        this.page = 0;
        this.cursor = 0;
        this.followed = null;
      }
      cx.notify();
    });
    } catch (error) { // TEMP(state-trace)
      this.diag.spawnError = String(error?.message ?? error);
      throw error;
    }
  }

  loadSeen() {
    try {
      const list = JSON.parse(localStorage.getItem(SEEN_KEY) ?? "[]");
      this.seen = new Set(Array.isArray(list) ? list.filter((value) => typeof value === "string") : []);
    } catch {
      this.seen = new Set();
    }
  }

  async loadLinkConfig() {
    let base = null;
    try {
      const env = await exec("sh", ["-c", 'printf %s "${JIRA_BASE_URL:-}"']);
      if (env.code === 0) base = env.stdout.trim() || null;
    } catch {}
    if (!isHttpUrl(base)) {
      try {
        const text = await readTextFile(`${home()}/.config/stream-deck/links.json`);
        const parsed = text ? JSON.parse(text) : null;
        if (typeof parsed?.jira === "string") base = parsed.jira;
      } catch {}
    }
    this.jiraBase = isHttpUrl(base) ? base : null;
  }

  async loadCustomKeys() {
    let file = `${home()}/.config/agent-deck/keys.json`;
    try {
      const env = await exec("sh", ["-c", 'printf %s "${AGENT_DECK_KEYS:-}"']);
      if (env.code === 0 && env.stdout.trim()) file = env.stdout.trim();
    } catch {}

    let text = "";
    try { text = (await readTextFile(file)) ?? ""; } catch {}
    const first = parseCustomKeys(text, { home: home(), isDir: () => true });
    const folders = [...new Set(first.keys.filter((key) => key.type === "folder").map((key) => key.target))];
    let existing = new Set(folders);
    if (folders.length) {
      try {
        const result = await exec("sh", ["-c", 'for p in "$@"; do [ -d "$p" ] && printf "%s\\n" "$p"; done', "sh", ...folders]);
        existing = new Set(result.stdout.split("\n").filter(Boolean));
      } catch {}
    }
    const parsed = parseCustomKeys(text, { home: home(), isDir: (path) => existing.has(path) });
    this.custom = parsed.keys;
    this.keyErrors = parsed.errors;
  }

  report(key, value) {
    if (isChecking() || !value) return;
    const size = { ...(shared(SIZE_KEY) ?? {}) };
    if (size[key] === value) return;
    size[key] = value;
    setShared(SIZE_KEY, size);
    this.decide();
  }

  decide() {
    if (isChecking()) return;
    const size = shared(SIZE_KEY) ?? {};
    const mode = deckMode();
    if (!size.probeH || !size.pathW) return;
    const next = layoutMode(mode, size.pathW + (mode === "side" ? FRAME_SIDE : FRAME_BOTTOM), size.probeH);
    if (next === mode || this.modeWrite === next) return;
    this.modeWrite = next;
    setShared(MODE_KEY, next);
    writeDeckOption(next).finally(() => { this.modeWrite = null; });
  }
}

// The layout's `deck` option moves the deck, hides the other copy and swaps the window picture in one
// step; Herdr keeps a layout's option values in settings.json under layouts.<shown layout name>.
function deckMode() {
  const option = typeof herdrApi.layoutOptions === "function" ? herdrApi.layoutOptions()?.deck : null;
  if (option === "side" || option === "bottom") return option;
  return shared(MODE_KEY) === "bottom" ? "bottom" : "side";
}

async function writeDeckOption(mode) {
  const name = shared("layout");
  if (typeof name !== "string" || !name) return;
  const file = `${appHome()}/settings.json`;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const raw = await readTextFile(file);
      const person = raw ? JSON.parse(raw) : {};
      if (person?.layouts?.[name]?.deck === mode) return;
      const next = { ...person, layouts: { ...(person.layouts ?? {}), [name]: { ...(person.layouts?.[name] ?? {}), deck: mode } } };
      await writeTextFile(file, `${JSON.stringify(next, null, 2)}\n`, raw);
      return;
    } catch {}
  }
}
