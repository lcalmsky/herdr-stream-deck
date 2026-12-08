// Render layer: the deck body box, the vector panel plate and its text, the key plate, then key layers and text.
import { Background, PathBuilder, div, image } from "gpui-kit";
import { h_flex, v_flex } from "gpui-base";
import {
  MINI_PILL, miniRow, PANEL, panelSections, STATUS_COLOR, STATUS_LABEL, STATUS_TEXT, textWidth, wrapName,
} from "./model.js";

export const C = {
  app: "#0A0B1A",
  text: "#FFFFFF",
  muted: "#B8C0CC",
  dim: "#9DB0C4",
  panelText: "#FFFFFF",
  panelMuted: "#A9BBCE",
};

const ART = "mods/stream-deck/art/";
const STATE_ART = { needs: "turn", done: "done", stalled: "stall", working: "work", idle: "rest" };
const TINTED = new Set(["turn", "done", "stall", "work"]);
const CUSTOM_ICON = { app: "custom-app", folder: "custom-folder", url: "custom-link", shortcut: "custom-shortcut" };
const NAV_ICON = { back: "back", prev: "page-prev", next: "page-next" };
const TYPE_LABEL = { app: "App", folder: "Folder", url: "Link", shortcut: "Shortcut" };

const pic = (src, width, height) => image(`${ART}${src}`).w(width).h(height);
const layer = (src, s = 1) => pic(src, 136 * s, 136 * s).absolute().left(0).top(0);
const icon = (name, size) => pic(`icons/${name}.png`, size, size);

const textSize = (value, s) => Math.max(s >= 1 ? 12 : 1, Math.round(value * s));

// SD-PANEL-10: the place line's machine chip is white 14% with 7 px corners.
function machineChip(text, s = 1) {
  return div().flex_none().h(PANEL.placeH * s).px(7 * s).rounded(8 * s).bg("#FFFFFF24").h_flex().items_center()
    .child(div().text_size(textSize(12, s)).font_semibold().text_color(C.panelText).whitespace_nowrap().child(text));
}

const dot = (color, size = 6) => div().w(size).h(size).rounded(size / 2).bg(color);

const textBox = (slot, s) => div().absolute().left(slot.x + 12 * s).top(slot.y + 12 * s)
  .w(slot.w).h(slot.h).overflow_hidden();

function nameLine(text, slots, s) {
  return textBox(slots.name, s).child(div().text_size(textSize(15, s)).font_bold().line_height(px(18, s))
    .text_color(C.text).truncate().child(text));
}

function subLine(text, slots, s) {
  return textBox(slots.sub, s).child(div().text_size(textSize(12, s)).line_height(px(16, s))
    .text_color(C.muted).truncate().child(text));
}

// wrapName measures 15 px glyphs, so a 13 px line gets the width it would have at 15 px.
function titleLines(name, slots, s, maxLines) {
  const slot = slots.title;
  const lines = wrapName(name, (slot.w / s) * 15 / 13, maxLines);
  return textBox(slot, s).child(v_flex().size_full().justify_end().children(lines.map((line) =>
    div().w(slot.w).text_size(textSize(13, s)).font_bold().line_height(px(16, s)).whitespace_nowrap()
      .overflow_hidden().text_color(C.text).child(line))));
}

function sessionText(cell, slots, s) {
  return [titleLines(cell.name, slots, s, 2)];
}

function folderText(cell, slots, s) {
  return [titleLines(cell.name ?? "", slots, s, 2)];
}

function backText(cell, slots, s) {
  return [nameLine(cell.name ?? "", slots, s), subLine(`${cell.count ?? 0} sessions`, slots, s)];
}

function pageText(cell, next, slots, s) {
  const label = next ? `Page ${cell.page + 1} / ${cell.pages}` : `Page ${cell.page + 1}`;
  return [textBox(slots.name, s).child(div().text_size(textSize(12, s)).line_height(px(16, s))
    .text_color(C.muted).truncate().child(label))];
}

function customText(cell, slots, s) {
  const key = cell.key ?? {};
  return [
    textBox(slots.label, s).child(div().text_size(textSize(12, s)).font_semibold().line_height(px(16, s))
      .text_color(C.muted).truncate().child(TYPE_LABEL[key.type] ?? "")),
    nameLine(key.label ?? "", slots, s),
    subLine(key.target ?? "", slots, s),
  ];
}

