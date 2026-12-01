# dsh-image-studio

A DeepSeek Harness plugin that shows an image **as an interactive card inside the conversation**.
The card has an **Edit** button pinned to the bottom-left corner: annotate / erase / resize, then
**Generate** — the plugin calls an OpenAI-compatible image API itself and replaces the image in place.
No extra chat message, no agent turn.

It also ships a settings panel (**图像工作台 / Image Workbench**) and text-to-image entry points.

### The `/image` skill is installed separately

The bundle ships the tools and the card; the **skill** is what lets you trigger it from the conversation.
This repo ships one at `skills/image/SKILL.md`:

```powershell
# Windows PowerShell
New-Item -ItemType Directory -Force "$HOME\.dsh\skills\image" | Out-Null
Copy-Item skills\image\SKILL.md "$HOME\.dsh\skills\image\SKILL.md" -Force
```

```sh
# macOS / Linux
mkdir -p ~/.dsh/skills/image && cp skills/image/SKILL.md ~/.dsh/skills/image/
```

Skills hot-reload; no restart needed. Type `/image` to pick it.
## What it registers

| Part | Registration |
| --- | --- |
| `sunburst_image_card` tool | Host `ctx.tools.register` |
| `generate_image` tool (text-to-image) | Host `ctx.tools.register` |
| `/image` human command | Host `ctx.commands.register` (skipped when the service is absent) |
| Image card view | Client slot `tool.call.toolview`, key `sunburst_image_card` |
| Editor overlay | Client slot `shell.overlay`, id `sunburst-image-editor` |
| Settings form | Client slots `plugins.bundle.config` / `plugins.detail.section` |
| Sidebar workbench | Client slots `sidebar.panellist` + `main` |
| `GET /dsh-image-studio/image` | streams image bytes (no base64 over RPC) |
| `GET/POST /dsh-image-studio/config` | read/write settings (the API key is never echoed) |
| `GET/POST /dsh-image-studio/models` | list models from the configured endpoint |
| `POST /dsh-image-studio/edit` | redraw: annotation / mask / crop + target size → `/images/edits` |

## Triggering generation

### 1. Skill `/image` (recommended: attach the plugin to this conversation)

Type `/image` in the composer and pick the **image** skill, then just ask normally — for example
"draw a polar bear on sea ice, 16:9".

With the skill loaded, the agent runs `generate_image` (text-to-image) and then
`sunburst_image_card` to render the result as a card. The size defaults to the plugin's
**default size** and understands the usual ratios (1:1 / 16:9 / 9:16 / 4:3 / 3:4 / 3:2 / 2:3 / 21:9).

The skill file lives at `~/.dsh/skills/image/SKILL.md` (or `.dsh/skills/` inside a workspace) and
is picked up without restarting DSH.

### 2. Natural language (no skill needed)

Ask the agent to "generate a polar bear on sea ice with image-studio"; it calls

```text
generate_image(prompt="…", size="3840x2160", model="gpt-image-2.6-sunburst")
```

- omit `size` → the plugin's **default size** is used; out-of-rule sizes are clamped
  (multiple of 16 / max edge / pixel budget) and reported as adjusted;
- omit `model` → the model marked **in use** in the panel;
- then `sunburst_image_card(path=…)` renders the result as a card.

There is **no slash command** in this plugin: `/image` is the skill only.

## What happens after Generate in the editor

1. the editor closes immediately;
2. the plugin writes the annotation / mask / crop artifacts, then queues **what you typed** as a user message
   into the **current session** (`POST /dispatch` → `sessionController.prompt(request, signal)`, `mode: queue`);
3. that message starts a **new turn** in the same conversation (no new session): your words come first, the base
   image path and target size follow below a `——` separator;
4. the agent calls `edit_image` (base + optional mask + size) and then `sunburst_image_card`;
5. the new image appears at the end of the conversation while the old one stays for comparison.

The plugin needs the current session id — taken from the tool view props (`sessionId`). When a dispatch is
rejected the card shows the reason and falls back to the previous in-place redraw.

## Editor

