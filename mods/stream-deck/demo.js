// Invented demo data for the preview layout. Every name, path, account and address is fictional
// and English, so a screenshot shows no real work.

const MIN = 60 * 1000;
const now = () => Date.now();
const ago = (minutes) => now() - minutes * MIN;

function session(over) {
  const started = ago(over.age ?? 40);
  const statusUpdated = ago(over.statusAge ?? 4);
  const folder = over.folder ?? over.name;
  const number = over.pr?.number ?? 100 + over.id;
  return {
    t: "s",
    sessionId: `demo-${over.id}`,
    pid: 4000 + over.id,
    cwd: `/home/demo/Projects/${folder}`,
    name: null,
    kind: null,
    status: over.status,
    waitingFor: over.waitingFor ?? null,
    startedAt: started,
    updatedAt: ago(1),
    statusUpdatedAt: statusUpdated,
    location: folder,
    identity: {
      firstPrompt: over.firstPrompt ?? null,
      handoff: over.handoff ?? null,
      round: over.round ?? null,
      thread: over.thread ?? { channel: `build-${folder}`, threadAt: ago(35) },
    },
    customTitle: null,
    lastPrompt: over.you ?? null,
    lastAnswer: over.said ?? null,
    lastSentence: over.said ?? null,
    currentAction: over.action ?? null,
    lastToolName: over.tool ?? null,
    lastToolAt: over.tool ? ago(2) : null,
    lastMeaningfulAt: ago(over.quiet ?? 1),
    pr: over.pr ?? { number, url: `https://github.com/example-org/${folder}/pull/${number}` },
    jira: over.jira ?? `DEMO-${140 + over.id}`,
    branch: over.branch ?? `feat/${folder}`,
    ahead: over.ahead ?? over.id % 3,
    behind: over.behind ?? over.id % 2,
    changes: over.changes ?? (over.id % 5) + 1,
    talk: over.talk ?? [],
    background: over.background ?? { total: 0 },
    completed: over.completed ?? [],
    deadhd: over.deadhd ?? null,
    pages: over.pages ?? [{ url: `file:///tmp/demo/${folder}.html`, label: "Preview" }],
    where: { kind: "herdr-app", terminalId: over.terminal },
    machine: over.machine ?? "studio-mac",
    agent: over.agent ?? "claude",
    account: "studio",
  };
}

