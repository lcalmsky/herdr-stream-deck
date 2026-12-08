// Pure deck model. Scan output and Herdr agents become keys, folders, pages, panel sections and
// geometry; nothing here imports "herdr" or touches the window.

export const STALL_MS = 10 * 60 * 1000;
export const RANK = { needs: 0, done: 1, stalled: 2, working: 3, idle: 4 };
export const GRID = { cols: 3, rows: 5, cells: 15 };
export const STATUS_LABEL = {
  needs: "Needs you",
  done: "Done",
  stalled: "Stalled",
  working: "Working",
  idle: "Idle",
};
export const STATUS_COLOR = {
  needs: "#FFB020",
  done: "#2FD08A",
  stalled: "#FF5A5F",
  working: "#4C9BFF",
  idle: "#B8C0CC",
};
/** SD-COLOR-9 light tints for state label text on dark glass. */
export const STATUS_TEXT = {
  needs: "#FFC04D",
  done: "#3FE09A",
  stalled: "#FF7A7E",
  working: "#7FB0FF",
  idle: "#B8C0CC",
};

const KEY_RE = /(?:^|[^A-Za-z0-9])((?:cas|imio|ieis)-\d{1,5})(?![0-9])/i;
const TERMINAL_ADDRESS_RE = /^t[0-9a-z]{2,4}$/;
const GENERIC = new Set(["git-repo", "workspaces", "orca", "Documents", "Desktop", "Users", "home", "Projects", "tmp", "src"]);
const AGENT_NAMES = { claude: "Claude Code", codex: "Codex", gemini: "Gemini CLI" };
const HERDR_STATUS = { blocked: "needs", done: "done", working: "working", idle: "idle" };

/** One parsed scan: `{sessions, meta}` from scan.sh's JSON lines. */
export function parseScan(output) {
  const sessions = [];
  let meta = null;
  for (const line of String(output ?? "").split("\n")) {
    if (!line.trim()) continue;
    let value;
    try { value = JSON.parse(line); } catch { continue; }
    if (value?.t === "s" && typeof value.sessionId === "string" && value.sessionId) sessions.push(value);
    else if (value?.t === "meta") meta = value;
  }
  return { sessions, meta };
}

export const ticketOf = (text) => String(text ?? "").match(KEY_RE)?.[1]?.toUpperCase() ?? null;

/** True for a URL the deck may hand to the opener: http or https only. */
export function isHttpUrl(value) {
  try {
    const url = new URL(String(value ?? ""));
    return (url.protocol === "http:" || url.protocol === "https:") && Boolean(url.hostname);
  } catch {
    return false;
  }
}

const stripGit = (path) => String(path ?? "").replace(/^\/+/, "").replace(/\.git$/, "").replace(/\/+$/, "");

/** A git remote as https://host/owner/repo, from the scp, ssh:// and https:// forms. */
export function remoteToHttps(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return null;
  const scp = /^(?:[^@/\s]+@)?([^:/\s]+):([^:\s]+)$/.exec(raw);
  if (scp && !raw.includes("://")) return `https://${scp[1]}/${stripGit(scp[2])}`;
  if (raw.startsWith("ssh://")) {
    const ssh = /^ssh:\/\/(?:[^@/]+@)?([^/]+)\/(.+)$/.exec(raw);
    return ssh ? `https://${ssh[1]}/${stripGit(ssh[2])}` : null;
  }
  if (!isHttpUrl(raw)) return null;
  const url = new URL(raw);
  const path = stripGit(url.pathname);
  return path ? `${url.protocol}//${url.host}/${path}` : `${url.protocol}//${url.host}`;
}

/** The ticket's page under the person's Jira base, or null when no usable base is configured. */
export function jiraUrl(base, ticket) {
  if (!ticket || !isHttpUrl(base)) return null;
  return `${String(base).replace(/\/+$/, "")}/${encodeURIComponent(ticket)}`;
}

export function firstSentence(text, max = 90) {
  const flat = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!flat) return null;
  const end = flat.search(/[.!?。](\s|$)/);
  const cut = end >= 0 && end < max ? flat.slice(0, end + 1) : flat;
  return cut.length > max ? `${cut.slice(0, max - 1).trimEnd()}…` : cut;
}

// Advance widths of Pretendard-Bold.ttf at 15 px: hmtx advance / unitsPerEm * 15.
const NAME_W = {
  ' ': 3.46, "!": 4.6, '"': 5.64, "#": 9.36, "$": 9.45, "%": 14.4, "&": 9.73, "'": 2.96,
  "(": 5.84, ")": 5.84, "*": 8.09, "+": 9.8, ",": 4.31, "-": 6.74, ".": 4.23, "/": 5.57,
  "0": 9.9, "1": 7.03, "2": 9.16, "3": 9.58, "4": 9.86, "5": 9.4, "6": 9.64, "7": 8.63,
  "8": 9.65, "9": 9.64, ":": 4.23, ";": 4.23, "<": 9.8, "=": 9.8, ">": 9.8, "?": 8.07,
  "@": 13.11, "A": 10.77, "B": 9.55, "C": 10.85, "D": 10.52, "E": 8.83, "F": 8.44, "G": 10.99,
  "H": 10.8, "I": 3.98, "J": 8.2, "K": 9.95, "L": 8.19, "M": 13.24, "N": 10.63, "O": 11.29,
  "P": 9.35, "Q": 11.31, "R": 9.48, "S": 9.45, "T": 9.64, "U": 10.56, "V": 10.77, "W": 14.99,
  "X": 10.28, "Y": 10.43, "Z": 9.61, "[": 5.84, '\\': 5.57, "]": 5.84, "^": 7.0, "_": 6.84,
  "`": 7.16, "a": 8.36, "b": 9.17, "c": 8.45, "d": 9.17, "e": 8.61, "f": 5.51, "g": 9.13,
  "h": 8.99, "i": 3.85, "j": 3.85, "k": 8.36, "l": 3.85, "m": 13.18, "n": 8.96, "o": 8.85,
  "p": 9.13, "q": 9.13, "r": 5.84, "s": 8.09, "t": 5.55, "u": 8.95, "v": 8.44, "w": 12.29,
  "x": 8.26, "y": 8.44, "z": 8.23, "{": 5.84, "|": 5.33, "}": 5.84, "~": 9.8, "…": 12.7,
};
// Non-ASCII glyphs (Hangul, CJK) use the advance of "가" in the same face.
const NAME_FALLBACK_W = 12.96;
const ELLIPSIS = "…";

/** Width of a 15px bold Pretendard line from the font's own advance widths. */
export function nameWidth(text) {
  let width = 0;
  for (const char of String(text ?? "")) width += NAME_W[char] ?? NAME_FALLBACK_W;
  return width;
}

function fits(text, limit) {
  return nameWidth(text) <= limit;
}

/** Last index just past a `-` or `_` that still fits, or 0 when the line has no such break. */
function breakSpot(text, limit) {
  let best = 0;
  for (let i = 0; i < text.length; i++) {
    if (!fits(text.slice(0, i + 1), limit)) break;
    if (text[i] === "-" || text[i] === "_") best = i + 1;
  }
  return best;
}

