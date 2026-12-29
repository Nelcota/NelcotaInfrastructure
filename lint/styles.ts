import { listProject } from "./folders";

/* Checks the rules of .claude/rules/design.md and frontend.md that CSS can break. */

export const MIN_TEXT_PX = 14;

const PX_PER_UNIT: Record<string, number> = { px: 1, rem: 16, pt: 4 / 3 };
const PX_PER_NAME: Record<string, number> = { "xx-small": 9, "x-small": 10, small: 13 };
const TEXT_SIZE_NAMES = new Set(["font-size", "font"]);
const SIZE = /([\d.]+)(px|rem|pt)\b/g;

// The first version of the ferry came before the rules and stays only for comparison.
const IGNORED_STYLES = new Set(["examples/ferry-booking/style.css"]);

export interface Style {
  file: string;
  text: string;
}

export interface Declaration {
  file: string;
  name: string;
  value: string;
}

export async function readStyles(root: string): Promise<Style[]> {
  const paths = await listProject(root);
  const files = paths.filter((path) => path.endsWith(".css") && !IGNORED_STYLES.has(path));

  return Promise.all(
    files.map(async (file) => ({ file, text: await Bun.file(`${root}/${file}`).text() })),
  );
}

export function declarationsOf({ file, text }: Style): Declaration[] {
  const withoutComments = text.replaceAll(/\/\*.*?\*\//gs, "");

  return [...withoutComments.matchAll(/([\w-]+)\s*:\s*([^;{}]+)(?=[;}])/g)].map(
    ([, name = "", value = ""]) => ({ file, name, value: value.trim() }),
  );
}

export function tokensIn(value: string): string[] {
  return [...value.matchAll(/var\(\s*(--[\w-]+)/g)].map(([, name = ""]) => name);
}

/** A size in "em" depends on the parent, so nobody can tell. The short form has other values too. */
function smallestPxOf(value: string): number | null {
  const [size] =
    /(?:clamp|min|max)\(.*\)|(?<![\w-])(?:(?:xx?-)?small\b|[\d.]+(?:px|rem|pt)\b)/.exec(
      value.replaceAll(/"[^"]*"/g, ""),
    ) ?? [];

  if (size === undefined) {
    return null;
  }

  const named = PX_PER_NAME[size];

  if (named !== undefined) {
    return named;
  }

  const sizes = [...size.matchAll(SIZE)].map(
    ([, number = "", unit = ""]) => Number(number) * (PX_PER_UNIT[unit] ?? 1),
  );

  if (sizes.length === 0) {
    return null;
  }

  return size.startsWith("max(") ? Math.max(...sizes) : Math.min(...sizes);
}

function findSmallTexts(declarations: Declaration[]): string[] {
  const textSizes = declarations.filter(({ name }) => TEXT_SIZE_NAMES.has(name));
  const sizeTokens = new Set(textSizes.flatMap(({ value }) => tokensIn(value)));

  return declarations
    .filter(({ name }) => TEXT_SIZE_NAMES.has(name) || sizeTokens.has(name))
    .filter(({ value }) => (smallestPxOf(value) ?? MIN_TEXT_PX) < MIN_TEXT_PX)
    .map(({ file, name, value }) => `${file}: ${name}: ${value} is below ${MIN_TEXT_PX}px`);
}

function findHiddenFocus({ file, text }: Style): string[] {
  return text.split("\n").flatMap((line, index) => {
    const hidesFocus = /outline(?:-style|-width)?\s*:\s*(?:none|0(?:px)?)(?![\w.])/.test(line);

    if (!hidesFocus || /\/\*\s*\S.*\*\//.test(line)) {
      return [];
    }

    return [`${file}:${index + 1}: keep the focus visible, or write the reason on the same line`];
  });
}

export function findStyleProblems(styles: Style[]): string[] {
  return [...styles.flatMap(findHiddenFocus), ...findSmallTexts(styles.flatMap(declarationsOf))];
}
