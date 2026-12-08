# Stream Deck

A Herdr layout for watching agent sessions as a physical stream-deck keypad. One window picture
fills the frame and two glass cards float on it: on the left, a 28 px path bar above the terminal
card; on the right, a 440 px deck of fifteen square keys and, when the block has room, a detail
panel above them. Each key is a live Claude Code, Codex or Gemini session, drawn and tinted by what
it needs; your own app, folder, URL and shortcut keys follow the sessions. When the window is taller
than it is wide the deck becomes a 432 px strip below the terminals and the window picture swaps for
a portrait one.

![Stream Deck](preview.png)

## What you see

The root is one row with no titlebar, traffic lights at [24, 14], terminal padding [12, 12], a
non-draggable root boundary (`resizable: false`), and a cover-fit window picture:
`back/land.png` for the side deck, `back/port.png` for the bottom strip. The UI font is
Pretendard; the terminal font is JetBrains Mono. Inside the blocks, key names are Pretendard Bold,
the panel's name line 20 px, row values 14 px, row labels 12 px.

The palette: window picture behind everything, glass `#FFFFFF12` with a 1 px `#FFFFFF29` edge,
panel `#0E1229` with a 1 px `#2A3050` edge, terminal `#0B0E1F`, pane edge `#FFFFFF1A`, pane focus
`#FFFFFF8C`, pane header `#12152A`, path text `#B8C0CC`, panel label `#A9BBCE`. State colours:
Needs you `#FFB020`, Done `#2FD08A`, Stalled `#FF5A5F`, Working `#4C9BFF`, Idle `#B8C0CC`; their
label tints `#FFC04D`, `#3FE09A`, `#FF7A7E`, `#7FB0FF`, `#B8C0CC`.

- **Terminal card** (left of the deck, 8 px from the window's left edge and 8 px from the top,
  radius 16, `#FFFFFF12`, 1 px `#FFFFFF29`, `shadow lg`, 8 px bottom gap). The deck surface paints
  no background of its own, so the window picture shows around the card and the glass body.
  - **Path bar** (28 px, drags the window). The first 76 px are empty (88 px from the window edge)
    for the window buttons. Then the active space name in 13 px `#B8C0CC`, then one 22 px pill per
    tab. A pill is 11 px padded each side, radius 8, 13 px name, a 16 px `chars/sm/<state>.png`
    character before the name while the tab has a live session, and 6 px gaps. A tab with a session
    takes its status colour at alpha `42` when current or `29` otherwise, a border of the label
    tint at `B3` or `59`, and white text when current. An empty tab is `#0A0B1AB3` with a
    `#FFFFFF1A` border (`#FFFFFF29` and `#FFFFFF80` when current) and `#B8C0CC` text. A `+N` pill
    counts the tabs that do not fit; the current tab is always kept.
  - **Panes** (8 px side margins, 8 px gaps). Pane background `#0B0E1F`, radius 12, 1 px
    `#FFFFFF1A` edge, 2 px `#FFFFFF8C` when focused, 0.15 veil over the unfocused panes. Every pane
    has a 26 px header on top, always visible: `#12152A` with a 1 px `#FFFFFF14` bottom rule, 12 px
    padding, 12 px text. The left side is `ticket · branch` (whichever is known); the right side is
    the running program name, at most 320 px wide. Both truncate; the focused pane's text is white,
    the others `#B8C0CC`.
- **Deck body** (side: 440 px wide by default, radius 16, `#FFFFFF12`, 1 px `#FFFFFF29`,
  `shadow lg`). It is 8 px in from the block's sides (so 8 px from the terminal card) and 8 px from its top and bottom when it fills
  the block; a shorter block hugs the plate with the same 8 px inset. The block's width starts at
  440 px and is clamped to 320–700; scrolling over the deck resizes it.
  - **Detail panel** (above the key plate when the plate spans the inner width and the remaining
    height is at least 120 px times the key scale). The plate is `#0E1229` with a 1 px `#2A3050`
    border, radius 12 (the header gradient rounds its own top corners to match), 16 px side padding. Its header is a gradient from the key's state colour at
    alpha `57` to `1F` (white at `12` to `05` for Idle) with a 1 px `#FFFFFF1A` rule beneath it.
  - **Key plate** (376 × 620 logical px: three columns of five 112 px keys, 10 px gaps, 10 px
    padding), drawn scaled to the space from `side/plate.png`; the scale is clamped to 0.68–1.6.