function cellText(cell, slots, s) {
  switch (cell?.type) {
    case "folder": return folderText(cell, slots, s);
    case "back": return backText(cell, slots, s);
    case "prev": return pageText(cell, false, slots, s);
    case "next": return pageText(cell, true, slots, s);
    case "custom": return customText(cell, slots, s);
    case "empty": return [];
    default: return sessionText(cell ?? {}, slots, s);
  }
}

function cellIcon(cell) {
  const name = cell?.type === "custom" ? CUSTOM_ICON[cell.key?.type] : NAV_ICON[cell?.type];
  return name ?? null;
}

function character(icons, state, small, s) {
  const top = icons.y + 12 * s;
  const art = pic(`chars/${small ? "sm/" : ""}${state}.png`, icons.size, icons.size).absolute()
    .left(icons.x + 12 * s).top(top);
  return state === "turn" ? art.loop("top", { from: top, to: top - 3, period: 1400 }) : art;
}

// SD-KEY-10: a mini character and its number share one glass pill, and the number always shows.
function miniPill(kind, label, s, m = MINI_PILL) {
  return h_flex().h(m.h * s).items_center().gap(m.gap * s)
    .pl(m.padL * s).pr(m.padR * s).rounded(m.radius * s)
    .bg("#FFFFFF29").border_1().border_color("#FFFFFF38")
    .when(Boolean(kind), (pill) => pill.child(pic(`minis/${kind}.png`, m.icon * s, m.icon * s).flex_none()))
    .when(!kind, (pill) => pill.pl(6 * s))
    .child(div().text_size(textSize(m.text, s)).font_bold().text_color(C.panelText)
      .whitespace_nowrap().child(label));
}

// One pill per kind in the row under the character: shells, subagents, background monitors.
function miniRun(cell, icons, s) {
  const mini = icons.mini;
  return miniRow(cell.backgroundKinds).map((pill) => div().absolute().left(mini.x + pill.x * s + 12 * s)
    .top(mini.y + 12 * s).w(pill.w * s).h(pill.m.h * s).child(miniPill(pill.kind, pill.label, s, pill.m)));
}

// SD-KEY-10: the folder's session count sits to the right of the character, on its center line.
function countPill(cell, icons, s) {
  const label = `×${cell.list?.length ?? 0}`;
  const width = textWidth(label) * 13 / 12 + 16;
  return div().absolute().left(icons.count.x + 12 * s).top(icons.count.y + 12 * s)
    .w(width * s).h(icons.count.h * s).h_flex().items_center().justify_center()
    .rounded(8 * s).bg("#FFFFFF29").border_1().border_color("#FFFFFF38")
    .child(div().text_size(textSize(13, s)).font_bold().text_color(C.panelText).whitespace_nowrap().child(label));
}

function keyGroup(cell, rect, index, cursor, pressed, geometry, onActivate, s) {
  const slots = geometry.keyText;
  const icons = geometry.keyIcon;
  const keyed = cell?.type === "key" || cell?.type === "folder";
  const state = keyed ? STATE_ART[cell.status ?? "idle"] ?? "rest" : null;
  const group = div().absolute().left(rect.x - 12 * s).top(rect.y - 12 * s + (pressed ? 2 * s : 0))
    .w(136 * s).h(136 * s).id(`stream-deck-key-${index}`).transition("top", { duration: 100 });

  if (cell?.type === "empty") {
    group.child(layer("key/hole.png", s));
  } else {
    if (cell?.type === "folder") group.child(layer(`key/stack-${state}.png`, s));
    group.child(layer("key/base.png", s).opacity(state === "rest" ? 0.82 : 1));

    if (TINTED.has(state)) {
      const tint = layer(`key/tint-${state}.png`, s).id(`stream-deck-key-${index}-tint`);
      group.child(state === "turn" ? tint.loop("opacity", { from: 0.45, to: 1, period: 1400 }) : tint.opacity(1));
    }

    const name = cellIcon(cell);
    if (name) {
      group.child(icon(name, icons.size).absolute().left(icons.x + 12 * s).top(icons.y + 12 * s));
    } else if (keyed) {
      group.child(character(icons, state, geometry.key < 96, s));
      if (state === "work") {
        // Herdr's motion properties cannot rotate an image, so the gear pulses instead of turning.
        group.child(pic("chars/gear.png", icons.gear.size, icons.gear.size).absolute()
          .left(icons.gear.x + 12 * s).top(icons.gear.y + 12 * s)
          .loop("opacity", { from: 0.35, to: 1, period: 1200 }));
      }
      if (state === "rest") {
        group.child(pic("chars/z.png", icons.size, icons.size).absolute().left(icons.x + 12 * s).top(icons.y + 12 * s)
          .loop("opacity", { from: 0.2, to: 1, period: 1600 }));
      }
      if (cell.type === "folder") group.child(countPill(cell, icons, s));
      if (cell.type === "key" && (cell.background ?? 0) > 0) {
        for (const node of miniRun(cell, icons, s)) group.child(node);
      }
    }
  }

  for (const node of cellText(cell, slots, s)) group.child(node);

  if (cell?.type !== "empty") {
    group.child(layer("key/pressed.png", s).id(`stream-deck-key-${index}-pressed`)
      .opacity(pressed ? 1 : 0).transition("opacity", { duration: 100 }));
  }
  // The cursor is the cap's own rim (112 px cap, radius 12, at 12 in the 136 canvas), not a ring outside it.
  group.child(div().absolute().left(12 * s).top(12 * s).w(112 * s).h(112 * s).rounded(12 * s)
    .border(3 * s).border_color("#FFFFFF").id(`stream-deck-key-${index}-cursor`)
    .opacity(cursor === index ? 1 : 0).transition("opacity", { duration: 120 }));

  group.child(div().absolute().left(12 * s).top(12 * s).w(112 * s).h(112 * s)
    .id(`stream-deck-cell-${index}`)
    .on_click((_event, cx) => onActivate(index, cx)));
  return group;
}

