# mmd

Render Mermaid files to crisp, light-themed SVG and PNG images with [Pele](https://github.com/obsidianmd/pele). No browser required.

```bash
mmd diagram.mmd            # writes diagram.svg and diagram.png
mmd diagram.mmd --open     # also opens the PNG in Preview
mmd diagram.mmd --copy     # also copies the PNG image to the clipboard
mmd diagram.mmd --png out.png --svg out.svg --scale 3
```

| Option | Description |
| --- | --- |
| `--svg <file>` | SVG output path. Default: `<input>.svg`. |
| `--png <file>` | PNG output path. Default: `<input>.png`. |
| `--scale <n>` | PNG pixel ratio. Default: `2`. |
| `--open` | Open the PNG in the default image viewer. |
| `--copy` | Copy the PNG to the macOS clipboard as image data, so it pastes into Google Docs and Slack. |

The SVG carries its theme as `--pele-*` CSS variables on the root element, so it renders the same in any browser. The PNG comes from [resvg](https://github.com/linebender/resvg), which doesn't support CSS variables, so the CLI resolves them before rasterizing.

For an interactive canvas where you can drag shapes around, use [tldraw-mermaid](https://github.com/ava-silver/tldraw-mermaid).

## Install

```bash
bun install
bun link
```