- **Deck strip** (bottom shape: 432 px tall by default, 300–560 after scrolling, body 8 px from
  the block's sides, flush with its top and 8 px from its bottom, five columns of three keys). The plate is 620 × 376
  logical from `strip/plate.png` and sits at the right; the detail panel takes the width left of it
  when that is at least 280 px times the key scale, otherwise the keys centre and the panel is
  hidden.

Each key is a 112 px square glass cap scaled with the deck:

- A session key shows the state character 40 px at (12, 12), or the `chars/sm/` set when a key is
  smaller than 96 px, and the session name at (12, 76), 88 px wide, 13 px bold, up to
  two 16 px lines. A name that does not fit breaks after a `-` or `_`; the last line gets `…`.
- A folder key draws `key/stack-<loudest state>.png` behind the cap, the same character, and a
  `×N` pill at (58, 20), 24 px tall, radius 8, 13 px bold, `#FFFFFF29` with a `#FFFFFF38` border.
- A background-work row sits at (12, 56): one 20 px pill (radius 8, 6 px apart) per kind present, each with a 16 px
  `minis/shell.png`, `minis/agent.png` or `minis/monitor.png` and its count in 12 px bold. When the normal row would pass 100 px (three kinds), every pill switches to a
  tight size: 14 px character, 3 px apart, the count still 12 px. If even that passes 100 px (large
  counts), the trailing kinds fold into one text-only `+N` pill, so the row stays inside the cap and every
  job is still counted.
- A custom key shows a 40 px kind icon (`custom-app`, `custom-folder`, `custom-link`,
  `custom-shortcut`), the kind in 12 px semibold `#B8C0CC` at (12, 56) (`App`, `Folder`, `Link`,
  `Shortcut`), its label at (12, 72) in 15 px bold, and its target at (12, 90) in 12 px `#B8C0CC`.
- A page key shows `page-prev` or `page-next` at (12, 12) and `Page N` or `Page N / M` in 12 px
  `#B8C0CC` at (12, 72). A back key shows `back`, the folder name in 15 px bold and
  `N sessions` in 12 px `#B8C0CC`. An empty cell is `key/hole.png`.
- The cap is `key/base.png` (at 82 % opacity for Idle) with `key/tint-<state>.png` over it for
  Needs you, Done, Stalled and Working. The cursor is the cap's own rim: a 3 px `#FFFFFF` border,
  112 px square with radius 20 at (12, 12) in the 136 px canvas. `key/pressed.png` marks the pressed cell.

The detail panel shows the key under the cursor, a folder's session list, or, when the cursor is
not on a key, the focused session's key, else the first key. Its header has a 28 px state
character, the state label in 13 px bold in the label tint, `· 12m` elapsed and the background pills
on the left, and `Agent · Account name` in 12 px `#FFFFFFC7` on the right. Then the name in 20 px
bold, then a 12 px place line: a machine chip (`#FFFFFF24`, radius 8), the space name, and `› tab`.
Below are labelled rows: a 52 px label column in 12 px semibold `#A9BBCE`, a 10 px gap, and values
in 14 px white on 20 px lines, the first row 12 px down and later rows 8 px apart. The rows are
`Wants`, `Now`, `Links`, `Recent`, `Progress`, `Goal`, `Folder` and `Started`. Link values are
22 px pills (radius 8) with a 6 px dot — branch `#F05033`, PR `#A371F7`, Jira `#2684FF`, Slack `#E01E5A`,
page `#9AA7B5` — and wrap to the next line instead of passing the panel edge.

A folder's panel instead lists its sessions: a header with the loudest state's 28 px character and
`N sessions`, the folder name, then 50 px rows, each a 24 px state character, the state label and
elapsed in 12 px, and one line
of what the session asks in 14 px, separated by 1 px `#FFFFFF14` rules. Only the rows that fit are
kept. A flash message (40 px, `#262C55`, 1 px `#FFFFFF33`, radius 8, 24 px rest character, 14 px
semibold) floats 54 px above the panel's bottom edge.

## How it behaves

**States.** The scan's rows and Herdr's own agents become five states:

| Source | State |
| --- | --- |
| `waiting` | Needs you |
| `busy`, quiet for more than 10 minutes, no background work | Stalled |
| `busy` otherwise | Working |
| `shell` with a blocked checklist step | Needs you |
| `shell` otherwise (the turn ended with background jobs still running) | Working |
| `idle` | Done |
| any other status | Working |
| a Done result whose ack key is in the opened set | Idle |
| a Herdr agent with no scan row: `blocked` / `done` / `working` / `idle` | Needs you / Done / Working / Idle |

Keys sort by state (Needs you, Done, Stalled, Working, Idle), then the most recent `since` first,
then by id. Same-name sessions fold into one folder key that takes the loudest state in that order.
A session named only by its terminal address (for example `t58v`) is renamed to its space's name,
so background lanes in one space fold together.

**Motion.** A Needs you character bobs 3 px every 1400 ms and its tint pulses between 45 % and
100 % opacity every 1400 ms. A Working key shows a 16 px `chars/gear.png` at (38, 11) pulsing
between 35 % and 100 % every 1200 ms (Herdr cannot rotate an image, so the gear does not turn). An
Idle key shows `chars/z.png` pulsing between 20 % and 100 % every 1600 ms. A press moves the key art
down 2 px for 100 ms and lights `key/pressed.png`; the cursor fades in over 120 ms.

**Clicking.** Clicking a session key opens it: the result is marked seen, then `agent.focus` and
`pane.focus` run on its terminal. A background session with no terminal opens a new tab named after
it with `argv: ["claude", "attach", <id>]` in its folder (at most once every 15 s) and flashes
`Opening <name>`; with neither a terminal nor an attach name it flashes `No terminal shows this
session`. Clicking a folder opens it, a back cell closes it, and a page cell turns to that page. A
custom key runs once per 700 ms and then opens an app (`open -a <target>`), a folder or URL
(`open <target>`), or a shortcut (`shortcuts run <target>`). A path pill runs `tab.select` for a
non-current tab; the current pill has no click. Hovering a clickable link pill lifts it to
`#FFFFFF24`, and hovering a non-current path pill lifts it to `#FFFFFF1A`; key cells have no hover
state.

**Detail panel tiers.** The panel's height in logical px picks the tier: under 250 px it shows
only the head — status, name and place — and `Wants`; 250 to 459 px adds `Now` and `Links`; 460 px
and over adds `Recent`, `Progress`, `Goal`, `Folder` and `Started`. A section with no value is
dropped whole. If the kept sections still exceed the height, they are dropped in this order:
`Progress`, `Recent`, `Links`, `Now`, `Started`, `Folder`, `Goal`, `Wants`, then the place line.
The status and name sections are never dropped; when the place line goes, its bottom padding and
rule move to the name line. A folder's panel instead fits as many 50 px session rows as the height
allows.

**Keys.** These are the deck's own keys; `layouts/stream-deck.keys.json` holds the Herdr-level
bindings.

| Key | Action |
| --- | --- |
| `Ctrl-Opt-P` | Give the deck the keyboard, or hand it back to the terminal |
| Arrow keys | Move the cursor on the 3×5 side grid or the 5×3 strip grid; stops at the edge |
| `Enter`, `Return` | Select the cell under the cursor |
| `Space` | Open the next Needs you session, wrapping |
| `Shift-Space` | Open the next unread Done result, wrapping |
| `Esc`, `Backspace` | Leave the open folder, else hand the keyboard back |
| `Page Up`, `[` | Previous page |
| `Page Down`, `]` | Next page |
| `Cmd-=`, `Cmd-+` | One px bigger terminal font |
| `Cmd--` | One px smaller terminal font |
| `Cmd-0` | Remove the terminal `font_size` |
| `Cmd-[`, `Cmd-]` | Walk back or forward through visited terminals |
| Scroll over the deck | Resize the deck: 320–700 px side width, 300–560 px strip height |

Handing the keyboard back focuses the terminal that had it, or the current history entry; with
neither it runs `pane.go` left (side) or up (bottom). The deck follows the terminal focus while it
does not hold the keyboard: every 200 ms the cursor moves to the key of the newly focused terminal.
The visited-terminal history keeps the last 50 terminals; `Cmd-[` and `Cmd-]` skip dead ones and the
current one and run `pane.focus` on the target.

**Pages.** Every page is exactly 15 cells on either grid. Entries over 15 page: the first page
holds 14 entries and ends in a next cell, middle pages hold 13, the last page holds 14 and starts
with a prev cell. A folder view spends its first cell on the back cell, so its pages hold 13, 12
and 13. Custom keys come after the session and folder keys; at most 10 are kept. A page cell's
label names the page it leads to (`Page 2 / 3`) or the page it returns to (`Page 1`).

**Custom keys.** Read once from `~/.config/agent-deck/keys.json`, or the file named by
`$AGENT_DECK_KEYS`, in agent-deck's shape: a `keys` array of `{id, label, type, target, icon?,
color?}`. `id` is 1–32 letters, digits, `_` or `-`; `label` is at most 40 characters; `type` is
`app`, `folder`, `url` or `shortcut`; `target` is at most 300 characters. A URL must be `http` or
`https`; a folder must be absolute (a leading `~/` is expanded) and must exist at load; an app or
shortcut target must not start with `-`; `icon` is at most 4 characters and `color` is `#RRGGBB`.
Invalid entries are dropped. A folder key's press opens the folder with `open`.

