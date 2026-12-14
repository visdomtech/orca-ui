/**
 * Writes DESIGN.md's YAML front matter from the theme code. Colours, radii and
 * spacing come from `themeCssVars` and `DENSITY_SCALE`, modal widths from
 * `MODAL_WIDTHS`, and fonts and the base size from the theme, so they cannot
 * drift; the hand-chosen rest lives in designTokens.ts. Used by `bun run
 * design:generate` and by the tests; nothing here touches node or the DOM.
 */

import { MODAL_WIDTHS } from "../modalWidths";
import { DENSITY_SCALE, themeColorVars, themeCssVars } from "./css";
import {
  componentTokens,
  DESCRIPTION,
  GENERATED_NOTICE,
  MOTION,
  PRIMARY_COMMENT,
  PROSE_ONLY,
  RADIUS,
  RADIUS_FULL_PX,
  SPACING,
  TYPE_SCALE,
  type ComponentProp,
} from "./designTokens";
import { BASE_SIZE_PX, inRange, RADIUS_PX, type ColorMode, type OrcaTheme } from "./model";

/** A YAML node: a ready-to-print scalar, a block of entries, or folded (`>-`) text lines. */
type Node = string | Entry[] | { folded: readonly string[] };
/** `[key, node]`, or `["#", text]` for a comment line. */
type Entry = [string, Node];

const COMMENT = "#";
const KEYWORDS = /^(true|false|null|yes|no|on|off|y|n)$/i;

const quoted = (text: string) => JSON.stringify(text);

/** A font family bare when YAML would read it back as the same string, else quoted. */
function fontScalar(family: string): string {
  return /^[A-Za-z][\w -]*$/.test(family) && !KEYWORDS.test(family) ? family : quoted(family);
}

/** The first family of a CSS font stack, without the quotes around it; a quoted name may hold commas. */
function firstFamily(stack: string): string {
  const [, doubleQuoted, singleQuoted, bare] = /^\s*(?:"([^"]*)"|'([^']*)'|([^,]*))/.exec(stack)!;
  return (doubleQuoted ?? singleQuoted ?? bare).trim();
}

/** Pixel values are printed into the YAML as written, so only the range parseTheme accepts gets through. */
function assertPx(value: unknown, name: string, range: { min: number; max: number }): void {
  if (!inRange(value, range)) {
    const shown = typeof value === "number" ? String(value) : JSON.stringify(value);
    throw new Error(`designMdFrontMatter: ${name} must be a number from ${range.min} to ${range.max}, got ${shown}`);
  }
}

function emit(entries: Entry[], indent: number, out: string[]): void {
  const pad = "  ".repeat(indent);
  for (const [key, node] of entries) {
    if (key === COMMENT) out.push(`${pad}# ${node as string}`);
    else if (typeof node === "string") out.push(`${pad}${key}: ${node}`);
    else if ("folded" in node) out.push(`${pad}${key}: >-`, ...node.folded.map((line) => `${pad}  ${line}`));
    else {
      out.push(`${pad}${key}:`);
      emit(node, indent + 1, out);
    }
  }
}

function colorGroup(theme: OrcaTheme, mode: ColorMode): Entry[] {
  const entries: Entry[] = [];
  for (const [name, value] of Object.entries(themeColorVars(theme.palettes[mode], mode))) {
    if (!name.startsWith("--orca-color-") || PROSE_ONLY.has(name)) continue;
    entries.push([name.slice("--orca-color-".length), quoted(value.toUpperCase())]);
  }
  return entries;
}

type ScaleField = keyof (typeof DENSITY_SCALE)["comfortable"];

function spacingGroup(density: keyof typeof DENSITY_SCALE): Entry[] {
  return Object.entries(SPACING).map(([field, name]): Entry => [name, `${DENSITY_SCALE[density][field as ScaleField]}px`]);
}