/** Raw scan rows: every state, one folder of three, one session with two background helpers. */
export function demoScan() {
  return [
    session({
      id: 1, name: "payments-api", status: "waiting", terminal: "t-demo-1",
      waitingFor: "Claude needs permission to run Bash", statusAge: 2,
      you: "Add retries to the webhook sender.", said: "May I run the integration test suite?",
      handoff: "Harden webhook delivery", firstPrompt: "Add retries to the webhook sender", round: 3,
      action: "Waiting for permission", tool: "Bash",
      branch: "feat/webhook-retries", ahead: 2, behind: 1, changes: 4,
      pr: { number: 118, url: "https://github.com/example-org/payments-api/pull/118" },
      thread: { channel: "payments-platform", threadAt: ago(30) },
      deadhd: { counts: { done: 3, left: 1, now: 1, blocked: 1 }, total: 5 },
      talk: [
        { you: "The webhook sender drops events on a 500.", said: "I will add exponential backoff and a dead-letter queue." },
        { you: "Keep the retry count under five.", said: "The retry limit is four, with jitter on each wait." },
        { you: "Add retries to the webhook sender.", said: "May I run the integration test suite?" },
      ],
    }),
    session({
      id: 2, name: "checkout-ui", status: "idle", terminal: "t-demo-2", statusAge: 6,
      you: "Align the cart summary spacing.", said: "Spacing is now on the 8 px scale.",
      firstPrompt: "Align the cart summary spacing", round: 2,
      action: "Review the cart summary", tool: "Read",
      branch: "feat/cart-spacing", ahead: 0, behind: 0, changes: 2,
      pages: [{ url: "file:///tmp/demo/checkout.html", label: "Preview" }],
      deadhd: { counts: { done: 2, left: 1, now: 0, blocked: 0 }, total: 3 },
      talk: [
        { you: "The cart rows crowd the divider.", said: "I will move the gap to the 8 px scale." },
        { you: "Check the narrow checkout column.", said: "The summary stacks cleanly at 320 px." },
        { you: "Align the cart summary spacing.", said: "Spacing is now on the 8 px scale." },
      ],
    }),
    session({
      id: 3, name: "search-index", status: "busy", terminal: "t-demo-3", machine: "devbox-seoul-2",
      you: "Rebuild the index after the schema change.", said: "Rebuilding 2.4 million documents.",
      action: "Edit src/index/build.ts", tool: "Edit", round: 5,
      background: { total: 2, shells: 1, agents: 1, monitors: 0 },
      thread: { channel: "search-platform", threadAt: ago(30) },
      handoff: "Cut index build time in half",
      branch: "feat/index-rebuild", ahead: 3, behind: 0, changes: 6,
      deadhd: { counts: { done: 4, left: 2, now: 1, blocked: 0 }, total: 7 },
      talk: [
        { you: "The schema change broke the shard map.", said: "I will rebuild the mapping and replay the tail." },
        { you: "Keep the old index readable during the build.", said: "The new index writes to a shadow directory." },
        { you: "Rebuild the index after the schema change.", said: "Rebuilding 2.4 million documents now." },
      ],
    }),
    session({
      id: 4, name: "design-tokens", status: "busy", terminal: "t-demo-4", quiet: 14,
      you: "Clean up the dark tokens.", said: "The contrast pairs now pass.",
      action: "Review token table", tool: "Read", round: 2,
      branch: "chore/dark-tokens", ahead: 1, behind: 2, changes: 3,
      thread: { channel: "design-system", threadAt: ago(50) },
      handoff: "Clean up the dark tokens",
      deadhd: { counts: { done: 5, left: 1, now: 0, blocked: 0 }, total: 6 },
      talk: [
        { you: "Some dark tokens reuse the light aliases.", said: "I will split the alias tables per theme." },
        { you: "Keep the contrast above seven to one.", said: "Every text pair now reaches 7.5 to 1." },
        { you: "Clean up the dark tokens.", said: "The contrast pairs now pass." },
      ],
    }),
    session({
      id: 5, name: "docs-site", status: "idle", terminal: "t-demo-5", statusAge: 32,
      you: "Fix the broken install link.", said: "The link now points to the release page.",
      firstPrompt: "Fix the broken install link", round: 1,
      action: "Check the install page", tool: "Read",
      branch: "fix/install-link", ahead: 0, behind: 1, changes: 1,
      thread: { channel: "docs-review", threadAt: ago(70) },
      handoff: "Fix the install link",
      deadhd: { counts: { done: 1, left: 1, now: 0, blocked: 0 }, total: 2 },
      talk: [
        { you: "The install guide points at an old tag.", said: "I will point it at the latest release page." },
        { you: "Check the other download links too.", said: "The remaining links resolve correctly." },
        { you: "Fix the broken install link.", said: "The link now points to the release page." },
      ],
    }),
    session({
      id: 6, name: "customer-support-chat-worker", status: "busy", terminal: "t-demo-6", machine: "devbox-seoul-2",
      folder: "customer-support-chat-worker", you: "Draft the handoff summary.",
      said: "I am grouping the last five conversations.", action: "Write handoff.md", tool: "Write", round: 1,
      background: { total: 1, shells: 0, agents: 1, monitors: 0 },
      branch: "feat/handoff-summary", ahead: 1, behind: 0, changes: 2,
      thread: { channel: "support-ops", threadAt: ago(25) },
      handoff: "Draft the handoff summary",
      deadhd: { counts: { done: 1, left: 2, now: 1, blocked: 0 }, total: 4 },
      talk: [
        { you: "The overnight queue has five open conversations.", said: "I will group them by product area." },
        { you: "Note which ones need a human reply.", said: "Three need a human reply before noon." },
        { you: "Draft the handoff summary.", said: "I am grouping the last five conversations." },
      ],
    }),
    session({
      id: 7, name: "customer-support-chat-worker", status: "idle", terminal: "t-demo-7",
      folder: "customer-support-chat-worker", statusAge: 9,
      you: "Sort the escalation queue.", said: "Six tickets need a human reply.",
      action: "Read escalation queue", tool: "Read", round: 2,
      branch: "feat/escalation-queue", ahead: 0, behind: 0, changes: 1,
      thread: { channel: "support-ops", threadAt: ago(45) },
      handoff: "Sort the escalation queue",
      deadhd: { counts: { done: 2, left: 1, now: 0, blocked: 0 }, total: 3 },
      talk: [
        { you: "The escalation queue lost its priority order.", said: "I will sort it by age and severity." },
        { you: "Flag anything older than a day.", said: "Four tickets are older than a day." },
        { you: "Sort the escalation queue.", said: "Six tickets need a human reply." },
      ],
    }),
    session({
      id: 8, name: "customer-support-chat-worker", status: "waiting", terminal: "t-demo-8", machine: "devbox-seoul-2",
      folder: "customer-support-chat-worker", statusAge: 1,
      waitingFor: "Claude needs permission to read the log export",
      you: "Summarize yesterday's incidents.", said: "May I read the log export to group the incidents?",
      action: "Waiting for permission", tool: "Read", round: 1,
      branch: "feat/incident-summary", ahead: 2, behind: 1, changes: 1,
      thread: { channel: "support-ops", threadAt: ago(15) },
      handoff: "Summarize yesterday's incidents",
      deadhd: { counts: { done: 1, left: 2, now: 0, blocked: 1 }, total: 4 },
      talk: [
        { you: "Yesterday had four short incidents.", said: "I will pull the matching log windows." },
        { you: "Only group incidents with the same cause.", said: "The export is the missing input for that." },
        { you: "Summarize yesterday's incidents.", said: "May I read the log export to group the incidents?" },
      ],
    }),
    session({
      id: 9, name: "inventory-sync", status: "busy", terminal: "t-demo-9", machine: "devbox-seoul-2",
      you: "Retry the failed warehouse sync.", said: "Replaying 12 events.",
      action: "Run sync replay", tool: "Bash", round: 4,
      background: { total: 3, shells: 2, agents: 0, monitors: 1 },
      branch: "fix/warehouse-sync", ahead: 1, behind: 2, changes: 2,
      thread: { channel: "inventory-ops", threadAt: ago(20) },
      handoff: "Retry the warehouse sync",
      deadhd: { counts: { done: 3, left: 1, now: 1, blocked: 0 }, total: 5 },
      talk: [
        { you: "The warehouse rejected twelve inventory events.", said: "I will replay them in order." },
        { you: "Skip events that already landed.", said: "The replay checks each event id first." },
        { you: "Retry the failed warehouse sync.", said: "Replaying 12 events now." },
      ],
    }),
    session({
      id: 10, name: "auth-service", status: "waiting", terminal: "t-demo-10", statusAge: 3,
      waitingFor: "Claude has a question about the session lifetime",
      you: "Rotate the signing keys.", said: "Should old sessions survive the rotation?",
      action: "Waiting for an answer", tool: "Read", round: 2,
      branch: "feat/key-rotation", ahead: 2, behind: 0, changes: 3,
      thread: { channel: "auth-team", threadAt: ago(40) },
      handoff: "Rotate the signing keys",
      deadhd: { counts: { done: 2, left: 1, now: 0, blocked: 1 }, total: 4 },
      talk: [
        { you: "The signing key rotation needs a plan.", said: "I will add the new key alongside the old one." },
        { you: "Keep the rollback simple.", said: "The old key stays valid for one more day." },
        { you: "Rotate the signing keys.", said: "Should old sessions survive the rotation?" },
      ],
    }),
    session({
      id: 11, name: "billing-worker", status: "idle", terminal: "t-demo-11", statusAge: 12,
      you: "Add a dry-run flag to the invoice job.", said: "The dry run prints the invoice diff.",
      action: "Review the dry-run output", tool: "Read", round: 3,
      branch: "feat/invoice-dry-run", ahead: 0, behind: 1, changes: 1,
      thread: { channel: "billing-team", threadAt: ago(60) },
      handoff: "Add a dry-run flag",
      deadhd: { counts: { done: 3, left: 0, now: 0, blocked: 0 }, total: 3 },
      talk: [
        { you: "The invoice job needs a safe preview.", said: "I will add a dry-run flag that prints the diff." },
        { you: "Cover the flag with a test.", said: "The test compares two sample invoices." },
        { you: "Add a dry-run flag to the invoice job.", said: "The dry run prints the invoice diff." },
      ],
    }),
    session({
      id: 12, name: "analytics-pipeline", status: "idle", terminal: "t-demo-12", statusAge: 26, machine: "devbox-seoul-2",
      you: "Backfill the funnel table.", said: "Backfill finished at 08:40.",
      action: "Verify the backfill", tool: "Bash", round: 2,
      branch: "data/funnel-backfill", ahead: 0, behind: 3, changes: 0,
      thread: { channel: "analytics-eng", threadAt: ago(80) },
      handoff: "Backfill the funnel table",
      deadhd: { counts: { done: 4, left: 0, now: 0, blocked: 0 }, total: 4 },
      talk: [
        { you: "The funnel table is missing last month.", said: "I will backfill from the event archive." },
        { you: "Compare the totals with the dashboard.", said: "The totals match to the last row." },
        { you: "Backfill the funnel table.", said: "Backfill finished at 08:40." },
      ],
    }),
    session({
      id: 13, name: "mobile-app", status: "busy", terminal: "t-demo-13",
      you: "Fix the offline banner.", said: "The banner now hides after reconnect.",
      action: "Edit lib/offline.ts", tool: "Edit", round: 2,
      background: { total: 1, shells: 0, agents: 0, monitors: 1 },
      branch: "fix/offline-banner", ahead: 0, behind: 0, changes: 2,
      thread: { channel: "mobile-release", threadAt: ago(22) },
      handoff: "Fix the offline banner",
      deadhd: { counts: { done: 2, left: 2, now: 1, blocked: 0 }, total: 5 },
      talk: [
        { you: "The offline banner stays after reconnect.", said: "I will tie it to the connection state." },
        { you: "Check the slow reconnect case.", said: "The banner hides after the first successful ping." },
        { you: "Fix the offline banner.", said: "The banner now hides after reconnect." },
      ],
    }),
  ];
}

