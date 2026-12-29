import { describe, expect, test } from "bun:test";

import { findStyleProblems, readStyles } from "./styles";

const PROJECT_ROOT = `${import.meta.dir}/..`;

const BLOCKED = {
  "focus that disappears": "button {\n  outline: none;\n}",
  "focus without width": "button {\n  outline-width: 0;\n}",
  "small text in px": "small {\n  font-size: 13px;\n}",
  "small text in rem": "small {\n  font-size: 0.8rem;\n}",
  "small text on a narrow screen": "small {\n  font-size: clamp(0.75rem, 2vw, 2rem);\n}",
  "small text in pt": "small {\n  font-size: 9pt;\n}",
  "small text by name": "small {\n  font-size: x-small;\n}",
  "small text inside min()": "small {\n  font-size: min(1rem, 12px);\n}",
  "small text in the short form": "small {\n  font: 500 12px/1.2 Geist;\n}",
  "small text without the last semicolon": "small {\n  font-size: 12px\n}",
  "small text from a token": ":root {\n  --note: 12px;\n}\nsmall {\n  font-size: var(--note);\n}",
};

const ACCEPTED = {
  "focus replaced, with the reason": "a {\n  outline: none; /* the whole row shows it */\n}",
  "visible focus": "a {\n  outline: 2px solid;\n}",
  "thin focus": "a {\n  outline: 0.5px solid;\n}",
  "a size inside max()": "small {\n  font-size: max(14px, 1vw);\n}",
  "the short form with a size that is allowed": "p {\n  font: 400 1rem/1.5 var(--font);\n}",
  "a font whose name has a size": 'p {\n  font: 1rem "Small Caps";\n}',
  "the condition of a screen size": "@media (width < 10px) {\n  p {\n    margin: 0;\n  }\n}",
  "the smallest text allowed": "small {\n  font-size: 14px;\n}",
  "the smallest text allowed in rem": "small {\n  font-size: 0.875rem;\n}",
  "a small size that is not text": ":root {\n  --gap: 4px;\n}\nmain {\n  gap: var(--gap);\n}",
  "a size that follows the parent": "small {\n  font-size: 0.9em;\n}",
};

describe("styles", () => {
  test("this project follows the rules", async () => {
    expect(findStyleProblems(await readStyles(PROJECT_ROOT))).toEqual([]);
  });

  test("a project without styles has no problem", () => {
    expect(findStyleProblems([])).toEqual([]);
  });

  test.each(Object.entries(BLOCKED))("blocks: %s", (_name, text) => {
    expect(findStyleProblems([{ file: "a.css", text }])).toHaveLength(1);
  });

  test.each(Object.entries(ACCEPTED))("accepts: %s", (_name, text) => {
    expect(findStyleProblems([{ file: "a.css", text }])).toEqual([]);
  });
});