const LINK_DOT = { branch: "#F05033", pr: "#A371F7", jira: "#2684FF", slack: "#E01E5A", page: "#9AA7B5" };

const px = (value, s = 1) => `${Math.round(value * s * 100) / 100}px`;

// SD-COLOR-10: one flat panel plate (#0E1229) with a single border color and no top light line.
export function panelPlate(rect, s = 1) {
  const { x, y, w, h } = rect;
  return div().id("stream-deck-panel-plate").absolute().left(x).top(y).w(w).h(h)
    .child(div().absolute().left(0).top(0).w(w).h(h).rounded(12 * s).bg("#0E1229")
      .border(Math.max(1, s)).border_color("#2A3050"));
}

const valueLine = (s) => div().h(PANEL.lineH * s).line_height(px(PANEL.lineH, s)).text_size(textSize(PANEL.valueSize, s))
  .text_color(C.panelText).whitespace_nowrap().overflow_hidden();

// SD-PANEL-11: links are 22 px pills with a colored 6 px dot; the rest are plain wrapped lines.
function valueLines(section, s, onOpenLink) {
  if (section.id === "links" && section.rows) {
    return section.rows.map((items, rowIndex) => h_flex().h(PANEL.pillH * s).items_center().gap(6 * s).overflow_hidden()
      .children(items.map((item, index) => {
        const node = h_flex().h(PANEL.pillH * s).items_center().gap(5 * s)
          .px(8 * s).rounded(8 * s).bg("#FFFFFF14").border_1().border_color("#FFFFFF1F")
          .min_w(0)
          .child(dot(LINK_DOT[item.kind] ?? C.panelMuted, 6 * s).flex_none())
          .child(div().min_w(0).text_size(textSize(12, s)).font_semibold().text_color(C.panelText)
            .truncate().child(item.text));
        if (!item.url) return node;
        return node.id(`stream-deck-link-${rowIndex}-${index}`).cursor_pointer()
          .hover((style) => style.bg("#FFFFFF24"))
          .on_click(() => onOpenLink(item.url));
      })));
  }
  return section.lines.map((line) => {
    if (typeof line === "string") return valueLine(s).truncate().child(line);
    const row = valueLine(s).h_flex().gap(4 * s);
    if (line.who) row.child(div().flex_none().text_color(C.panelMuted).child(`${line.who}:`));
    return row.child(div().min_w(0).truncate().child(line.text ?? ""));
  });
}

const HEAD_MUTED = "#FFFFFFC7";

function mutedText(text, s) {
  return div().text_size(textSize(12, s)).line_height(px(PANEL.placeH, s)).text_color(HEAD_MUTED)
    .whitespace_nowrap().child(text);
}

