// The fake terminal of the preview picture: two invented English sessions drawn by a mod, so a
// capture never shows a real terminal. Static: no timers, no state, same panes on every frame.
// Frames copy the stream-deck layout's pane style (ST-PANE-1~3); the right pane is the unfocused one.
import { View, div } from "gpui-kit";

const MONO = "JetBrains Mono";
const LINE_H = 20;
const TEXT = "#E8F0FA";
const DIM = "#A0A8BA";
const PROMPT = "#7FB0FF";
const CARD = "#0B0E1F";
const EDGE = "#FFFFFF1A";
const FOCUS = "#FFFFFF8C";
const HEAD = "#12152A";
const GREEN = "#3FE09A";
const AMBER = "#FFC04D";

const span = (text, color, weight = 0) => div().font_family(MONO)
  .text_size(13).line_height(`${LINE_H}px`).text_color(color)
  .when(weight > 0, (el) => el.font_weight(weight)).child(text);

// Fixed-height rows; the last span takes the rest and clips instead of widening the card.
const row = (parts) => div().flex_none().w_full().h(LINE_H).flex().flex_row().items_center()
  .whitespace_nowrap().overflow_hidden()
  .children(parts.map(([text, color, weight], at) => (at === parts.length - 1
    ? span(text, color, weight).flex_1().min_w(0).truncate()
    : span(text, color, weight).flex_none())));

const header = (title, tag, focused) => div().flex_none().w_full().h(26).flex().flex_row().items_center()
  .justify_between().gap(12).px(12).bg(HEAD).border_b_1().border_color("#FFFFFF14").whitespace_nowrap().overflow_hidden()
  .child(div().min_w(0).truncate().text_size(12).font_semibold().text_color(focused ? "#FFFFFF" : "#B8C0CC").child(title))
  .child(div().flex_none().text_size(12).text_color(focused ? "#FFFFFF" : "#B8C0CC").child(tag));

const spacer = () => div().flex_1().min_h(0);

// The veil is the layout's 0.15: the terminal background drawn over the unfocused pane.
const pane = (head, children, focused) => div().flex_1().min_w(0).h_full().relative().flex().flex_col().overflow_hidden()
  .rounded(12).border(focused ? 2 : 1).border_color(focused ? FOCUS : EDGE).bg(CARD)
  .child(head)
  .child(div().flex_1().min_h(0).flex().flex_col().p(12).overflow_hidden().children(children))
  .when(!focused, (el) => el.child(div().absolute().left(0).top(0).size_full().bg(`${CARD}26`)));

const leftPane = () => pane(header("support-triage", "DEMO-142 · fix/DEMO-142", true), [
  row([["> ", PROMPT], ["group the support incidents by root cause", TEXT]]),
  row([["⏺ ", DIM], ["I'll read the November export before grouping anything.", TEXT]]),
  row([["⏺ ", DIM], ["The first rows show a billing sync, a login loop and a late delivery.", TEXT]]),
  row([["⏺ ", TEXT], ["Read logs/export-2026-11.csv", TEXT]]),
  row([["  ⎿  ", DIM], ["read 1,204 rows", DIM]]),
  spacer(),
  row([["May I read the log export to group the incidents?", TEXT]]),
  row([["[y] yes  [n] no", AMBER]]),
], true);

const rightPane = () => pane(header("payments-api", "npm test", false), [
  row([["✓ ", GREEN], ["charge returns 402 on an expired card", TEXT]]),
  row([["✓ ", GREEN], ["refund rejects a closed charge", TEXT]]),
  row([["✓ ", GREEN], ["webhook retries use backoff", TEXT]]),
  row([["✓ ", GREEN], ["ledger gets one row per settle", TEXT]]),
  row([["! ", AMBER], ["2 fixtures are older than 30 days", AMBER]]),
  row([["✓ ", GREEN], ["retry stops after three attempts", TEXT]]),
  row([["✓ ", GREEN], ["amount is rounded to cents", TEXT]]),
  spacer(),
  row([["42 passed, 0 failed in 3.2s", TEXT, 600]]),
], false);

export default class StreamDeckDemoTerm extends View {
  render() {
    return div().size_full().flex().flex_row().gap(8).overflow_hidden()
      .child(leftPane())
      .child(rightPane());
  }
}
