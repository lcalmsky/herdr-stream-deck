// ST-PANE-2: the 26 px header on every pane of the stream-deck layout. Left: "ticket · branch"
// instead of the tab name; right: the running command.
import { View, div } from "gpui-kit";
import { h_flex } from "gpui-base";
import { panes, props, spaces } from "herdr";

const KEY_RE = /(?:^|[^A-Za-z0-9])((?:cas|imio|ieis)-\d{1,5})(?![0-9])/i;
const ticketOf = (text) => String(text ?? "").match(KEY_RE)?.[1]?.toUpperCase() ?? null;

const command = (pane) => pane?.program?.name ?? pane?.app ?? null;

/** The left-hand text: the ticket and branch, or nothing when neither is known. */
export function detail(pane) {
  const space = spaces().find((item) => (item.tabs ?? []).some((tab) => tab.id === pane?.tab));
  const tab = space?.tabs?.find((item) => item.id === pane?.tab) ?? null;
  const branch = pane?.branch ?? space?.branch ?? null;
  const ticket = ticketOf(pane?.name) ?? ticketOf(pane?.title)
    ?? ticketOf(tab?.name) ?? ticketOf(space?.name) ?? ticketOf(branch);
  return [ticket, branch].filter(Boolean).join(" · ");
}

export default class StreamDeckPane extends View {
  render() {
    const id = props()?.pane;
    const pane = panes().find((item) => item.pane === id);
    const color = pane?.focused ? "#FFFFFF" : "#B8C0CC";
    return h_flex().id("stream-deck-pane").size_full().items_center().justify_between().gap(12).px(12)
      .bg("#12152A").border_b_1().border_color("#FFFFFF14").overflow_hidden()
      .child(div().min_w(0).truncate().text_size(12).font_semibold().text_color(color).child(detail(pane)))
      .child(div().flex_none().max_w(320).truncate().text_size(12).text_color(color).child(command(pane) ?? ""));
  }
}