**Links.** Only `http` and `https` URLs open, with `open`. Branch and PR link to the session
folder's `origin` remote, read once per folder with `git -C <folder> remote get-url origin` and
converted from the scp, `ssh://` or `https://` form; a PR number from the scan wins, otherwise the
number is appended to the remote. The Jira row needs `JIRA_BASE_URL` or
`~/.config/stream-deck/links.json` with `{"jira": "https://<site>/browse/"}`; with no base it has
no URL and does not open. Slack opens the scan's thread permalink. Page rows open the scan's page
URL when it is `http` or `https`. Demo mode builds links on `https://example.com` only.

**Side or bottom.** The deck switches on the window's own shape. A zero-width probe block reports
the content height, the path bar reports its width, and the deck compares `(path width + 448) /
height` in side mode or `(path width + 16) / height` in bottom mode: below 1.0 it goes bottom,
above 1.2 it goes side, and between the two it keeps what it had. The change is written as the
layout's `deck` option in `settings.json` under `layouts.<shown layout>`; the layout then shows one
copy, hides the other and swaps the window picture.

**Scan.** Every 5 s a side or bottom copy runs `sh <appHome>/mods/stream-deck/scan.sh`; a tick is
skipped while the previous scan still runs. The last parsed sessions stay on screen if a scan
fails. There is no error row on the deck: the scan's error text is kept in memory but never drawn.