function ellipsize(text, limit) {
  if (fits(text, limit)) return text;
  let cut = text;
  while (cut && !fits(`${cut}${ELLIPSIS}`, limit)) cut = cut.slice(0, -1);
  return `${cut.trimEnd()}${ELLIPSIS}`;
}

/**
 * Session name as at most two 15/650 lines for a key of `width` px. A name that fits stays on one
 * line; otherwise it breaks after a `-` or `_`, and the last line gets the ellipsis.
 */
export function wrapName(name, width, maxLines = 2) {
  const text = String(name ?? "").replace(/\s+/g, " ").trim();
  if (!text) return [];
  const limit = Math.max(1, Number(width) || 0);
  const lines = [];
  let rest = text;

  while (rest && lines.length < maxLines) {
    if (fits(rest, limit)) {
      lines.push(rest);
      rest = "";
      break;
    }
    if (lines.length === maxLines - 1) {
      lines.push(ellipsize(rest, limit));
      rest = "";
      break;
    }

    const spot = breakSpot(rest, limit);
    if (spot > 0) {
      lines.push(rest.slice(0, spot).trimEnd());
      rest = rest.slice(spot).trimStart();
      continue;
    }

    let cut = 0;
    let used = 0;
    for (const char of rest) {
      const next = used + (NAME_W[char] ?? NAME_FALLBACK_W);
      if (next > limit) break;
      used = next;
      cut += 1;
    }
    cut = Math.max(1, cut);
    lines.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  return lines;
}

const TEXT_CHAR_W = 6.6;
const TEXT_DIGIT_W = 6.8;

/** Width of a 12/600 line: 6.6 px per glyph, 6.8 px per digit. */
export function textWidth(text) {
  let width = 0;
  for (const char of String(text ?? "")) width += char >= "0" && char <= "9" ? TEXT_DIGIT_W : TEXT_CHAR_W;
  return width;
}

// SD-KEY-10: a mini character and its number share one glass pill, and the number always shows.
export const MINI_PILL = { h: 20, padL: 2, gap: 3, padR: 7, radius: 8, text: 12, icon: 16, space: 6 };
// Three kinds in the normal size run past the cap, so a row that would not fit uses this one.
export const MINI_PILL_TIGHT = { h: 20, padL: 2, gap: 1, padR: 4, radius: 8, text: 12, icon: 14, space: 2 };
export const MINI_ROW_W = 88;
// A pill without a kind is the "+N" fold: text only.
export const miniPillW = (label, m = MINI_PILL, kind = "shell") =>
  m.padL + (kind ? m.icon + m.gap : 4) + textWidth(label) * m.text / 12 + m.padR;

/** SD-KEY-10 pill row under the character: one pill per kind, tight metrics when the normal row overflows the cap,
 * and when even that overflows (large counts) the trailing kinds fold into a "+N" pill so every number still shows. */
export function miniRow(kinds) {
  const pills = [["shell", kinds?.shells], ["agent", kinds?.agents], ["monitor", kinds?.monitors]]
    .filter(([, count]) => count > 0).map(([kind, count]) => ({ kind, label: String(count), count }));
  const rowW = (list, m) => list.reduce((sum, pill) => sum + miniPillW(pill.label, m, pill.kind), 0)
    + Math.max(0, list.length - 1) * m.space;
  const m = rowW(pills, MINI_PILL) <= MINI_ROW_W ? MINI_PILL : MINI_PILL_TIGHT;
  let row = pills;
  for (let keep = pills.length - 1; keep >= 1 && rowW(row, m) > MINI_ROW_W; keep--) {
    const rest = pills.slice(keep).reduce((sum, pill) => sum + pill.count, 0);
    row = [...pills.slice(0, keep), { kind: null, label: `+${rest}`, count: rest }];
  }
  let x = 0;
  return row.map(({ kind, label }) => {
    const w = miniPillW(label, m, kind);
    const out = { kind, label, x, w, m };
    x += w + m.space;
    return out;
  });
}

/** SD-KEY-1 top row metrics shared by the renderer and the fit estimate. */
export const KEY_TOP = { gap: 4, chipGap: 3, chipPadX: 3, chipH: 16 };

/**
 * Top row parts for a key of `width` px. The label and the +N badge stay whole; the elapsed time
 * is the only part that drops when the row cannot hold it.
 */
export function keyTopRow(label, badge, elapsed, width) {
  const labelWidth = textWidth(label);
  const chip = badge ? String(badge) : null;
  const badgeWidth = chip ? textWidth(chip) + 2 * KEY_TOP.chipPadX : 0;
  const base = labelWidth + (chip ? KEY_TOP.gap + badgeWidth : 0);
  const full = base + (elapsed ? (chip ? KEY_TOP.chipGap : KEY_TOP.gap) + textWidth(elapsed) : 0);
  return {
    label,
    badge: chip,
    elapsed: elapsed && full <= width ? elapsed : null,
    labelWidth,
    badgeWidth,
  };
}

const clip = (value, max) => {
  const flat = String(value ?? "").replace(/\s+/g, " ").trim();
  if (!flat) return null;
  return flat.length > max ? `${flat.slice(0, max - 1).trimEnd()}…` : flat;
};

const cleanTitle = (title) => String(title ?? "").replace(/-\d{4}-\d{1,3}$/, "").trim() || null;

function checklistOf(raw) {
  const d = raw?.deadhd;
  if (!d || d.off || !d.counts || !(d.total > 0)) return null;
  return { blocked: d.counts.blocked ?? 0, ask: d.blockedAsk ?? null };
}

export function bucketOf(raw, now) {
  if (raw?.status === "waiting") return "needs";
  if (raw?.status === "busy") {
    const quiet = raw.lastMeaningfulAt && now - raw.lastMeaningfulAt > STALL_MS;
    return !(raw.background?.total > 0) && quiet ? "stalled" : "working";
  }
  // Claude Code writes "shell" once the turn has ended with background shells still running.
  if (raw?.status === "shell") return (checklistOf(raw)?.blocked ?? 0) > 0 ? "needs" : "working";
  if (raw?.status === "idle") return "done";
  return "working";
}

function kindOf(raw) {
  const waiting = typeof raw?.waitingFor === "string" ? raw.waitingFor : "";
  if (/permission|권한|approve/i.test(waiting)) return "permission";
  if (checklistOf(raw)?.blocked) return "confirm";
  return "question";
}

function targetOf(raw, term, now) {
  const bg = raw.background;
  return {
    agent: AGENT_NAMES[raw.agent] ?? raw.agent ?? term?.program?.name ?? null,
    startedAt: raw.startedAt ?? null,
    round: raw.identity?.round ?? null,
    you: clip(raw.lastPrompt, 220),
    agentSaid: clip(raw.lastAnswer || raw.lastSentence, 400),
    action: clip(raw.currentAction, 140),
    tool: raw.lastToolName ? { name: raw.lastToolName, at: raw.lastToolAt ?? null } : null,
    bg: bg?.total ? { shells: bg.shells ?? 0, agents: bg.agents ?? 0, monitors: bg.monitors ?? 0 } : null,
    doneTasks: Array.isArray(raw.completed) ? raw.completed.length : 0,
    pr: raw.pr?.number
      ? { number: raw.pr.number, url: /^https:\/\/github\.com\//.test(raw.pr.url ?? "") ? raw.pr.url : null }
      : null,
  };
}

function talkOf(raw) {
  const turns = Array.isArray(raw.talk)
    ? raw.talk
      .map((turn) => ({ you: clip(turn?.you, 220), said: clip(turn?.said, 400) }))
      .filter((turn) => turn.you || turn.said)
    : [];
  if (turns.length) return turns.slice(-3);
  const you = clip(raw.lastPrompt, 220);
  const said = clip(raw.lastAnswer || raw.lastSentence, 400);
  return you || said ? [{ you, said }] : [];
}

function progressOf(raw) {
  const d = raw?.deadhd;
  if (!d || d.off || !d.counts || !(d.total > 0)) return null;
  return { done: Number(d.counts.done) || 0, total: Number(d.total) };
}

function pagesOf(raw) {
  return (Array.isArray(raw.pages) ? raw.pages : [])
    .map((p) => ({ label: typeof p?.label === "string" ? p.label : null, url: typeof p?.url === "string" ? p.url : null }))
    .filter((p) => p.label || p.url);
}

/**
 * One key per scanned session, then one per Herdr agent that has no scan row. `seen` holds ack
 * keys of results the person already opened; those read as `idle` instead of `done`. `localName`
 * names this computer for terminals that report no machine of their own.
 */
export function buildKeys(scanSessions = [], agents = [], now = Date.now(), seen = new Set(), localName = null) {
  const hasSeen = (ack) => (seen instanceof Set ? seen.has(ack) : Array.isArray(seen) ? seen.includes(ack) : !!(seen && seen[ack]));
  const byTerminal = new Map();
  for (const agent of agents) if (agent?.address) byTerminal.set(agent.address, agent);

  const keys = [];
  const covered = new Set();

  for (const raw of scanSessions) {
    if (!raw || typeof raw.sessionId !== "string") continue;
    const terminalId = raw.where?.terminalId ?? null;
    const term = terminalId ? byTerminal.get(terminalId) ?? null : null;
    if (terminalId) covered.add(terminalId);

    const bucket = bucketOf(raw, now);
    const since = raw.statusUpdatedAt ?? raw.startedAt ?? null;
    const ackKey = `${raw.sessionId}+${since != null ? Math.floor(since / 1000) : "none"}`;
    const status = bucket === "done" && hasSeen(ackKey) ? "idle" : bucket;

    const parts = String(raw.cwd ?? "").split("/").filter(Boolean);
    const leaf = parts.at(-1) ?? null;
    const ticket = ticketOf(leaf) ?? ticketOf(parts.at(-2)) ?? ticketOf(term?.space_name);
    const check = checklistOf(raw);
    const handoffHead = String(raw.identity?.handoff ?? "").split(/\s+[—(]/)[0].trim() || null;
    const title = cleanTitle(raw.customTitle);
    const name = ticket
      || (leaf && !GENERIC.has(leaf) && parts.length > 2 ? leaf : null)
      || handoffHead
      || (title && title !== leaf ? title : null)
      || term?.space_name || leaf || raw.sessionId.slice(0, 8);
    // A background lane terminal is named by its address; the space name groups same-space lanes.
    const bareAddress = TERMINAL_ADDRESS_RE.test(name) ? name : null;
    const laneSpace = bareAddress ? term?.space_name ?? null : null;
    const topic = raw.identity?.handoff || firstSentence(raw.identity?.firstPrompt, 60) || null;

    const target = targetOf(raw, term, now);
    const pages = pagesOf(raw);
    const thread = raw.identity?.thread?.channel
      ? {
        channel: raw.identity.thread.channel,
        threadAt: raw.identity.thread.threadAt ?? null,
        url: isHttpUrl(raw.identity.thread.url) ? raw.identity.thread.url : null,
        permalink: isHttpUrl(raw.identity.thread.permalink) ? raw.identity.thread.permalink : null,
      }
      : null;
    const branch = term?.branch ?? raw.branch ?? null;
    const checklist = progressOf(raw);

    keys.push({
      id: raw.sessionId,
      ackKey,
      status,
      kind: status === "needs" ? kindOf(raw) : null,
      since,
      background: raw.background?.total ?? 0,
      backgroundKinds: {
        shells: raw.background?.shells ?? 0,
        agents: raw.background?.agents ?? 0,
        monitors: raw.background?.monitors ?? 0,
      },
      machine: term?.machine ?? localName ?? null,
      space: term?.space ?? null,
      spaceName: laneSpace ? bareAddress : term?.space_name ?? null,
      tab: term?.tab ?? null,
      tabName: term?.tab_name ?? null,
      terminal: terminalId,
      attach: !terminalId && raw.kind === "bg" ? (typeof raw.name === "string" && raw.name.trim()) || raw.sessionId : null,
      // Names repeat across sessions (an interactive one and a bg one can share it), so attach goes by id.
      attachId: !terminalId && raw.kind === "bg" ? raw.jobId || raw.sessionId || null : null,
      name: laneSpace ?? name,
      topic,
      line: (status === "working" && raw.currentAction) || firstSentence(raw.lastSentence || raw.lastAnswer, 60) || null,
      ask: status === "needs"
        ? firstSentence(check?.ask || raw.lastSentence || raw.lastAnswer || raw.waitingFor || "", 120) || ""
        : "",
      account: raw.account ?? null,
      agent: target.agent,
      startedAt: target.startedAt,
      round: target.round,
      turns: target.round,
      goal: raw.identity?.handoff ?? raw.objective ?? topic,
      you: target.you,
      agentSaid: target.agentSaid,
      action: target.action,
      tool: target.tool,
      doneTasks: target.doneTasks,
      checklist,
      pr: target.pr,
      pages,
      thread,
      branch,
      cwd: raw.cwd
        ? String(raw.cwd).replace(/^\/Users\/[^/]+/, "~").replace(/^\/home\/[^/]+/, "~")
        : null,
      talk: talkOf(raw),
      links: {
        branch,
        ahead: term?.ahead ?? raw.ahead ?? 0,
        behind: term?.behind ?? raw.behind ?? 0,
        changes: term?.changes ?? raw.changes ?? null,
        pr: target.pr,
        jira: raw.jira ?? ticket ?? raw.deadhd?.key ?? null,
        slack: thread,
        pages,
      },
    });
  }

  for (const agent of agents) {
    if (!agent?.address || covered.has(agent.address)) continue;
    const status = HERDR_STATUS[agent.status] ?? "idle";
    const baseName = agent.pane_name || agent.title || agent.program?.name || agent.app || agent.address;
    const bareAddress = TERMINAL_ADDRESS_RE.test(baseName) ? baseName : null;
    const laneSpace = bareAddress ? agent.space_name ?? null : null;
    keys.push({
      id: agent.address,
      ackKey: null,
      status,
      kind: null,
      since: agent.since ?? null,
      background: 0,
      machine: agent.machine ?? localName ?? null,
      space: agent.space ?? null,
      spaceName: laneSpace ? bareAddress : agent.space_name ?? null,
      tab: agent.tab ?? null,
      tabName: agent.tab_name ?? null,
      terminal: agent.address,
      attach: null,
      attachId: null,
      name: laneSpace ?? baseName,
      topic: agent.title ?? null,
      line: agent.title ?? null,
      ask: "",
      account: null,
      agent: agent.program?.name ?? agent.app ?? null,
      startedAt: null,
      round: null,
      turns: null,
      goal: null,
      you: null,
      agentSaid: null,
      action: null,
      tool: null,
      doneTasks: 0,
      checklist: null,
      pr: null,
      pages: [],
      thread: null,
      branch: agent.branch ?? null,
      cwd: agent.cwd ?? null,
      talk: [],
      links: {
        branch: agent.branch ?? null,
        ahead: agent.ahead ?? 0,
        behind: agent.behind ?? 0,
        changes: agent.changes ?? null,
      },
    });
  }

  return keys.sort((a, b) => RANK[a.status] - RANK[b.status]
    || (b.since ?? 0) - (a.since ?? 0)
    || (a.id < b.id ? -1 : 1));
}

export function loudest(list) {
  return (list ?? []).reduce((status, key) => (RANK[key.status] < RANK[status] ? key.status : status), "idle");
}

const byRankThenRecency = (a, b) => RANK[a.status] - RANK[b.status] || (b.since ?? 0) - (a.since ?? 0);

/** Same-named sessions fold into one folder; items sort by urgency, then recency. */
export function groupKeys(keys = []) {
  const groups = new Map();
  for (const key of keys) {
    const name = key.name || key.id;
    if (!groups.has(name)) groups.set(name, []);
    groups.get(name).push(key);
  }
  const items = [];
  for (const [name, list] of groups) {
    const sorted = [...list].sort(byRankThenRecency);
    if (sorted.length > 1) {
      items.push({
        type: "folder",
        id: `folder:${name}`,
        name,
        list: sorted,
        status: loudest(sorted),
        since: Math.max(...sorted.map((key) => key.since ?? 0)),
      });
    } else {
      items.push({ ...sorted[0], type: "key" });
    }
  }
  return items.sort((a, b) => RANK[a.status] - RANK[b.status]
    || (b.since ?? 0) - (a.since ?? 0)
    || (String(a.name) < String(b.name) ? -1 : 1));
}

/** The open folder rebuilt from the current keys: same group name rule and order as groupKeys. */
export function liveFolder(keys = [], openFolder = null) {
  if (!openFolder) return null;
  const list = keys
    .filter((key) => (key.name || key.id) === openFolder.name)
    .sort(byRankThenRecency);
  return {
    type: "folder",
    id: openFolder.id ?? `folder:${openFolder.name}`,
    name: openFolder.name,
    list,
    status: list.length ? loudest(list) : (openFolder.status ?? "idle"),
    since: Math.max(...list.map((key) => key.since ?? 0), 0),
  };
}

/** A cell's identity across rescans; null for an empty cell. */
export function cellIdentity(cell) {
  if (!cell || cell.type === "empty") return null;
  if (cell.type === "custom") return `custom:${cell.key?.id}`;
  if (cell.type === "prev" || cell.type === "next") return `${cell.type}:${cell.page}`;
  if (cell.type === "back") return "back";
  return `${cell.type}:${cell.id}`;
}

/** The cursor index after a rescan: the cell it was on, wherever that cell moved on the page. */
export function followCursor(beforeCells = [], afterCells = [], cursor = 0) {
  const id = cellIdentity(beforeCells[cursor]);
  if (id === null) return cursor;
  const index = afterCells.findIndex((cell) => cellIdentity(cell) === id);
  return index >= 0 ? index : cursor;
}

/**
 * Exactly 15 cells. SD-KEY-5: overflowing pages end in a next cell and pages after the first start
 * with a prev cell, so the first page holds 14 entries and later pages 13 or 14.
 */
export function pageItems(items = [], customKeys = [], page = 0, openFolder = null) {
  const SLOTS = GRID.cells;
  const list = openFolder ? (openFolder.list ?? []) : (items ?? []);
  const custom = openFolder ? [] : (customKeys ?? []);
  const entries = openFolder
    ? list.map((key) => ({ ...key, type: "key" }))
    : [...list, ...custom.map((key) => ({ type: "custom", key }))];

  const back = openFolder ? 1 : 0;
  const firstCap = SLOTS - back - 1;
  const middleCap = SLOTS - back - 2;
  const lastCap = SLOTS - back - 1;
  const singleCap = SLOTS - back;

  const paging = entries.length > singleCap;
  const pages = paging
    ? 2 + Math.max(0, Math.ceil((entries.length - firstCap - lastCap) / middleCap))
    : 1;
  const current = Math.min(Math.max(0, Math.floor(Number(page)) || 0), pages - 1);

  const cells = Array.from({ length: SLOTS }, () => ({ type: "empty" }));
  if (openFolder) cells[0] = { type: "back", name: openFolder.name ?? "", count: list.length };
  const hasPrev = paging && current > 0;
  const hasNext = paging && current < pages - 1;
  if (hasPrev) cells[back] = { type: "prev", page: current - 1 };
  if (hasNext) cells[SLOTS - 1] = { type: "next", page: current + 1, pages };

  const from = current === 0 ? 0 : firstCap + (current - 1) * middleCap;
  const capacity = current === 0
    ? (paging ? firstCap : singleCap)
    : current === pages - 1 ? lastCap : middleCap;
  const to = Math.min(entries.length, from + capacity);

  let slot = 0;
  for (let i = 0; i < SLOTS && from + slot < to; i++) {
    if (cells[i].type !== "empty") continue;
    cells[i] = entries[from + slot++];
  }
  return { cells, page: current, pages };
}

export const HISTORY_MAX = 50;

/** Records a visit: drops the forward entries, appends, caps at HISTORY_MAX. Same terminal twice in a row is one visit. */
export function visitHistory(history, terminal) {
  if (!terminal || history.list[history.at] === terminal) return history;
  let list = [...history.list.slice(0, history.at + 1), terminal];
  if (list.length > HISTORY_MAX) list = list.slice(list.length - HISTORY_MAX);
  return { list, at: list.length - 1 };
}

/** Steps back (-1) or forward (+1), skipping terminals that are no longer alive and the current one. */
export function stepHistory(history, delta, alive) {
  const { list, at } = history;
  for (let index = at + delta; index >= 0 && index < list.length; index += delta) {
    const terminal = list[index];
    if (alive.has(terminal) && terminal !== list[at]) return { history: { list, at: index }, target: terminal };
  }
  return { history, target: null };
}

/** Grid movement for the 3x5 side deck and the 5x3 bottom strip; never leaves the grid. */
export function moveCursor(index, dir, cols = GRID.cols, rows = GRID.rows) {
  const count = Math.max(1, (Number(cols) || 0) * (Number(rows) || 0));
  const at = Math.min(Math.max(0, Math.floor(Number(index)) || 0), count - 1);
  const col = at % cols;
  const row = Math.floor(at / cols);
  if (dir === "left") return col > 0 ? at - 1 : at;
  if (dir === "right") return col < cols - 1 && at + 1 < count ? at + 1 : at;
  if (dir === "up") return row > 0 ? at - cols : at;
  if (dir === "down") return row < rows - 1 && at + cols < count ? at + cols : at;
  return at;
}

/**
 * Keys the Space and Shift-Space jumps cycle through: `turn` is every session waiting for the
 * person, `unread` every finished result they have not opened (an opened one is already `idle`).
 */
export function jumpTargets(keys = [], kind = "turn") {
  const status = kind === "unread" ? "done" : "needs";
  return (keys ?? []).filter((key) => key?.status === status && key.terminal);
}

/** The next key after `cursor` in `list`, wrapping, or the first key when the cursor is gone. */
export function nextJump(list = [], cursor = null) {
  if (!list.length) return null;
  const at = list.findIndex((key) => (key?.id ?? key) === cursor);
  return list[at < 0 ? 0 : (at + 1) % list.length];
}

/** The cell that shows key `id` on a page: its own key cell, or the folder that holds it; -1 when absent. */
export function locateKey(cells = [], id = null) {
  if (id === null || id === undefined) return -1;
  return (cells ?? []).findIndex((cell) =>
    (cell?.type === "key" && cell.id === id) ||
    (cell?.type === "folder" && (cell.list ?? []).some((key) => key?.id === id)));
}

/** The anchor of the session shown in `terminal`; findCell also matches it inside a folder. Null when no key shows it. */
export function focusAnchor(keys = [], terminal = null) {
  if (!terminal) return null;
  const key = (keys ?? []).find((item) => item?.terminal === terminal);
  return key ? `key:${key.id}` : null;
}

/**
 * Where the cell with identity `id` sits now, as { page, index }, or null. A key also matches the
 * folder that holds it, and keys and folders are looked for on every page, the current one first.
 */
export function findCell(cellsOf, pages = 1, page = 0, id = null) {
  if (!id) return null;
  const isKey = id.startsWith("key:");
  const crossPage = isKey || id.startsWith("folder:");
  const match = (cells) => (isKey
    ? locateKey(cells, id.slice("key:".length))
    : (cells ?? []).findIndex((cell) => cellIdentity(cell) === id));
  const order = [page, ...(crossPage ? Array.from({ length: pages }, (_, p) => p).filter((p) => p !== page) : [])];
  for (const p of order) {
    const index = match(cellsOf(p));
    if (index >= 0) return { page: p, index };
  }
  return null;
}

/** settings.json with only font_size changed: +/- one px inside 9..28, or the key removed. */
export const TERM_FONT = 14, TERM_FONT_MIN = 9, TERM_FONT_MAX = 28;

export function nextSettings(person, command, shown = TERM_FONT) {
  const next = { ...(person ?? {}) };
  if (command === "font_reset") {
    delete next.font_size;
    return next;
  }
  const step = command === "font_in" ? 1 : command === "font_out" ? -1 : 0;
  if (!step) return null;
  const now = Number(next.font_size ?? shown) || TERM_FONT;
  next.font_size = Math.max(TERM_FONT_MIN, Math.min(TERM_FONT_MAX, Math.round(now) + step));
  return next;
}

export function elapsedText(since, now = Date.now()) {
  if (since == null) return "";
  const seconds = Math.max(0, Math.floor((now - Number(since)) / 1000));
  if (!Number.isFinite(seconds)) return "";
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h`;
  return `${Math.floor(seconds / 86400)}d`;
}

/** Panel layout: panelSections sizes every section, ui.js renders each with these exact metrics. */
export const PANEL = {
  lineH: 20,
  // Header block (SD-PANEL-10): the first line is as tall as its 28 px character; the bottom
  // padding and the 1 px rule sit on whichever head section comes last.
  statusH: 28,
  headPadTop: 12,
  headPadX: 16,
  headPadBottom: 10,
  headBorder: 1,
  nameH: 26,
  nameTop: 6,
  placeH: 16,
  placeTop: 4,
  // Folder panel list (SD-PANEL-12): one 24 px character and two text lines per session.
  listRowH: 50,
  pillH: 22,
  labelW: 52,
  labelGap: 10,
  rowGap: 8,
  firstRowTop: 12,
  valueSize: 14,
  labelSize: 12,
};

/** Wraps `text` into lines of at most `width` px of `size` px text. */
export function wrapText(text, width, size = PANEL.valueSize, maxLines = 3) {
  const limit = Math.max(0, Number(width) || 0) * 12 / (Number(size) || PANEL.valueSize);
  const flat = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!flat) return [];

  const lines = [];
  let line = "";
  for (const word of flat.split(" ")) {
    let rest = word;
    while (rest) {
      const joined = line ? `${line} ${rest}` : rest;
      if (textWidth(joined) <= limit) {
        line = joined;
        rest = "";
        break;
      }
      if (line) {
        lines.push(line);
        line = "";
        continue;
      }
      let cut = 0;
      let used = 0;
      for (const char of rest) {
        const next = used + textWidth(char);
        if (next > limit) break;
        used = next;
        cut += 1;
      }
      const chars = [...rest];
      if (cut === 0) {
        lines.push(chars[0]);
        rest = chars.slice(1).join("");
      } else {
        lines.push(chars.slice(0, cut).join(""));
        rest = chars.slice(cut).join("");
      }
    }
  }
  if (line) lines.push(line);

  const cap = Math.max(1, Math.floor(Number(maxLines) || 1));
  if (lines.length <= cap) return lines;
  const kept = lines.slice(0, cap);
  kept[cap - 1] = endEllipsis(kept[cap - 1], limit);
  return kept;
}

function endEllipsis(line, limit) {
  const chars = [...line];
  while (chars.length) {
    const candidate = `${chars.join("").trimEnd()}${ELLIPSIS}`;
    if (textWidth(candidate) <= limit) return candidate;
    chars.pop();
  }
  return ELLIPSIS;
}

/** Keeps the end of `text`, putting the ellipsis in front, for one line of `width` px. */
export function frontEllipsis(text, width, size = PANEL.valueSize) {
  const limit = Math.max(0, Number(width) || 0) * 12 / (Number(size) || PANEL.valueSize);
  const flat = String(text ?? "").replace(/\s+/g, " ").trim();
  if (!flat) return "";
  if (textWidth(flat) <= limit) return flat;

  const chars = [...flat];
  let tail = "";
  for (let i = chars.length - 1; i >= 0; i--) {
    const next = chars[i] + tail;
    if (textWidth(`${ELLIPSIS}${next}`) > limit) break;
    tail = next;
  }
  return `${ELLIPSIS}${tail}`;
}

const PANEL_DROP = ["progress", "talk", "links", "now", "started", "folder", "goal", "ask", "place"];

function fullPanelSection(id, lines, h, extra = {}) {
  const kept = (lines ?? []).filter((line) => typeof line === "string" && line.trim());
  if (!kept.length) return null;
  return { id, kind: "full", lines: kept, h, ...extra };
}

function rowPanelSection(id, label, lines, extra = {}) {
  const kept = (lines ?? []).filter((line) => (typeof line === "string" ? line.trim() : line));
  if (!kept.length) return null;
  return { id, kind: "row", label, lines: kept, top: 0, h: 0, ...extra };
}

const branchPath = (branch) => String(branch ?? "").split("/").map(encodeURIComponent).join("/");

/**
 * Link rows, one array of `{kind, text, url}` per line, so ui.js can color each dot (SD-COLOR-7)
 * and open a row. `context.remote` is the session repo as https; `context.jiraBase` the person's
 * Jira browse base; `context.demo` builds only example.com links.
 */
function linkRows(links = {}, context = {}) {
  const remote = context.remote ?? null;
  const demo = context.demo === true;
  const rows = [];
  if (links.branch) {
    const ahead = links.ahead ? ` ↑${links.ahead}` : "";
    const behind = links.behind ? ` ↓${links.behind}` : "";
    const changes = links.changes ? ` · ${links.changes} changed` : "";
    rows.push([{
      kind: "branch",
      text: `Branch ${links.branch}${ahead}${behind}${changes}`,
      url: remote ? `${remote}/tree/${branchPath(links.branch)}` : null,
    }]);
  }
  const rest = [];
  if (links.pr?.number) {
    const url = demo
      ? (remote ? `${remote}/pull/${links.pr.number}` : null)
      : isHttpUrl(links.pr.url) ? links.pr.url : remote ? `${remote}/pull/${links.pr.number}` : null;
    rest.push({ kind: "pr", text: `PR #${links.pr.number}`, url });
  }
  if (links.jira) rest.push({ kind: "jira", text: `Jira ${links.jira}`, url: jiraUrl(context.jiraBase, links.jira) });
  if (links.slack?.channel) {
    const permalink = links.slack.url ?? links.slack.permalink;
    rest.push({
      kind: "slack",
      text: `Slack #${links.slack.channel}`,
      url: demo ? null : isHttpUrl(permalink) ? permalink : null,
    });
  }
  if (rest.length) rows.push(rest);
  const pages = (links.pages ?? []).filter((page) => page.label || page.url);
  if (pages.length) {
    rows.push(pages.map((page) => ({
      kind: "page",
      text: `Page ${page.label || page.url}`,
      url: demo ? null : isHttpUrl(page.url) ? page.url : null,
    })));
  }
  return rows;
}

// A link pill is its 12/600 text plus a 6 px dot, gaps and padding; pills wrap to the next line
// instead of running past the panel's right edge.
const linkPillW = (item) => textWidth(item.text) + 2 * 8 + 6 + 5 + 2;

function packLinkRows(rows, width) {
  const limit = Math.max(1, Number(width) || 0);
  const out = [];
  for (const row of rows) {
    let line = [];
    let used = 0;
    for (const item of row) {
      const w = linkPillW(item);
      if (line.length && used + 6 + w > limit) {
        out.push(line);
        line = [];
        used = 0;
      }
      used += (line.length ? 6 : 0) + w;
      line.push(item);
    }
    if (line.length) out.push(line);
  }
  return out;
}

function talkPanelLines(key, wrap, limit) {
  const agentName = key.agent ?? "Agent";
  const lines = [];
  for (const turn of key.talk ?? []) {
    const entries = [];
    if (turn?.you) entries.push({ who: "You", text: String(turn.you) });
    if (turn?.said) entries.push({ who: agentName, text: String(turn.said) });
    for (const entry of entries) {
      // Wrapped with the "who: " prefix so the first line leaves room for the name ui.js draws before it.
      const prefix = `${entry.who}: `;
      const wrapped = wrap(`${prefix}${entry.text}`, 3);
      if (wrapped[0]?.startsWith(prefix)) wrapped[0] = wrapped[0].slice(prefix.length);
      for (let i = 0; i < wrapped.length && lines.length < limit; i++) {
        lines.push({ who: i === 0 ? entry.who : null, text: wrapped[i] });
      }
      if (lines.length >= limit) return lines;
    }
  }
  return lines;
}

/**
 * Panel sections for one key. `height` is the whole panel and `width` the text column inside its
 * side padding, both in logical px; height picks the 250/460 tier, a section with no value is
 * dropped whole, and content over the height drops sections in the SD-PANEL-8 order.
 */
export function panelSections(key, height, context = {}, width = 360) {
  if (!key) return [];
  const h = Number(height) || 0;
  const tier = h < 250 ? 1 : h < 460 ? 2 : 3;
  const valueW = Math.max(0, (Number(width) || 0) - PANEL.labelW - PANEL.labelGap);
  const wrap = (text, maxLines) => wrapText(text, valueW, PANEL.valueSize, maxLines);
  const status = key.status ?? null;
  const headTail = PANEL.headPadBottom + PANEL.headBorder;

  // A folder key passes its list here (SD-PANEL-12): the head counts the sessions, and each
  // session below is one character and one question. Only the rows that fit are kept.
  if (key.type === "folder" && Array.isArray(key.list)) {
    const headStatus = {
      id: "status",
      kind: "full",
      status,
      folder: key.list.length,
      elapsed: null,
      background: 0,
      backgroundKinds: null,
      agent: null,
      account: null,
      note: STATUS_LABEL[status] ?? null,
      lines: [`${key.list.length} sessions`],
      h: PANEL.headPadTop + PANEL.statusH,
    };
    const headName = {
      id: "name",
      kind: "full",
      lines: [key.name].filter(Boolean),
      h: PANEL.nameTop + PANEL.nameH + headTail,
    };
    const headH = headStatus.h + headName.h;
    const room = Math.max(0, h - headH - PANEL.firstRowTop);
    const fit = Math.min(key.list.length, Math.floor(room / PANEL.listRowH));
    const rows = key.list.slice(0, fit).map((item) => ({
      status: item.status ?? null,
      elapsed: elapsedText(item.since),
      text: item.ask || item.line || item.agentSaid || item.topic || "",
    }));
    const out = [headStatus, headName];
    if (rows.length) {
      out.push({
        id: "sessions",
        kind: "list",
        top: PANEL.firstRowTop,
        h: PANEL.firstRowTop + rows.length * PANEL.listRowH,
        rows,
      });
    }
    return out;
  }

  const ask = key.ask || key.line || key.agentSaid || "";

  const statusSection = {
    id: "status",
    kind: "full",
    status,
    elapsed: elapsedText(key.since),
    background: Number(key.background) || 0,
    backgroundKinds: key.backgroundKinds ?? null,
    agent: key.agent ?? null,
    account: key.account ?? null,
    note: null,
    lines: [STATUS_LABEL[status] ?? status].filter(Boolean),
    h: PANEL.headPadTop + PANEL.statusH,
  };
  const name = fullPanelSection("name", [key.name], PANEL.nameTop + PANEL.nameH);
  const placeLine = [key.spaceName, key.tabName].filter(Boolean).join(" › ");
  const place = fullPanelSection("place", [placeLine], PANEL.placeTop + PANEL.placeH + headTail, {
    machine: key.machine ?? null,
    space: key.spaceName ?? null,
    tab: key.tabName ?? null,
  });
  // The head's bottom padding and rule belong to its last section: place when there is one, else name.
  if (!place && name) name.h += headTail;

  const askLines = tier === 1
    ? wrap(firstSentence(ask, 120) ?? "", 1)
    : wrap(ask, 4);
  const askSection = rowPanelSection("ask", "Wants", askLines);

  let nowSection = null;
  let linksSection = null;
  if (tier >= 2) {
    nowSection = rowPanelSection("now", "Now", [
      ...wrap(key.action ?? "", 2),
      ...(key.tool?.name ? wrap(`Tool ${key.tool.name}`, 2) : []),
    ]);
    const rows = packLinkRows(linkRows(key.links, context), valueW);
    linksSection = rowPanelSection("links", "Links",
      rows.map((row) => row.map((item) => item.text).join(" · ")), { rows, lineH: PANEL.pillH });
  }

  let talkSection = null;
  let progressSection = null;
  let goalSection = null;
  let folderSection = null;
  let startedSection = null;
  if (tier >= 3) {
    talkSection = rowPanelSection("talk", "Recent", talkPanelLines(key, wrap, 8));
    progressSection = rowPanelSection("progress", "Progress", [
      key.checklist?.total ? `Checklist ${key.checklist.done}/${key.checklist.total}` : null,
      key.background > 0 ? `Background +${key.background}` : null,
      key.doneTasks > 0 && !key.checklist ? `${key.doneTasks} steps done` : null,
    ]);
    goalSection = rowPanelSection("goal", "Goal", wrap(key.goal || key.topic || "", 3));
    folderSection = key.cwd
      ? rowPanelSection("folder", "Folder", [frontEllipsis(key.cwd, valueW, PANEL.valueSize)])
      : null;
    if (key.startedAt != null) {
      const elapsed = elapsedText(key.startedAt);
      const turns = key.turns ?? key.round;
      if (elapsed) {
        startedSection = rowPanelSection("started", "Started",
          [`${elapsed} ago${turns != null ? ` · Turns ${turns}` : ""}`]);
      }
    }
  }

  const kept = [
    statusSection, name, place, askSection, nowSection, linksSection, talkSection,
    progressSection, goalSection, folderSection, startedSection,
  ].filter(Boolean);
  const budget = Math.max(0, h);
  const layout = () => {
    let firstRow = true;
    let total = 0;
    for (const section of kept) {
      if (section.kind === "row") {
        section.top = firstRow ? PANEL.firstRowTop : PANEL.rowGap;
        section.h = section.top + section.lines.length * (section.lineH ?? PANEL.lineH);
        firstRow = false;
      }
      total += section.h;
    }
    return total;
  };

  for (const id of PANEL_DROP) {
    if (layout() <= budget) break;
    const index = kept.findIndex((section) => section.id === id);
    if (index >= 0) kept.splice(index, 1);
  }
  layout();
  if (place && !kept.some((section) => section.id === "place")) {
    (name ?? statusSection).h += headTail;
  }
  return kept;
}

/** Width/height ratio below 1.0 is bottom, above 1.2 side; in between the previous mode stays. */
export function layoutMode(prevMode, width, height) {
  const prev = prevMode === "bottom" ? "bottom" : "side";
  const w = Number(width) || 0;
  const h = Number(height) || 0;
  if (w <= 0 || h <= 0) return prev;
  const ratio = w / h;
  if (ratio < 1.0) return "bottom";
  if (ratio > 1.2) return "side";
  return prev;
}

const KEY_SIZE = 112;
const KEY_GAP = 10;
const PLATE_PAD = 10;
const MIN_PANEL = 120;
// A 300 px bottom strip is the shortest the scroll resize allows: 300 / 432 = 0.694.
const SCALE_MIN = 0.68;
const SCALE_MAX = 1.6;
const clampScale = (value) => Math.min(SCALE_MAX, Math.max(SCALE_MIN, Number(value) || 0));

const KEY_TEXT = {
  label: { x: 12, y: 52, w: 88, h: 16 },
  name: { x: 12, y: 68, w: 88, h: 36 },
  sub: { x: 12, y: 86, w: 88, h: 16 },
  // Session and folder keys: the name sits at the bottom in 13/700, two lines at most.
  title: { x: 12, y: 72, w: 88, h: 32 },
};
// Key art PNGs carry 6 px of transparent padding, so the icon box sits at 6 to put the visible art on the 12 px column the pills and text use.
const KEY_ICON = {
  x: 6,
  y: 6,
  size: 40,
  gear: { x: 32, y: 5, size: 16 },
  mini: { x: 12, y: 46, size: 16, step: 18 },
  count: { x: 52, y: 15, h: 24 },
};

const rect = (x, y, w, h) => ({
  x: Math.round(x),
  y: Math.round(y),
  w: Math.round(Math.max(0, w)),
  h: Math.round(Math.max(0, h)),
});

// SD-LAYOUT-3/5/6: the logical design keeps key 112, gap 10 and plate padding 10 (plate 376 x 620 or
// 620 x 376), and the scale is taken from the plate so it spans the body's inner extent. The body
// sits 8 in from the sides, the strip flush at the top and 8 from its bottom, and the plate and
// panel 8 inside it (SD-LAYOUT-2/8), so the panel and plate share their outer edges on the aligned
// axis. Margins stay in window px.
const BODY_X = 8;
const BODY_Y = 8;
const INNER = 8;
const PANEL_GAP = 12;
const PLATE_LONG = 5 * KEY_SIZE + 4 * KEY_GAP + 2 * PLATE_PAD;
const PLATE_SHORT = 3 * KEY_SIZE + 2 * KEY_GAP + 2 * PLATE_PAD;
const EDGE_X = BODY_X + INNER;
const EDGE_Y = BODY_Y + INNER;

function gridRects(plate, s, cols, rows) {
  const key = KEY_SIZE * s;
  const step = (KEY_SIZE + KEY_GAP) * s;
  const out = [];
  for (let i = 0; i < cols * rows; i++) {
    const row = Math.floor(i / cols);
    const col = i % cols;
    out.push(rect(plate.x + PLATE_PAD * s + col * step, plate.y + PLATE_PAD * s + row * step, key, key));
  }
  return out;
}

const panelText = (panel, s) => rect(panel.x + 16 * s, panel.y + 14 * s, panel.w - 32 * s, panel.h - 28 * s);

function sideFit(width, height) {
  const byWidth = (width - 2 * EDGE_X) / PLATE_SHORT;
  const byHeight = (height - 2 * EDGE_Y) / PLATE_LONG;
  const s = clampScale(Math.min(byWidth, byHeight));
  const plateW = PLATE_SHORT * s;
  const plateH = PLATE_LONG * s;
  const panelH = height - EDGE_Y - plateH - PANEL_GAP - EDGE_Y;
  // The panel only exists when the plate already spans the inner width; otherwise the plate is centered.
  const panelVisible = byWidth <= byHeight && panelH >= MIN_PANEL * s;
  const x = panelVisible ? EDGE_X : (width - plateW) / 2;
  const plate = {
    x,
    y: panelVisible ? height - EDGE_Y - plateH : (height - plateH) / 2,
    w: plateW,
    h: plateH,
  };
  const panel = panelVisible ? { x: EDGE_X, y: EDGE_Y, w: plateW, h: panelH } : null;
  const fillsHeight = height - plateH <= 2 * EDGE_Y + 1;
  const body = panelVisible || fillsHeight
    ? rect(BODY_X, BODY_Y, width - 2 * BODY_X, height - 2 * BODY_Y)
    : rect(BODY_X, plate.y - INNER, width - 2 * BODY_X, plateH + 2 * INNER);
  return { s, plate, panel, panelVisible, body, keys: gridRects(plate, s, 3, 5), img: "side/plate.png" };
}

function stripFit(width, height) {
  // SD-LAYOUT-6/8: the strip body is flush with the top of its block, so the 8 px layout gap is
  // all that stands between the terminal card and the body; its inner padding stays 8.
  const top = INNER;
  const bottom = height - BODY_Y - INNER;
  const byHeight = (bottom - top) / PLATE_SHORT;
  const byWidth = (width - 2 * EDGE_X) / PLATE_LONG;
  const s = clampScale(Math.min(byWidth, byHeight));
  const plateW = PLATE_LONG * s;
  const plateH = PLATE_SHORT * s;
  const panelW = width - EDGE_X - plateW - PANEL_GAP - EDGE_X;
  const panelVisible = byHeight <= byWidth && panelW >= 280 * s;
  const y = byHeight <= byWidth ? top : top + (bottom - top - plateH) / 2;
  const plate = {
    x: panelVisible ? width - EDGE_X - plateW : (width - plateW) / 2,
    y,
    w: plateW,
    h: plateH,
  };
  const panel = panelVisible ? { x: EDGE_X, y, w: panelW, h: plateH } : null;
  const body = rect(BODY_X, 0, width - 2 * BODY_X, height - BODY_Y);
  return { s, plate, panel, panelVisible, body, keys: gridRects(plate, s, 5, 3), img: "strip/plate.png" };
}

const scaleRect = (r, s, ox, oy) => rect(r.x * s + ox, r.y * s + oy, r.w * s, r.h * s);
const scaleText = (r, s, ox, oy) => ({
  ...scaleRect(r, s, ox, oy),
  ...(r.align ? { align: r.align } : {}),
});
const scalePoint = (slot, s) => ({ ...slot, x: slot.x * s, y: slot.y * s, size: slot.size * s });

function fittedGeometry(mode, width, height) {
  const bottom = mode === "bottom";
  const fit = bottom ? stripFit(width, height) : sideFit(width, height);
  const s = fit.s;
  const panel = fit.panel ? rect(fit.panel.x, fit.panel.y, fit.panel.w, fit.panel.h) : null;
  const geometry = {
    mode: bottom ? "bottom" : "side",
    scale: s,
    width,
    height,
    key: KEY_SIZE * s,
    gap: KEY_GAP * s,
    body: fit.body,
    panelVisible: fit.panelVisible,
    panel: panel ? { ...panel, text: panelText(panel, s) } : null,
    plate: { ...rect(fit.plate.x, fit.plate.y, fit.plate.w, fit.plate.h), img: fit.img },
    keys: fit.keys,
    // Key-local slots: ui.js places them inside each key group, so the deck's centering offset stays out.
    keyText: {
      label: scaleText(KEY_TEXT.label, s, 0, 0),
      name: scaleText(KEY_TEXT.name, s, 0, 0),
      sub: scaleText(KEY_TEXT.sub, s, 0, 0),
      title: scaleText(KEY_TEXT.title, s, 0, 0),
    },
    keyIcon: {
      x: KEY_ICON.x * s,
      y: KEY_ICON.y * s,
      size: KEY_ICON.size * s,
      gear: scalePoint(KEY_ICON.gear, s),
      mini: { ...scalePoint(KEY_ICON.mini, s), step: KEY_ICON.mini.step * s },
      count: { x: KEY_ICON.count.x * s, y: KEY_ICON.count.y * s, h: KEY_ICON.count.h * s },
    },
  };
  if (bottom) geometry.leftColumn = fit.panelVisible ? "panel" : "keys";
  return geometry;
}

/** Geometry for the column or strip at `width` x `height` (same as deckScale; kept for callers). */
export function deckGeometry(mode, width, height) {
  return deckScale(mode, width, height);
}

/**
 * Geometry fitted to a live block of `width` x `height`. The scale comes from the plate: the strip's
 * plate spans the inner height and the side plate the inner width, so keys grow with the deck and
 * the panel takes what is left. When the other axis is too short, the plate is centered instead.
 */
export function deckScale(mode, width, height) {
  const w = Math.max(0, Number(width) || 0);
  const h = Math.max(0, Number(height) || 0);
  return fittedGeometry(mode === "bottom" ? "bottom" : "side", w, h);
}

const CUSTOM_ID = /^[A-Za-z0-9_-]{1,32}$/;
const CUSTOM_TYPES = new Set(["app", "folder", "url", "shortcut"]);
const MAX_CUSTOM = 10;
const isAbsolute = (path) => path.startsWith("/") || /^[A-Za-z]:[\\/]/.test(path);

/** Custom keys in agent-deck's `keys.json` shape, with the same allowlist and errors. */
export function parseCustomKeys(text, { home = "/", isDir = () => true } = {}) {
  let data;
  try { data = JSON.parse(text); } catch { return { keys: [], errors: ["invalid JSON"] }; }
  if (!Array.isArray(data?.keys)) return { keys: [], errors: ["keys must be an array"] };

  const keys = [];
  const errors = [];
  const ids = new Set();

  data.keys.forEach((raw, i) => {
    const id = typeof raw?.id === "string" ? raw.id : null;
    const bad = (why) => errors.push(`entry ${i}${id ? ` (${id})` : ""}: ${why}`);
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return bad("not an object");
    if (!id || !CUSTOM_ID.test(id)) return bad("bad id");
    if (ids.has(id)) return bad("duplicate id");
    if (typeof raw.label !== "string" || !raw.label.trim() || [...raw.label].length > 40) return bad("bad label");
    if (!CUSTOM_TYPES.has(raw.type)) return bad("bad type");
    if (typeof raw.target !== "string" || !raw.target.trim() || raw.target.length > 300) return bad("bad target");

    let target = raw.target;
    if (raw.type === "url") {
      let url;
      try { url = new URL(target); } catch { return bad("bad url"); }
      if (url.protocol !== "http:" && url.protocol !== "https:") return bad("url must be http or https");
    } else if (raw.type === "folder") {
      if (target.startsWith("~/")) target = `${home.replace(/\/+$/, "")}/${target.slice(2)}`;
      if (!isAbsolute(target)) return bad("folder must be absolute");
      if (!isDir(target)) return bad("folder does not exist");
    } else if (target.startsWith("-")) {
      return bad("target must not start with -");
    }
    if (raw.icon != null && (typeof raw.icon !== "string" || [...raw.icon].length > 4)) return bad("bad icon");
    if (raw.color != null && (typeof raw.color !== "string" || !/^#[0-9a-fA-F]{6}$/.test(raw.color))) return bad("bad color");

    ids.add(id);
    keys.push({
      id,
      label: raw.label,
      type: raw.type,
      target,
      ...(raw.icon != null ? { icon: raw.icon } : {}),
      ...(raw.color != null ? { color: raw.color } : {}),
    });
  });

  if (keys.length > MAX_CUSTOM) errors.push(`too many keys (${keys.length}); only the first ${MAX_CUSTOM} are used`);
  return { keys: keys.slice(0, MAX_CUSTOM), errors };
}

/** The program and arguments a custom key runs, without a shell. */
export function commandFor(key) {
  switch (key?.type) {
    case "app": return { command: "open", args: ["-a", key.target] };
    case "folder": return { command: "open", args: [key.target] };
    case "url": return { command: "open", args: [key.target] };
    case "shortcut": return { command: "shortcuts", args: ["run", key.target] };
    default: return null;
  }
}
