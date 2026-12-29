import type { LintCase } from "./lint-case";

export const screenCases: Record<string, LintCase> = {
  dangerouslySetInnerHTML: {
    rule: "react/no-danger",
    file: "case.tsx",
    wrong:
      "export const Name = (html: string) => <p dangerouslySetInnerHTML={{ __html: html }} />;\n",
    right: "export const nodes: unknown[] = [<p>Ana</p>];\n",
  },
  "hook inside a condition": {
    rule: "rules-of-hooks",
    file: "case.tsx",
    wrong:
      "declare function useName(): string;\n\nexport function Name(props: { isOn: boolean }) {\n  if (props.isOn) {\n    useName();\n  }\n\n  return null;\n}\n",
    right:
      "declare function useName(): string;\n\nexport function Name(props: { isOn: boolean }) {\n  const name = useName();\n\n  return props.isOn ? name : null;\n}\n",
  },
  "image without a description": {
    rule: "alt-text",
    file: "case.tsx",
    wrong: 'export const nodes: unknown[] = [<img src="/ferry.png" />];\n',
    right: 'export const nodes: unknown[] = [<img src="/ferry.png" alt="Ferry" />];\n',
  },
  "div used as a button": {
    rule: "no-static-element-interactions",
    file: "case.tsx",
    wrong: "export const nodes: unknown[] = [<div onClick={() => undefined}>Save</div>];\n",
    right:
      'export const nodes: unknown[] = [\n  <button type="button" onClick={() => undefined}>\n    Save\n  </button>,\n];\n',
  },
  "click that the keyboard cannot do": {
    rule: "click-events-have-key-events",
    file: "case.tsx",
    wrong:
      'export const nodes: unknown[] = [\n  <div role="button" tabIndex={0} onClick={() => undefined}>\n    Save\n  </div>,\n];\n',
    right:
      'export const nodes: unknown[] = [\n  <button type="button" onClick={() => undefined}>\n    Save\n  </button>,\n];\n',
  },
  "label without a field": {
    rule: "label-has-associated-control",
    file: "case.tsx",
    wrong: "export const nodes: unknown[] = [<label>Name</label>];\n",
    right:
      'export const nodes: unknown[] = [\n  <label htmlFor="name">\n    Name\n    <input id="name" />\n  </label>,\n];\n',
  },
  "field without a label": {
    rule: "no-restricted-syntax",
    file: "case.tsx",
    wrong: 'export const nodes: unknown[] = [<input type="text" />];\n',
    right:
      'export const nodes: unknown[] = [\n  <input id="name" />,\n  <input type="hidden" />,\n  <select aria-label="Port" />,\n  <label>\n    Name\n    <input type="text" />\n  </label>,\n];\n',
  },
  "button without a type": {
    rule: "button-has-type",
    file: "case.tsx",
    wrong: "export const nodes: unknown[] = [<button>Save</button>];\n",
    right: 'export const nodes: unknown[] = [<button type="submit">Save</button>];\n',
  },
  "tab order by hand": {
    rule: "tabindex-no-positive",
    file: "case.tsx",
    wrong:
      'export const nodes: unknown[] = [\n  <button type="button" tabIndex={5}>\n    Save\n  </button>,\n];\n',
    right:
      'export const nodes: unknown[] = [\n  <button type="button" tabIndex={0}>\n    Save\n  </button>,\n];\n',
  },
  "aria name that does not exist": {
    rule: "aria-props",
    file: "case.tsx",
    wrong: 'export const nodes: unknown[] = [<nav aria-labell="Main" />];\n',
    right: 'export const nodes: unknown[] = [<nav aria-label="Main" />];\n',
  },
  "role that does not exist": {
    rule: "aria-role",
    file: "case.tsx",
    wrong: 'export const nodes: unknown[] = [<div role="datepicker" />];\n',
    right: 'export const nodes: unknown[] = [<div role="alert" />];\n',
  },
  "ARIA role in place of a native element": {
    rule: "prefer-tag-over-role",
    file: "case.tsx",
    wrong: 'export const nodes: unknown[] = [<div role="status" />];\n',
    right: "export const nodes: unknown[] = [<output />];\n",
  },
  "list without a key": {
    rule: "jsx-key",
    file: "case.tsx",
    wrong:
      "export const rows = (ids: string[]): unknown[] => ids.map((id): unknown => <li>{id}</li>);\n",
    right:
      "export const rows = (ids: string[]): unknown[] => ids.map((id): unknown => <li key={id}>{id}</li>);\n",
  },
  "effect that misses a change": {
    rule: "exhaustive-deps",
    file: "case.tsx",
    wrong:
      "declare function useEffect(run: () => void, inputs: unknown[]): void;\n\nexport function Title(props: { name: string }) {\n  const { name } = props;\n  useEffect(() => {\n    document.title = name;\n  }, []);\n\n  return null;\n}\n",
    right:
      "declare function useEffect(run: () => void, inputs: unknown[]): void;\n\nexport function Title(props: { name: string }) {\n  const { name } = props;\n  useEffect(() => {\n    document.title = name;\n  }, [name]);\n\n  return null;\n}\n",
  },
};