## Built from

- `layouts/stream-deck.json`: root `row` (no titlebar, traffic lights [24, 14], theme `stream-deck`
  for both light and dark, `background` `mods/stream-deck/art/back/land.png` cover, terminal padding
  [12, 12], terminal opacity 1, `resizable: false` on the root, `"preview":
  "layouts/stream-deck.png"`, UI font Pretendard, terminal font JetBrains Mono):
  - `probe` block (px 0, `stream-deck` `{role: "probe"}`);
  - `rest` column (weight 1): `upper` row (weight 1) with `lgap` (px 8), `terminals` (weight 1),
    `rgap` (px 8, hidden in side mode) and `side` (px 440, min 320, max 700, `stream-deck`
    `{role: "side"}`), plus `bottom` (px 432, hidden, `stream-deck` `{role: "bottom"}`);
  - `terminals` holds `tgap` (px 8), `card` (weight 1, radius 16, `#FFFFFF12`, 1 px `#FFFFFF29`,
    `shadow lg`) and `cgap` (px 8). The card holds `path` (px 28, `window_drag`,
    `stream-deck-path`), `panes` (`pl`/`pr` px 8, `main` with `tab: "active"` and a pane of gap 8,
    radius 12, `#0B0E1F`, 1 px `#FFFFFF1A`, 2 px `#FFFFFF8C` focus, veil 0.15, `lone: true`,
    `focus_lone: false`, header `stream-deck-pane` 26 px on top, always visible) and `cb` (px 8).
  - The `deck` option is a choice `side`/`bottom` (default `side`) whose `set` blocks toggle
    `side`, `bottom` and `rgap` and swap the root background between `land.png` and
    `port.png`.