| Mode | Interaction | Base image sent upstream |
| --- | --- | --- |
| **Annotate** | brush / rect / arrow, colour + width, undo, clear | original with strokes burned in |
| **Erase** | paint over the region to remove | original + same-size RGBA mask (transparent = erase) |
| **Resize** | drag the crop box (free / 1:1 / 3:2 / 2:3 / 16:9 / 9:16), corner handles, direct pixel input | cropped PNG + target `size` |

Clicking **Generate** posts to `/edit`; the host calls `{baseURL}/images/edits`, writes
`gen-<timestamp>.png` (next to the source by default, or `outputDir`), then swaps the card image.
A 4K redraw (3840×2160) takes roughly **40–50 s**; the footer shows elapsed seconds.

## Size rules (from the relay's own validation)

- width and height must be **multiples of 16**
- longest edge **≤ 3840 px**
- total pixels **≤ 8,294,400 (8.29 MP)**

Verified sizes (click to make one the default):

| Ratio | Size | Pixels |
| --- | --- | --- |
| 1:1 | 2880×2880 | 8.29 MP |
| 16:9 | 3840×2160 | 8.29 MP (default) |
| 9:16 | 2160×3840 | 8.29 MP |
| 4:3 | 3200×2400 | 7.68 MP |
| 3:4 | 2400×3200 | 7.68 MP |
| 3:2 | 3504×2336 | 8.19 MP |
| 2:3 | 2336×3504 | 8.19 MP |
| 21:9 | 3840×1648 | 6.33 MP |

Any size meeting the three rules is accepted; omitting `size` lets the relay choose (`auto`).

## Settings

Stored in **`$DSH_HOME/image-studio/config.json`** (`~/.dsh/image-studio/config.json` by default),
so plugin upgrades never overwrite it.

| Field | Meaning |
| --- | --- |
| `label` / `baseURL` / `apiKey` | channel name, OpenAI-compatible `/v1` URL, key (never read back by the page) |
| `model` / `models` | model in use / selectable models in the editor dropdown |
| `defaultSize` | default output size, `3840x2160` |
| `maxEdge` / `maxRatio` / `minPixels` / `maxPixels` / `align16` | editor validation rules (editable under Advanced) |
| `sendSize` | pass the target size upstream as `size` |
| `outputDir` | output folder; empty = next to the source image |

## Install

```sh
dsh plugin --profile web add github:wu81313-lab/dsh-image-studio
```

The CLI writes the package into both `dependencies` and `dsh.profile.bundles` of the profile;
the latter is what makes DSH load it as a bundle. Bundle config is composed at startup, so
**restart DSH** after installing, then refresh the browser page to load the client bundle.

> If you patch the code locally, prefer a `link:` dependency (like other local plugins) —
> otherwise every `pnpm install` resets this GitHub dependency back to upstream.

## Changelog

**0.4.1**

- inline Markdown images now get an Edit button when their `alt` starts with `sic-img:` (the path follows the prefix).

**0.4.0**

- Generate now **dispatches into the current conversation**: the request plus annotation/mask/size is queued as a user message, starting a new turn whose card appears at the end (`POST /dispatch` + `sessionController.prompt`);
- new `edit_image` tool (image-to-image with optional mask);
- falls back to the previous in-place redraw when dispatch is unavailable.

**0.3.4**

- a result dock pops up bottom-right when a redraw finishes (image + locate source card + copy path).

**0.3.3**

- clicking Generate closes the editor immediately; the redraw runs in the background and the card swaps itself when done (with a live "generating… Ns" line and an inline error if it fails).

**0.3.2**

- all slash commands removed: `/image` is a skill only; the plugin no longer registers `commands`;
- generation is triggered by the `/image` skill or plain natural language.

**0.3.1**

- /image now accepts image attachments (input.attachments): with an image it runs image-to-image, without one it runs text-to-image;
- fix: the edit result wrapper was passed to the writer instead of its bytes.

**0.3.0**

- redraw calls the API directly (`/images/edits`) and swaps the image in place;
- new Image Workbench settings panel (also shown on the plugin detail page);
- new `generate_image` tool and `/image` command (text-to-image);
- new `defaultSize` (16:9 3840×2160), selectable size cards, automatic clamping;
- new `/config`, `/models`, `/edit` routes; the API key stays on the host side.

**0.1.0** — card + annotate/erase/resize, results handed back through `/stage`.
