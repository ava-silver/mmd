#!/usr/bin/env bun

import path from "node:path";
import { parseArgs } from "node:util";
import { Resvg } from "@resvg/resvg-js";
import { render } from "pele";

const usage = `Usage: mmd [options] <file.mmd>

Renders a Mermaid file with Pele to a light-themed SVG and PNG.
Outputs default to <file>.svg and <file>.png beside the input.

Options:
  --svg <file>     SVG output path
  --png <file>     PNG output path
  --scale <n>      PNG pixel ratio (default: 2)
  --open           Open the PNG in the default image viewer
  --copy           Copy the PNG image to the clipboard
  -h, --help       Show this help`;

const FONT = "Helvetica Neue";

const THEME: Record<string, string> = {
  "--pele-bg": "#ffffff",
  "--pele-fg": "#1a1a1a",
  "--pele-fg-on-light": "#1a1a1a",
  "--pele-fg-on-dark": "#ffffff",
  "--pele-muted": "#475569",
  "--pele-line": "#475569",
  "--pele-surface": "#ffffff",
  "--pele-surface-alt": "#f8fafc",
  "--pele-border": "#cbd5e1",
  "--pele-accent": "#632ca6",
  "--pele-font": `${FONT},Helvetica,Arial,sans-serif`,
  "--pele-font-mono": "Menlo,monospace",
  "--pele-radius": "6px",
};

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const args = (() => {
  try {
    return parseArgs({
      options: {
        svg: { type: "string" },
        png: { type: "string" },
        scale: { type: "string", default: "2" },
        open: { type: "boolean" },
        copy: { type: "boolean" },
        help: { type: "boolean", short: "h" },
      },
      allowPositionals: true,
    });
  } catch (err) {
    return fail(`${(err as Error).message}\n${usage}`);
  }
})();

if (args.values.help) {
  console.log(usage);
  process.exit(0);
}

if (args.positionals.length !== 1) fail(usage);

const input = path.resolve(args.positionals[0]!);
const inputFile = Bun.file(input);
if (!(await inputFile.exists())) fail(`File not found: ${input}`);

const scale = Number(args.values.scale);
if (!(scale > 0)) fail("--scale must be a positive number.");

const base = input.replace(/\.mmd$/i, "");
const svgPath = path.resolve(args.values.svg ?? `${base}.svg`);
const pngPath = path.resolve(args.values.png ?? `${base}.png`);

// Sets the theme variables on the root <svg> so the file renders the same
// in any browser or editor, without a host page supplying them.
const withTheme = (svg: string): string => {
  const css = Object.entries(THEME)
    .map(([name, value]) => `${name}:${value};`)
    .join("");
  return svg.replace(
    /^<svg([^>]*?) style="/,
    `<svg$1 style="background:${THEME["--pele-bg"]};${css}`,
  );
};

// resvg ignores CSS custom properties, so the PNG path substitutes them.
// Pele declares its internal variables on the root style attribute.
const resolveVariables = (svg: string): string => {
  const rootStyle = svg.match(/^<svg[^>]*? style="([^"]*)"/)?.[1] ?? "";
  const declared = new Map(
    [...rootStyle.matchAll(/(--[\w-]+):([^;]*)/g)].map((m) => [m[1]!, m[2]!]),
  );
  const varRef = /var\((--[\w-]+)(?:,((?:[^()]|\([^()]*\))*))?\)/g;
  const substitute = (text: string): string => {
    const next = text.replace(
      varRef,
      (_, name: string, fallback = "") => declared.get(name) ?? fallback,
    );
    return next === text ? text : substitute(next);
  };
  return substitute(svg);
};

// resvg stops parsing a style at the first custom property and reads neither
// rx in style nor the font shorthand, all of which Pele uses.
const adaptForResvg = (svg: string): string =>
  svg
    .replace(
      / style="([^"]*)"/g,
      (_, style: string) =>
        ` style="${style.replace(/--[\w-]+:[^;]*;?/g, "")}"`,
    )
    .replace(/<rect([^>]*?) style="rx:([\d.]+)px;?/g, '<rect$1 rx="$2" style="')
    .replace(/;font:([\d.]+px) [^;"]*/, ";font-size:$1");

const toPng = (svg: string): Buffer =>
  new Resvg(adaptForResvg(resolveVariables(svg)), {
    background: THEME["--pele-bg"],
    fitTo: { mode: "zoom", value: scale },
    font: { loadSystemFonts: true, defaultFontFamily: FONT },
  })
    .render()
    .asPng();

const run = async (cmd: string[]) => {
  const proc = Bun.spawn(cmd, { stderr: "pipe" });
  if ((await proc.exited) !== 0)
    fail(`${cmd[0]} failed: ${await new Response(proc.stderr).text()}`);
};

const source = await inputFile.text();
const svg = (() => {
  try {
    return withTheme(render(source, { fontFamily: FONT }).svg);
  } catch (err) {
    return fail(`Render failed: ${(err as Error).message}`);
  }
})();

await Bun.write(svgPath, svg);
await Bun.write(pngPath, toPng(svg));
console.log(`Wrote ${svgPath}\nWrote ${pngPath}`);

if (args.values.copy) {
  const posixPath = JSON.stringify(pngPath);
  await run([
    "osascript",
    "-e",
    `set the clipboard to (read (POSIX file ${posixPath}) as «class PNGf»)`,
  ]);
  console.log("Copied PNG to clipboard");
}

if (args.values.open) await run(["open", pngPath]);