- `layouts/stream-deck-demo.json`: the same tree with `toast: "stream-deck-demo-toast"`, `demo:
  true` props on the path bar, deck and each deck role, and a `stream-deck-demo-term` block
  (`{script: 0}`) in place of the live `main` block.
- `layouts/stream-deck.keys.json`: the `layout:stream-deck` and `layout:stream-deck-demo`
  sections. Both bind `ctrl-alt-p` → `stream-deck.toggle`, `cmd-=`/`cmd-+` → `font_in`, `cmd--` →
  `font_out`, `cmd-0` → `font_reset`, `cmd-[` → `history_back`, `cmd-]` → `history_forward`.
- `mods/stream-deck/`: `mod.json` is `{ "place": "none", "title": "Stream Deck", "focusable":
  true }`. One mod serves three roles from `props.role`: `probe`, `side` (the default) and
  `bottom`; `props.demo: true` switches it to the demo data. Files: `main.js` (role dispatch, the
  command loop, the 5 s scan, keys, history, focus following, sizing, links, font writes), `ui.js`
  (the body, plate, panel, keys and flash), `model.js` (scan parsing, status buckets, names,
  folders, paging, geometry, panel sections, custom-key validation; imports nothing from Herdr),
  `demo.js` (13 invented sessions and 4 custom keys), `scan.sh` (the scan), and the shipped account
  tools `cca`, `usage-tap.sh`, `usage-api.mjs`, `codex-usage.mjs`, `models.mjs`.
- `mods/stream-deck-path/` (`{ "place": "none", "title": "Stream Deck path bar" }`): draws the
  28 px path bar, reads `focused()`, `spaces()` and `agents()`, reports its width as
  `stream-deck.size.pathW`, runs `tab.select` on a pill click, and writes the `deck` option with
  the same calculation as the deck when the window shape changes.
- `mods/stream-deck-pane/` (`{ "place": "none", "title": "Stream Deck pane header" }`): draws the
  26 px pane header from `panes()` and `spaces()`; the header's `props.pane` is supplied by Herdr.
- `mods/stream-deck-demo-term/` (`{ "place": "none", "title": "Stream Deck demo terminal",
  "focusable": true }`): a static two-pane fake terminal for the preview picture, `props.script:
  0`, no timers and no state.
- `mods/stream-deck-demo-toast/` (`{ "place": "none", "title": "Stream Deck silent
  notifications" }`): reads `props.overlay`, closes it in `init`, and draws an empty `div`.
- `herdr` functions used: `agents`, `appHome`, `exec`, `focused`, `home`, `nextCommand`, `panes`,
  `props`, `readTextFile`, `run`, `setShared`, `settings`, `shared`, `spaces`, `terminals`,
  `writeTextFile`, `closeOverlay`, and `checking` / `layoutOptions` from the `herdr` module
  namespace. The panel header gradient is a `window.paint_path` over a `PathBuilder` shape;
  everything else is `div`, `image` and `h_flex`/`v_flex`.
- Commands run: `agent.focus`, `pane.focus`, `pane.go`, `tab.new`, `tab.select` (from the path
  bar) and `layout.resize` (from the scroll).
- Shared state: `stream-deck.size` (`probeH`, `pathW`), `stream-deck.mode` (`side`/`bottom`), and
  `shared("layout")` for the shown layout's name. Opened results are kept in `localStorage` under
  `stream-deck.seen` (the last 300 ack keys).
- Programs: the deck runs `sh <appHome>/mods/stream-deck/scan.sh` every 5 s (needs `python3`),
  `git -C <folder> remote get-url origin` once per folder, `open` for links and app/folder/URL
  keys, `shortcuts run` for shortcut keys, `scutil --get ComputerName` (falling back to
  `hostname -s`), `sh -c printf` reads of `$JIRA_BASE_URL` and `$AGENT_DECK_KEYS`, and a `sh` test
  that each custom folder target exists. The scan runs
  `ps eww`, `ps -axww` and `lsof`. It writes only its ledger and identity caches under
  `${TMPDIR:-/tmp}/herdr-pulse` and never opens `*.key` files. `cca`, `usage-tap.sh`,
  `usage-api.mjs`, `codex-usage.mjs` and `models.mjs` ship in the folder and are never started by
  this layout.
