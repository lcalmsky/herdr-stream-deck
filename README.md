# herdr-stream-deck

A Herdr layout: one picture fills the window, and two glass cards float on it. The terminal card
holds the space's tabs as pills and the panes, each with a header; the deck card on the right shows
one key per agent session plus your own shortcuts. When the window is taller than it is wide, the
deck moves to a bottom strip and the window picture changes with it. Dark theme only, with its own
`stream-deck` terminal theme.

![Stream deck preview](preview.png)

## Features

- **Session keys by state.** Each session is a key colored by what it needs: Needs you (amber),
  Done (green), Stalled (red), Working (blue), Idle (grey). The key carries the session name,
  state label, agent and elapsed time.
- **Folders for same-name sessions.** Sessions that share a name fold into one folder key that
  shows the loudest state. Opening a folder lists its sessions and a back cell. Background
  terminals named only by their address (such as `t58v`) fold under their space's name.
- **Paging on a 3×5 grid.** Fifteen cells per page. When sessions and custom keys overflow, the
  last cell becomes a next-page key and the first cell a previous-page key. The bottom strip uses
  a 5×3 grid.
- **Custom keys** from `~/.config/agent-deck/keys.json`, or the file named by `$AGENT_DECK_KEYS`.
  The format is the same as agent-deck: a `keys` array of entries with `id`, `label`, `type`
  (`app`, `folder`, `url` or `shortcut`), `target`, and optional `icon` and `color`.
- **Tab pills and pane headers.** The row at the top of the terminal card shows the space and its
  tabs; click a pill to go to that tab, and `+N` counts the tabs that do not fit. Every pane has a
  header with its title and the ticket and branch (or the running command); the focused pane has a
  white border and the others fade by 15%.
- **Detail panel.** The deck shows details for the focused key as a two-column table (Wants, Now,
  Links, Recent, Progress, Goal, Folder, Started). The panel has three height tiers and drops whole
  sections as it gets shorter: progress, talk, links and now first, then the extra rows, the
  about line, the ask line and the place line. Status and name always stay.

## Keys

These are the deck's own keys; the paths in `layouts/stream-deck.keys.json` are Herdr-level
bindings.

| Key | Action |
|---|---|
| `Ctrl-Opt-P` | Focus the deck, or leave it for the terminals |
| Arrow keys | Move the cursor |
| `Enter`, `Return` | Select the key under the cursor |
| `Space` | Visit the next session that needs you |
| `Shift-Space` | Visit the next unread result |
| `Esc`, `Backspace` | Return to the terminals, or leave a folder |
| `Page Up`, `[` | Previous page |
| `Page Down`, `]` | Next page |
| `Cmd-=`, `Cmd-+` | Bigger terminal font |
| `Cmd--` | Smaller terminal font |
| `Cmd-0` | Reset the terminal font |
| Scroll over the deck | Resize the deck (side width, bottom height) |

The font keys change only the terminal `font_size` in `settings.json` (9 to 28 px) and leave the
deck's own size alone. The mouse wheel over the deck resizes its block: 320 to 700 px for the side
deck and 300 to 560 px for the bottom strip.

## Links

Link rows in the detail panel open in the browser when clicked:

- **Branch** and **PR** use the session folder's `origin` remote. A PR from the scan wins; without
  one the number is appended to the remote. The remote is read once per folder.
- **Jira** needs `JIRA_BASE_URL` or `~/.config/stream-deck/links.json` with
  `{"jira": "https://<site>.atlassian.net/browse/"}`. There is no default host, so without one the
  Jira row is not clickable.
- **Slack** opens the thread permalink when the scan provides one.
- **Page** opens its URL.

Only `http` and `https` URLs open. Demo mode links point at `https://example.com` only.

## Add it

Paste this into an agent running in Herdr:

```
Read ~/.config/herdr-app/AGENTS.md, then add this layout: https://github.com/lcalmsky/herdr-stream-deck
```

Or, from a checkout:

```sh
git clone https://github.com/lcalmsky/herdr-stream-deck
cd herdr-stream-deck
./tools/install.sh
```

This copies the layouts, the `stream-deck` theme and the mods into your Herdr home
(`~/.config/herdr-app`), merges the layout keys, and checks every mod. The layout's **Deck** option
(Settings > Look) is set by the deck itself from the window shape. Then open Herdr settings, choose the layouts section, and pick
**stream-deck**.