/** The ack keys that make the two opened results read as idle rather than done. */
export function demoSeen() {
  const seen = new Set();
  for (const raw of demoScan()) {
    if (raw.status !== "idle") continue;
    if (["docs-site", "analytics-pipeline"].includes(String(raw.cwd).split("/").at(-1))) {
      seen.add(`${raw.sessionId}+${Math.floor(raw.statusUpdatedAt / 1000)}`);
    }
  }
  return seen;
}

/** Live-agent stand-ins so the panel shows a place for every scanned session. */
export function demoAgents() {
  return demoScan().map((raw) => ({
    address: raw.where.terminalId,
    space: "space-demo",
    space_name: "Studio",
    tab: "tab-demo",
    tab_name: "Build",
    status: raw.status === "waiting" ? "blocked" : raw.status === "idle" ? "done" : "working",
    since: raw.statusUpdatedAt,
    title: String(raw.cwd).split("/").at(-1),
    program: { name: "Claude Code" },
    machine: raw.machine,
    branch: raw.branch,
    ahead: raw.ahead,
    behind: raw.behind,
    changes: raw.changes,
  }));
}

export const demoPath = { space: "Studio", tab: "Build" };

export const demoCustomKeys = [
  { id: "notes", label: "Notes", type: "app", target: "Notes" },
  { id: "home", label: "Home", type: "folder", target: "/home/demo" },
  { id: "github", label: "GitHub", type: "url", target: "https://github.com" },
  { id: "focus", label: "Focus", type: "shortcut", target: "Start Focus" },
];