- `mods/stream-deck/art/` (the plates and key layers are 2× their logical slots): `back/land.png`
  and `back/port.png` window pictures; `side/plate.png` (752 × 1240) and `strip/plate.png`
  (1240 × 752) key plates; `key/` 13 layers — `base`, `tint-<needs/done/stall/work>`,
  `stack-<all five states>`, `pressed`, `hole`, `cursor`; `chars/` five 80 px characters (`turn`,
  `done`, `stall`, `work`, `rest`), the same five in `sm/` for small keys and the panel's 28 px
  character, `gear.png`, `z.png`; `minis/` three 32 px background characters; `icons/` seven 80 px
  kind and page icons. `art/slots.json` holds the design slots the tests read.
- `mods/stream-deck/fonts/`: Pretendard Regular, Medium, SemiBold and Bold, with
  `OFL-Pretendard.txt` (SIL Open Font License 1.1). JetBrains Mono is named by the layout and the
  mono text but is not bundled.
- `themes/stream-deck.json`: background `#0B0E1F`, foreground `#E8F0FA`, cursor `#FFFFFF`,
  selection `#2A3560`, and the 16 ANSI colours from `#1B2038` to `#FFFFFF`. The layout names it for
  light and dark.
- Tools: `tools/install.sh` copies both layouts with their 640 × 400 pictures, the theme and the
  five mod folders into `${HERDR_APP_HOME:-$HOME/.config/herdr-app}`, restores the execute bits of
  `scan.sh`, `cca` and `usage-tap.sh`, merges the key sections with `python3
  tools/merge-keys.py --backup-tag stream-deck`, links the installed runtime files to a
  `herdr-shared` home when one exists, and runs `herdr-app check` on each mod.
  `tools/preview.sh` opens the demo layout in a second Herdr home; `tools/preview/render.sh` takes
  one 1440 × 900 shot with no overlay over it, then writes `preview.png` at 2560 × 1600 and
  `layouts/stream-deck.png` / `layouts/stream-deck-demo.png` at 640 × 400 with `sips`. It refuses
  while the screen is locked or another preview window is running.

## Watch out

- **The detail panel is not always there.** The side deck shows it only when the plate spans the
  inner width and at least 120 px × scale is left above the plate; at the default 440 px width that
  needs a block about 830 px tall. A shorter block shows the keys alone. Its sections change at 250
  and 460 px of panel height. Flash messages are drawn inside the panel, so they are invisible when
  the panel is hidden.
- **The strip panel needs width.** It appears only when the plate spans the inner height and the
  space left of it is at least 280 px × scale; on a narrow window the keys centre and the panel
  disappears.
- **15 cells, then pages.** The grid is 3 × 5 in the side deck and 5 × 3 in the strip, always
  fifteen cells. There is no scroll list. The first page holds 14 entries with a next cell, middle
  pages 13, the last 14; a folder view has one fewer on each. Only 10 custom keys are used, and the
  panel's folder list keeps only the 50 px rows that fit.
- **The mode switch needs both measurements.** Without the zero-width `probe` block reporting the
  height and the path bar reporting its width, the deck's `decide` call never gets both numbers and
  the deck stays in side mode. The 1.0–1.2 band keeps the previous mode on purpose.
- **Both deck copies live in the layout.** The side and bottom blocks are two instances of the same
  mod; every command reaches both and only the copy whose role matches `stream-deck.mode` acts.
  The other one only draws. A missing or renamed `side`/`bottom` block stops that shape.
- **`Done` becomes `Idle` when opened.** A seen ack key is `sessionId + floor(since / 1000)`, where
  `since` is `statusUpdatedAt` or `startedAt`; a new status time makes the result appear again.
- **Stalled is quiet, not slow.** A `busy` session turns Stalled only after 10 minutes without a
  meaningful event and with no background work; any background shell, agent or monitor keeps it
  Working.
- **Names are measured for Pretendard.** `model.js` has the Pretendard Bold 15 px advance widths
  (and 12.96 px for every non-ASCII glyph) for key names, and a 6.6 px glyph / 6.8 px digit
  estimate for 12 px row text. Another UI font wraps and truncates wrongly. JetBrains Mono is not
  bundled.
