// The 28 px row at the top of the terminal card: the space name and its tabs as pills, with the
// left 76 px (88 from the window edge) kept clear for the macOS window buttons, which end at 76. It also reports its
// width so the deck can pick the side or bottom shape.
import { View, div, image } from "gpui-kit";
import { h_flex } from "gpui-base";
import { agents, appHome, focused, props, readTextFile, run, setShared, shared, spaces, writeTextFile } from "herdr";
import * as herdrApi from "herdr";

const SIZE_KEY = "stream-deck.size";
const MODE_KEY = "stream-deck.mode";
// Window width beside this bar: the card's 12 px left margin plus the 440 deck column, or both 12 px margins.
const FRAME_SIDE = 12 + 440;
const FRAME_BOTTOM = 24;
const LEFT = 76;
const PILL_H = 22;
const PILL_PAD = 11;
const PILL_GAP = 6;
const TEXT = 13;
const CHAR = 16;
const DEMO_TABS = ["Build", "Review", "Docs", "Release", "Notes", "Ops"];
const DEMO_STATUS = ["working", "blocked", "done", "idle", "working", "idle"];

// ST-TAB-2: Herdr's Status words and the deck's state art.
const BUCKET = { blocked: "needs", done: "done", working: "working", idle: "idle" };
const STATE_ART = { needs: "turn", done: "done", stalled: "stall", working: "work", idle: "rest" };
const STATUS_COLOR = { needs: "#FFB020", done: "#2FD08A", stalled: "#FF5A5F", working: "#4C9BFF", idle: "#B8C0CC" };
const STATUS_TEXT = { needs: "#FFC04D", done: "#3FE09A", stalled: "#FF7A7E", working: "#7FB0FF", idle: "#B8C0CC" };

const isChecking = () => typeof herdrApi.checking === "function" && herdrApi.checking() === true;

// Pretendard at 13 px: about 7.4 px a Latin letter, 13 px a Hangul syllable.
function textW(text) {
  let w = 0;
  for (const ch of String(text)) w += /[ᄀ-ᇿ㄰-㆏가-힯一-鿿]/.test(ch) ? 13 : 7.4;
  return Math.ceil(w);
}

const pillW = (name, hasStatus = false) => textW(name) + 2 * PILL_PAD + 2 + (hasStatus ? CHAR : 0);

