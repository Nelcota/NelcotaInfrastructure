import { describe, expect, test } from "bun:test";

import { listProject } from "../lint/folders";
import { declarationsOf, readStyles, tokensIn } from "../lint/styles";
import type { Declaration } from "../lint/styles";

const PROJECT_ROOT = `${import.meta.dir}/..`;

// Used by the script that measures the side menu, not by the page.
const READ_BY_TOOLS = ["--sb-spine"];

const MIN_TEXT_CONTRAST = 4.5;
const MIN_FIELD_CONTRAST = 3;

// How much red, green and blue weigh for the eye, from WCAG 2.2.
const CHANNEL_WEIGHTS = [0.2126, 0.7152, 0.0722];

type Tokens = Map<string, string>;

const COLOR_CODE = /#[\da-f]{3,8}\b|\b(?:rgb|hsl|hwb|lab|lch|oklab|oklch)a?\(/i;
const HOLDS_COLOR = /color|background|border|outline|fill|stroke|shadow/;

function hasNamedColor(value: string): boolean {
  const words = value.replaceAll(/url\([^)]*\)/g, "").match(/(?<![\w-])[a-z]+(?![\w-])/gi) ?? [];

  return words.some((word) => word !== "transparent" && Bun.color(word, "hex") !== null);
}

// A token gives the color its name, and a mask uses black only as "show this part".
function looseColorsOf(declarations: Declaration[]): string[] {
  return declarations
    .filter(({ name }) => !name.startsWith("--") && !name.startsWith("mask"))
    .filter(
      ({ name, value }) =>
        COLOR_CODE.test(value) || (HOLDS_COLOR.test(name) && hasNamedColor(value)),
    )
    .map(({ file, name, value }) => `${file}: ${name}: ${value}`);
}

function luminanceOf(color: string): number {
  const channels = Bun.color(color, "[rgb]");

  if (channels === null) {
    throw new Error(`Not a color: ${color}`);
  }

  return CHANNEL_WEIGHTS.reduce((sum, weight, index) => {
    const share = (channels[index] ?? 0) / 255;
    const light = share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;

    return sum + weight * light;
  }, 0);
}

function contrastOf(one: string, other: string): number {
  const luminances = [luminanceOf(one), luminanceOf(other)];

  return (Math.max(...luminances) + 0.05) / (Math.min(...luminances) + 0.05);
}

function colorOf(tokens: Tokens, name: string): string {
  const value = tokens.get(name);

  if (value === undefined) {
    throw new Error(`Missing token: ${name}`);
  }

  const reference = /^var\((--[\w-]+)\)$/.exec(value)?.[1];

  return reference === undefined ? value : colorOf(tokens, reference);
}

async function readScripts(root: string): Promise<string[]> {
  const paths = await listProject(root);
  const files = paths.filter((path) => /\.[jt]sx?$/.test(path) && !path.includes(".test."));

  return Promise.all(files.map(async (file) => Bun.file(`${root}/${file}`).text()));
}

const [styles, scripts] = await Promise.all([readStyles(PROJECT_ROOT), readScripts(PROJECT_ROOT)]);
const declarations = styles.flatMap(declarationsOf);
const namesInScripts = scripts.flatMap((text) =>
  [...text.matchAll(/"(--[\w-]+)"/g)].map(([, name = ""]) => name),
);
const definitions = declarations.filter(({ name }) => name.startsWith("--"));
const definedNames = new Set(definitions.map(({ name }) => name));
const usedNames = new Set(declarations.flatMap(({ value }) => tokensIn(value)));

function tokensFrom(...files: string[]): Tokens {
  return new Map(
    files.flatMap((file) =>
      declarations
        .filter((declaration) => declaration.file === file)
        .map(({ name, value }): [string, string] => [name, value]),
    ),
  );
}

const HOUSE = tokensFrom("design/tokens.css");
const LOGIN = tokensFrom("design/tokens.css", "src/modules/identity/styles.css");
const SYSTEM = tokensFrom("design/tokens.css", "design/system-colors.css");