- **The deck sizes are fixed decisions.** The side block starts at 440 px and is clamped to
  320–700, the strip starts at 432 and is clamped to 300–560 (scroll over the deck to resize), and
  the key scale is clamped to 0.68–1.6. The key plate is designed at 112 px keys, 10 px gaps and
  10 px padding.
- **Errors are silent.** A failed scan keeps the last list, and invalid custom-key entries are
  dropped; neither the scan's error text nor the custom-key errors are drawn anywhere.
- **The scan and the links assume a setup.** `scan.sh` needs `python3`; Claude Code is a session
  only when its record has `entrypoint === "cli"` and a live pid. Native Codex and Gemini sessions
  need `ps` and `lsof`. Branch and PR links need the folder's `origin` remote; Jira needs a base
  URL; Slack and pages need data from the scan. Only `http`/`https` URLs open.
- **macOS tools.** `open`, `shortcuts`, `scutil` and the preview tooling are macOS-specific, and
  the path bar's 76 px left margin is there for the macOS window buttons.
- **The preview uses invented data.** `stream-deck-demo` replaces the live main block with a fake
  two-pane terminal and the toast mod closes notifications at once, so the picture cannot show a
  real session. Its picture is the same file as the live layout's picker picture.
- **The current main.js writes a trace log.** Every deck command and key is appended as one JSON
  line to `<appHome>/stream-deck-keys.log` (`main.js` marks this `TEMP`); remove that call before
  treating the deck as production.

## Done when

- `node --test mods/` passes; `model.test.mjs` imports `model.js` and `demo.js` and reads
  `main.js`, `ui.js`, `layouts/stream-deck.keys.json` and `art/slots.json` as text, so it needs no
  Herdr.
- `./tools/install.sh` exits 0 and prints `check passed` for all five mods; the layouts, their
  pictures, the theme and `keys.json` land in `${HERDR_APP_HOME:-$HOME/.config/herdr-app}`, and
  `keys.json` holds both layout key sections.
- `layout.switch {name: "stream-deck"}` shows the window picture, the 28 px path bar over the
  terminal card, and the deck with 15 hole cells on a setup with no sessions. `ctrl-shift-l` cycles
  away and back with no errors.
- `Ctrl-Opt-P` puts the cursor ring on a key; the arrow keys move it and stop at the grid edge;
  `Ctrl-Opt-P` again returns the keyboard to the terminal.
- Starting a Claude Code CLI session adds a key within 5 s; its character and tint match its state,
  a permission prompt shows Needs you with the bobbing character, and finishing shows Done. Opening
  it focuses the pane, marks it seen and the key turns Idle.
- `Space` opens the next Needs you session and `Shift-Space` the next unread Done result; with
  neither, the panel flashes `No session is waiting for you` or `No unread result`.
- Two sessions in one folder name fold into a folder key with a `×N` pill; Enter opens it, showing
  one row per session and a back cell, and Esc returns to the root.
- A custom `url` key in `~/.config/agent-deck/keys.json` appears after the session keys and opens
  the browser; two presses inside 700 ms run it once.
- More than 15 keys produce a next-page cell, and `Page Down` / `]` and `Page Up` / `[` move between
  pages with the page label naming the target page.
- Scrolling over the deck changes the side width between 320 and 700 px and runs `layout.resize`
  with the new `px`; the plate and panel re-fit to the new block.
- Resizing the window across the 1.0 and 1.2 ratios moves the deck between the side column and the
  bottom strip, hides the other copy, and swaps the window picture between `land.png` and
  `port.png`.
- `Cmd-=`, `Cmd-+`, `Cmd--` and `Cmd-0` change only `font_size` in `settings.json`, one px at a
  time inside 9–28, and reset removes the key.
- With a git `origin`, clicking a Branch pill opens the repository's tree URL for the branch in the
  browser; with no Jira base the Jira pill has no URL and does not open.
- `tools/preview/render.sh` writes `preview.png` (2560 × 1600) and the two 640 × 400 layout
  pictures from the demo layout, and refuses with a message while the screen is locked or a preview
  window is already running.