// SD-PANEL-10: character 28, state label, elapsed and the background mini pills on the first line;
// the agent and account sit at the right end.
function statusNode(section, s) {
  const status = section.status ?? "idle";
  const right = [section.agent, section.account ? `Account ${section.account}` : null].filter(Boolean).join(" · ");
  const row = h_flex().h(section.h * s).pt(PANEL.headPadTop * s).items_center().gap(8 * s).overflow_hidden();
  row.child(pic(`chars/sm/${STATE_ART[status] ?? "rest"}.png`, 28 * s, 28 * s).flex_none());
  row.child(div().flex_none().text_size(textSize(13, s)).font_bold().text_color(STATUS_TEXT[status] ?? C.panelText)
    .whitespace_nowrap().child(section.lines[0] ?? ""));
  if (section.elapsed) row.child(mutedText(`· ${section.elapsed}`, s));
  if (section.note) row.child(mutedText(`· ${section.note}`, s));
  for (const [kind, count] of [["shell", section.backgroundKinds?.shells], ["agent", section.backgroundKinds?.agents],
    ["monitor", section.backgroundKinds?.monitors]]) {
    if (count > 0) row.child(miniPill(kind, String(count), s).flex_none());
  }
  row.child(div().flex_1());
  if (right) row.child(div().min_w(0).truncate().text_size(textSize(12, s)).text_color(HEAD_MUTED).child(right));
  return row;
}

function nameNode(section, s) {
  return div().h(section.h * s).pt(PANEL.nameTop * s)
    .child(div().h(PANEL.nameH * s).line_height(px(PANEL.nameH, s)).text_size(textSize(20, s)).font_bold()
      .text_color(C.panelText).truncate().child(section.lines.join(" ")));
}

function placeNode(section, s) {
  const row = h_flex().h(PANEL.placeH * s).items_center().gap(6 * s).overflow_hidden();
  if (section.machine) row.child(machineChip(section.machine, s));
  if (section.space) row.child(div().flex_none().text_size(textSize(12, s)).font_semibold().text_color(C.panelText)
    .whitespace_nowrap().child(section.space));
  if (section.tab) row.child(div().min_w(0).truncate().text_size(textSize(12, s)).text_color("#FFFFFFD1").child(`› ${section.tab}`));
  return div().h(section.h * s).pt(PANEL.placeTop * s).child(row);
}

// SD-PANEL-12: each folder session is a 24 px character, its state and elapsed, and one line of what it asks.
function listNode(section, s) {
  return div().h(section.h * s).pt(section.top * s).children(section.rows.map((row, index) =>
    h_flex().h(PANEL.listRowH * s).items_center().gap(10 * s)
      .when(index > 0, (el) => el.border_t_1().border_color("#FFFFFF14"))
      .child(pic(`chars/sm/${STATE_ART[row.status] ?? "rest"}.png`, 24 * s, 24 * s).flex_none())
      .child(v_flex().flex_1().min_w(0)
        .child(h_flex().items_center().gap(4 * s)
          .child(div().flex_none().text_size(textSize(12, s)).font_bold()
            .text_color(STATUS_TEXT[row.status] ?? C.panelText).child(STATUS_LABEL[row.status] ?? ""))
          .when(Boolean(row.elapsed), (el) => el.child(mutedText(`· ${row.elapsed}`, s))))
        .child(div().min_w(0).truncate().text_size(textSize(14, s)).line_height(px(20, s))
          .text_color(C.panelText).child(row.text)))));
}

function fullNode(section, key, s) {
  if (section.id === "status") return statusNode(section, s);
  if (section.id === "name") return nameNode(section, s);
  if (section.id === "place") return placeNode(section, s);
  return div().h(section.h * s).pt(PANEL.headPadTop * s).line_height(px(PANEL.lineH, s)).text_size(textSize(12, s))
    .text_color(C.panelMuted).truncate().child(section.lines.join(" "));
}

// SD-PANEL-9: a 52 px name column, 10 px gap, then the value column; long values were wrapped by panelSections.
function rowNode(section, s, onOpenLink) {
  return div().h(section.h * s).pt(section.top * s)
    .child(h_flex().items_start().w_full()
      .child(div().flex_none().w(PANEL.labelW * s).h(PANEL.lineH * s).line_height(px(PANEL.lineH, s))
        .text_size(textSize(PANEL.labelSize, s)).font_semibold().text_color(C.panelMuted).child(section.label ?? ""))
      .child(v_flex().ml(PANEL.labelGap * s).flex_1().min_w(0).children(valueLines(section, s, onOpenLink))));
}

