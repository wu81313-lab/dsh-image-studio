# dsh-image-studio

A DeepSeek Harness plugin that shows an image **as an interactive card inside the conversation**.
The card has an **Edit** button pinned to the bottom-left corner: annotate / erase / resize, then
**Generate** — the plugin calls an OpenAI-compatible image API itself and replaces the image in place.
No extra chat message, no agent turn.

It also ships a settings panel (**图像工作台 / Image Workbench**) and text-to-image entry points.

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

## Two ways to trigger generation

### 1. Natural language (recommended, renders a card)

Ask the agent for an image; it calls

```text
generate_image(prompt="a polar bear on sea ice", size="3840x2160", model="gpt-image-2.6-sunburst")
```

- omit `size` → the plugin's **default size** is used; out-of-rule sizes are clamped
  (multiple of 16 / max edge / pixel budget) and reported as adjusted;
- omit `model` → the model marked **in use** in the panel;
- then `sunburst_image_card(path=…)` renders the result as a card.

### 2. Slash command (no model round-trip)

```text
/image a polar bear on sea ice
/image 3840x2160 a polar bear on sea ice   ← leading  WxH  overrides the size
```

The command returns text only (size, model, bytes, absolute path) — DSH's command contract cannot
emit tool cards, so ask the agent to "show that image" if you want the card.

**Attachments are supported**: the command declares `input.attachments`, so dropping an image into
the composer and sending

```text
/image turn the background into a blizzard
```

runs **image-to-image** (`/images/edits`) with the uploaded image as the base; no attachment means
text-to-image. Only the first image is used; the size still comes from the default size or a leading `WxH`.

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