function componentValue(prop: ComponentProp, mode: ColorMode, radius: number): string {
  const value = prop.value;
  if ("color" in value) return quoted(`{colors.${mode}.${value.color}}`);
  if ("ref" in value) return quoted(`{${value.ref}}`);
  if ("px" in value) return `${value.px}px`;
  return `${Math.max(radius + value.radiusOffset, 0)}px`;
}

/**
 * The YAML between DESIGN.md's `---` fences for `theme`, LF-terminated. Throws
 * when the base size or radius is outside the range parseTheme accepts.
 */
export function designMdFrontMatter(theme: OrcaTheme): string {
  const { fontFamily, monoFontFamily, baseSizePx } = theme.typography;
  assertPx(baseSizePx, "typography.baseSizePx", BASE_SIZE_PX);
  assertPx(theme.radiusPx, "radiusPx", RADIUS_PX);
  const light = themeCssVars(theme, "light");

  const typography = TYPE_SCALE.map(({ name, mono, size, weight, lineHeight, letterSpacing, fontFeature }): Entry => {
    const props: Entry[] = [
      ["fontFamily", fontScalar(firstFamily(mono ? monoFontFamily : fontFamily))],
      ["fontSize", `${size === "base" ? baseSizePx : size}px`],
      ["fontWeight", String(weight)],
      ["lineHeight", lineHeight],
    ];
    if (letterSpacing) props.push(["letterSpacing", letterSpacing]);
    if (fontFeature) props.push(["fontFeature", `'${fontFeature}'`]);
    return [name, props];
  });

  const rounded: Entry[] = [
    ...Object.entries(RADIUS).map(([variable, name]): Entry => [name, light[variable as keyof typeof light]]),
    ["full", `${RADIUS_FULL_PX}px`],
  ];

  const components = componentTokens().map(({ name, mode, props }): Entry => [
    name,
    props.map((prop): Entry => [prop.key, componentValue(prop, mode, theme.radiusPx)]),
  ]);

  const doc: Entry[] = [
    [COMMENT, GENERATED_NOTICE],
    ["version", "alpha"],
    ["name", "Orca"],
    ["description", { folded: DESCRIPTION }],
    [
      "colors",
      [
        [COMMENT, PRIMARY_COMMENT],
        ["primary", quoted("{colors.light.brand}")],
        ["light", colorGroup(theme, "light")],
        ["dark", colorGroup(theme, "dark")],
      ],
    ],
    ["typography", typography],
    ["rounded", rounded],
    [
      "spacing",
      [
        ...spacingGroup("comfortable"),
        ["compact", spacingGroup("compact")],
        ["modal-width", Object.entries(MODAL_WIDTHS).map(([size, width]): Entry => [size, `${width}px`])],
      ],
    ],
    [
      "motion",
      MOTION.map(({ name, duration }): Entry => [
        name,
        [
          ["duration", duration],
          ["delay", "0ms"],
          ["timingFunction", "ease"],
        ],
      ]),
    ],
    ["components", components],
  ];

  const lines: string[] = [];
  emit(doc, 0, lines);
  return lines.join("\n") + "\n";
}

/**
 * Swaps the text between the first two `---` fence lines for `yaml` and leaves
 * everything else as it was. The YAML takes the opening fence's line ending.
 */
export function replaceFrontMatter(doc: string, yaml: string): string {
  const open = /^\uFEFF?---[ \t]*(\r?\n)/.exec(doc);
  if (!open) throw new Error("DESIGN.md has no front matter: expected a leading --- line");
  const eol = open[1];
  const close = /\r?\n---[ \t]*(?=\r?\n|$)/.exec(doc.slice(open[0].length - 1));
  if (!close) throw new Error("DESIGN.md front matter is not closed by a --- line");
  const end = open[0].length - 1 + close.index + close[0].indexOf("-"); // start of the closing fence line
  return doc.slice(0, open[0].length) + yaml.replace(/\r?\n/g, eol) + doc.slice(end);
}