const HEAD_IDS = new Set(["status", "name", "place"]);

export function panelLayer(rect, key, now, s = 1, links = {}, onOpenLink = () => {}) {
  // Sit inside the plate's 1 px border so the header gradient does not paint over it.
  const b = Math.max(1, s);
  const x = rect.x + b;
  const y = rect.y + b;
  const w = rect.w - 2 * b;
  const h = rect.h - 2 * b;
  const textW = Math.max(0, w / s - PANEL.headPadX * 2);
  const sections = panelSections(key, Math.max(0, h / s), links, textW);
  const headH = sections.filter((section) => HEAD_IDS.has(section.id)).reduce((sum, section) => sum + section.h, 0);
  const status = key?.status ?? key?.list?.[0]?.status ?? "idle";
  const [topTint, bottomTint] = status === "idle" || !STATUS_COLOR[status]
    ? ["#FFFFFF12", "#FFFFFF05"]
    : [`${STATUS_COLOR[status]}57`, `${STATUS_COLOR[status]}1F`];
  const r = 12 * s - b;
  return div().absolute().left(x).top(y).w(w).h(h).overflow_hidden().rounded(r)
    .id("stream-deck-panel")
    // A div background takes only a color; the gradient is painted as a path like the old plate was.
    // overflow_hidden clips to a rectangle, not the radius, so the path rounds its own top corners.
    .child(window.paint_path(
      PathBuilder.fill().move_to(0, r).arc_to(r, r, 0, false, true, r, 0)
        .line_to(w - r, 0).arc_to(r, r, 0, false, true, w, r)
        .line_to(w, headH * s).line_to(0, headH * s).close().build(),
      Background.linear_gradient(180, Background.stop(topTint, 0), Background.stop(bottomTint, 1)),
    ).absolute().left(0).top(0).w(w).h(headH * s))
    .child(div().absolute().left(0).top(Math.max(0, (headH - PANEL.headBorder) * s)).w(w)
      .h(PANEL.headBorder * s).bg("#FFFFFF1A"))
    .child(v_flex().size_full().px(PANEL.headPadX * s).children(sections.map((section) =>
      (section.kind === "row"
        ? rowNode(section, s, onOpenLink)
        : section.kind === "list" ? listNode(section, s) : fullNode(section, key, s)))));
}

// SD-FLASH-1: a pill floating above the bottom edge of the panel, as wide as its text.
function flashLayer(rect, text, s) {
  const width = Math.min(rect.w, (56 + Math.ceil(textWidth(text) * 14 / 12)) * s);
  return div().absolute().left(rect.x + (rect.w - width) / 2).top(rect.y + rect.h - 54 * s)
    .w(width).h(40 * s).h_flex().items_center().gap(8 * s).pl(8 * s).pr(16 * s).rounded(8 * s)
    .bg("#262C55").border_1().border_color("#FFFFFF33").shadow_lg()
    .child(pic("chars/sm/rest.png", 24 * s, 24 * s).flex_none())
    .child(div().text_size(textSize(14, s)).font_semibold().text_color(C.panelText)
      .whitespace_nowrap().truncate().child(text));
}

// ST-BACK-1: the deck paints no background of its own; the window picture shows around the body.
export function deckSurface({ geometry, cells, cursor, pressed, panelKey, links, flash, now, onActivate, onOpenLink }) {
  const s = geometry.scale ?? 1;
  const root = div().id("stream-deck-surface").size_full().relative().overflow_hidden();
  const body = geometry.body;
  root.child(div().id("stream-deck-body").absolute().left(body.x).top(body.y).w(body.w).h(body.h)
    .rounded(16).bg("#FFFFFF12").border_1().border_color("#FFFFFF29").shadow_lg());
  if (geometry.panelVisible && geometry.panel) {
    root.child(panelPlate(geometry.panel, s));
    if (panelKey) root.child(panelLayer(geometry.panel, panelKey, now, s, links, onOpenLink));
    if (flash) root.child(flashLayer(geometry.panel, flash, s));
  }
  const plate = geometry.plate;
  root.child(pic(plate.img, plate.w, plate.h).absolute().left(plate.x).top(plate.y));
  geometry.keys.forEach((rect, index) => {
    root.child(keyGroup(cells[index] ?? { type: "empty" }, rect, index, cursor, pressed === index, geometry, onActivate, s));
  });
  return root;
}