## Before adding it

The layout does more than draw. This is everything its mods run, send and read:

- **The scan.** Every 5 s the deck runs `sh <appHome>/mods/stream-deck/scan.sh`, which needs
  `python3`. It runs `ps eww` and `ps -axww` for the session processes and their environments, and
  `lsof` for each native Codex or Gemini process's working folder. It reads Claude Code's session
  records and transcripts under `~/.claude` (or `$CLAUDE_CONFIG_DIR`) and under each
  `~/.claude-accounts/*` that has a `sessions/` folder; Codex rollouts under `~/.codex/sessions`;
  Gemini chats under `~/.gemini`; checklist state under `/tmp/deadhd-state` (or
  `$DEADHD_STATE_DIR`); page alerts under `~/.pulse/pages` (or `$PULSE_PAGES_DIR`); a handoff file
  under `~/.claude/handoff` that a prompt names; and, only when configured, the thread folder and
  the goals file that `$HERDR_THREAD_SESSIONS` / `$HERDR_GOALS_FILE` or `~/.config/herdr-shared/scan.json`
  name. It walks each session folder for `.git`. It writes only ledger and identity caches under
  `${TMPDIR:-/tmp}/herdr-pulse` and never opens `*.key` files.
- **The keys file.** The deck reads `~/.config/agent-deck/keys.json`, or the file named by
  `$AGENT_DECK_KEYS`, once at start. It runs a `sh` test for each folder target to check that the
  folder exists.
- **The link settings.** It reads `$JIRA_BASE_URL`, else `~/.config/stream-deck/links.json`, for the
  Jira browse base. It reads the session folder's `origin` remote with
  `git -C <folder> remote get-url origin`, once per folder.
- **`settings.json`.** The font keys rewrite `font_size` in `<appHome>/settings.json` between 9 and
  28 px. Both deck mods also write the layout's `deck` option there under `layouts.<shown layout>`
  when the window shape changes.
- **`open` and `shortcuts`.** Clicking a link row or an app, folder or URL custom key runs `open`;
  a shortcut key runs `shortcuts run`. Only `http` and `https` URLs open, and the browser makes the
  network request. The mods make no network call of their own.
- **The name lookup.** It runs `scutil --get ComputerName`, falling back to `hostname -s`, to name
  this computer for terminals that report no machine.
- **The account tools are shipped, not run.** `cca`, `usage-tap.sh`, `usage-api.mjs`,
  `codex-usage.mjs` and `models.mjs` are copied into the mod folder, and `install.sh` sets their
  execute bits, but this layout never starts them. Run by hand, `cca` reads `~/.claude.json`,
  `~/.claude-accounts/*/.claude.json` and `~/.local/state/herdr-tower/`, and, at most every 5
  minutes, takes the login token from the macOS keychain and has `usage-api.mjs` request
  `https://api.anthropic.com/api/oauth/usage`; `usage-tap.sh` writes
  `~/.local/state/herdr-tower/usage/<account>.json`, and `models.mjs` writes the extra-models list
  in `~/.local/state/herdr-tower/models.json`.
- **The trace log.** The current `main.js` appends one JSON line per deck command and key to
  `<appHome>/stream-deck-keys.log`; the code marks this call `TEMP`.

## Requirements

- `python3` for `scan.sh`, which reads the live sessions.

## Art

The art in `mods/stream-deck/art/` was made for this repo: the two window pictures, the key
plates, key layers, state characters and kind icons. The deck body and the panel plate are drawn by Herdr. The UI font is Pretendard under the SIL Open
Font License; see `mods/stream-deck/fonts/OFL-Pretendard.txt`.

## Preview rendering

```sh
tools/preview/render.sh   # or: npm run render
```

The script refuses while the screen is locked, and refuses if a preview window is already
running. It opens the `stream-deck-demo` layout with invented demo data at 1440x900, closes any
overlay, takes one 16:10 shot, and writes:

- `preview.png` at 2560x1600
- `layouts/stream-deck.png` and `layouts/stream-deck-demo.png` at 640x400

It always closes the preview window when it exits. It needs `sips` and `ioreg` (macOS).