describe("tokens", () => {
  test("every color on a screen comes from a token", () => {
    expect(looseColorsOf(declarations)).toEqual([]);
  });

  test("every token in use exists", () => {
    const known = new Set([...definedNames, ...namesInScripts]);

    expect([...usedNames].filter((name) => !known.has(name))).toEqual([]);
  });

  // A new project starts with all of design/ and uses it little by little, so only screens count.
  test("no screen has a token without use", () => {
    const needed = new Set([...usedNames, ...namesInScripts, ...READ_BY_TOOLS]);
    const fromScreens = definitions.filter(({ file }) => !file.startsWith("design/"));

    expect(fromScreens.filter(({ name }) => !needed.has(name))).toEqual([]);
  });
});

describe("contrast", () => {
  const HOUSE_TEXTS = ["--text", "--soft", "--faint", "--unavailable", "--accent", "--error"];
  const SYSTEM_TEXTS = [...HOUSE_TEXTS, "--menu-text", "--success"];
  const pairs = [
    ...HOUSE_TEXTS.flatMap((text) => [
      { screen: "house", tokens: HOUSE, text, surface: "--bg" },
      { screen: "house", tokens: HOUSE, text, surface: "--raised" },
    ]),
    { screen: "login", tokens: LOGIN, text: "--accent", surface: "--bg" },
    { screen: "login", tokens: LOGIN, text: "--accent", surface: "--raised" },
    ...SYSTEM_TEXTS.flatMap((text) => [
      { screen: "system", tokens: SYSTEM, text, surface: "--bg" },
      { screen: "system", tokens: SYSTEM, text, surface: "--sidebar-bg" },
      { screen: "system", tokens: SYSTEM, text, surface: "--raised" },
    ]),
    { screen: "house", tokens: HOUSE, text: "--soft", surface: "--raised-strong" },
    { screen: "house", tokens: HOUSE, text: "--soft-on-light", surface: "--text" },
    { screen: "system", tokens: SYSTEM, text: "--soft", surface: "--raised-strong" },
    { screen: "system", tokens: SYSTEM, text: "--soft", surface: "--row-active" },
    { screen: "system", tokens: SYSTEM, text: "--text", surface: "--tag" },
    { screen: "system", tokens: SYSTEM, text: "--success", surface: "--success-bg" },
    { screen: "system", tokens: SYSTEM, text: "--error", surface: "--error-bg" },
  ];

  test.each(pairs)("$screen: $text can be read on $surface", ({ tokens, text, surface }) => {
    expect(contrastOf(colorOf(tokens, text), colorOf(tokens, surface))).toBeGreaterThanOrEqual(
      MIN_TEXT_CONTRAST,
    );
  });

  test.each([
    { screen: "house", tokens: HOUSE },
    { screen: "system", tokens: SYSTEM },
  ])("$screen: the edge of a field can be seen", ({ tokens }) => {
    for (const surface of ["--bg", "--raised"]) {
      expect(
        contrastOf(colorOf(tokens, "--field-line"), colorOf(tokens, surface)),
      ).toBeGreaterThanOrEqual(MIN_FIELD_CONTRAST);
    }
  });

  test("the measure agrees with known values", () => {
    expect(contrastOf("#000", "#fff")).toBeCloseTo(21, 5);
    expect(contrastOf("#777", "#fff")).toBeCloseTo(4.48, 2);
  });
});

describe("loose colors", () => {
  test.each([
    "#fff",
    "#1D1D22",
    "1px solid rgb(0 0 0 / 0.5)",
    "oklch(0.7 0.1 200)",
    "white",
    "1px solid Black",
  ])("finds %s", (value) => {
    expect(looseColorsOf([{ file: "a.css", name: "color", value }])).toHaveLength(1);
  });

  test.each([
    { name: "color", value: "var(--text)" },
    { name: "--text", value: "#fff" },
    { name: "mask", value: "linear-gradient(#0000, #000)" },
    { name: "border", value: "1px solid transparent" },
    { name: "fill", value: "currentcolor" },
    { name: "background", value: "url(red.svg) no-repeat" },
    { name: "grid-area", value: "red" },
  ])("accepts $name: $value", (declaration) => {
    expect(looseColorsOf([{ file: "a.css", ...declaration }])).toEqual([]);
  });
});