// Herdr names an unnamed tab by its position ("2"); the title of the agent running in it says more.
function tabName(tab, i) {
  if (tab.named && tab.name) return tab.name;
  const title = (agents() ?? []).find((agent) => agent.tab === tab.id && agent.title)?.title;
  const clean = String(title ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim();
  return clean || tab.name || String(i + 1);
}

/** Pills that fit in `width` after the label, in tab order, always keeping the current tab, and how
 *  many tabs are left over for the "+N" pill. */
export function fitPills(names, width, current = -1, statuses = []) {
  const order = current >= 0 ? [current, ...names.map((_, i) => i).filter((i) => i !== current)] : names.map((_, i) => i);
  const shown = [];
  let used = 0;
  for (let k = 0; k < order.length; k++) {
    const w = pillW(names[order[k]], Boolean(statuses[order[k]])) + (shown.length ? PILL_GAP : 0);
    const rest = order.length - k - 1;
    const more = rest > 0 ? PILL_GAP + pillW(`+${rest}`) : 0;
    if (used + w + more > width) break;
    shown.push(order[k]);
    used += w;
  }
  shown.sort((a, b) => a - b);
  return { shown, more: names.length - shown.length };
}

function deckMode() {
  const option = typeof herdrApi.layoutOptions === "function" ? herdrApi.layoutOptions()?.deck : null;
  if (option === "side" || option === "bottom") return option;
  return shared(MODE_KEY) === "bottom" ? "bottom" : "side";
}

// Same write as the deck mod's: the layout's `deck` option lives in settings.json under layouts.<shown layout>.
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

export default class StreamDeckPath extends View {
  init(_props, cx) {
    this.opts = props() ?? {};
    this.demo = this.opts.demo === true;
    this.width = 0;
  }

  place() {
    if (this.demo) {
      return {
        space: "Studio",
        tabs: DEMO_TABS.map((name, i) => ({ id: `demo-${i}`, name, status: DEMO_STATUS[i] ?? null })),
        current: "demo-0",
      };
    }
    const here = focused();
    const space = spaces().find((item) => item.id === here?.space);
    return {
      space: space?.name ?? "Herdr",
      tabs: (space?.tabs ?? []).map((tab, i) => ({ id: tab.id, name: tabName(tab, i), status: tab.status ?? null })),
      current: here?.tab ?? null,
    };
  }

  report(width) {
    if (isChecking() || !width) return;
    const size = { ...(shared(SIZE_KEY) ?? {}) };
    if (size.pathW === width) return;
    size.pathW = width;
    setShared(SIZE_KEY, size);
    this.decide();
  }

  decide() {
    if (isChecking()) return;
    const size = shared(SIZE_KEY) ?? {};
    const mode = deckMode();
    if (!size.probeH || !size.pathW) return;
    const ratio = (size.pathW + (mode === "side" ? FRAME_SIDE : FRAME_BOTTOM)) / size.probeH;
    const next = ratio < 1.0 ? "bottom" : ratio > 1.2 ? "side" : mode;
    if (next === mode || this.modeWrite === next) return;
    this.modeWrite = next;
    setShared(MODE_KEY, next);
    writeDeckOption(next).finally(() => { this.modeWrite = null; });
  }

  pill(tab, current) {
    const on = tab.id === current;
    // ST-TAB-2: a tab with a session takes its loudest state's color and character; an empty tab keeps the old look.
    const bucket = BUCKET[tab.status] ?? null;
    const bg = bucket ? `${STATUS_COLOR[bucket]}${on ? "42" : "29"}` : (on ? "#FFFFFF29" : "#0A0B1AB3");
    const border = bucket ? `${STATUS_TEXT[bucket]}${on ? "B3" : "59"}` : (on ? "#FFFFFF80" : "#FFFFFF1A");
    const color = bucket ? (on ? "#FFFFFF" : STATUS_TEXT[bucket]) : (on ? "#FFFFFF" : "#B8C0CC");
    const node = div().id(`stream-deck-path-tab-${tab.id}`).flex_none().h(PILL_H).px(PILL_PAD).rounded(8)
      .h_flex().items_center().gap(5).border_1().bg(bg).border_color(border)
      .when(bucket, (el) => el.child(image(`mods/stream-deck/art/chars/sm/${STATE_ART[bucket]}.png`)
        .w(CHAR).h(CHAR).ml(-5)))
      .child(div().text_size(TEXT).whitespace_nowrap().text_color(color)
        .when(on, (el) => el.font_semibold()).child(tab.name))
      // The bar is a window_drag block; a press that is not stopped starts a window drag.
      .on_mouse_down("left", (_event, cx) => cx.stop_propagation());
    if (this.demo || on) return node;
    return node.cursor_pointer().hover((style) => style.bg("#FFFFFF1A"))
      .on_click(() => run("tab.select", { id: tab.id }));
  }

  render(cx) {
    const { space, tabs, current } = this.place();
    const label = space;
    const room = Math.max(0, this.width - LEFT - textW(label) - 8 - 12);
    const { shown, more } = fitPills(tabs.map((tab) => tab.name), room,
      tabs.findIndex((tab) => tab.id === current), tabs.map((tab) => tab.status));
    const row = h_flex().id("stream-deck-path").size_full().items_center().gap(PILL_GAP).overflow_hidden()
      .child(div().flex_none().w(LEFT - PILL_GAP).h_full())
      .child(div().flex_none().mr(8 - PILL_GAP).text_size(TEXT).whitespace_nowrap().text_color("#B8C0CC").child(label))
      .children(shown.map((i) => this.pill(tabs[i], current)));
    if (more > 0) {
      row.child(div().id("stream-deck-path-more").flex_none().h(PILL_H).px(PILL_PAD).rounded(8).h_flex().items_center()
        .border_1().bg("#0A0B1AB3").border_color("#FFFFFF1A")
        .child(div().text_size(TEXT).text_color("#B8C0CC").child(`+${more}`)));
    }
    return row.on_size_change((size, context) => {
      const width = Math.round(size.width);
      this.width = width;
      this.report(width);
      context.notify();
    });
  }
}
