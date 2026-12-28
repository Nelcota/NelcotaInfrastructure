import { addShape, createElement } from "../../page";
import { countFailures } from "./agent-run";
import type { CheckResult } from "./agent-run";

const ICONS = {
  passed: "M4 10.5l4 4 8-9",
  failed: "M10 4v7.5M10 15.2v.3",
  pending: "M6 10h8",
};

type Outcome = keyof typeof ICONS;

export function outcomeOf(results: CheckResult[] | null): Outcome {
  if (results === null) {
    return "pending";
  }

  return countFailures(results) === 0 ? "passed" : "failed";
}

export function outcomeText(results: CheckResult[] | null): string {
  if (results === null) {
    return "Sem teste";
  }

  const failures = countFailures(results);

  if (failures === 0) {
    return "Passou";
  }

  return failures === 1 ? "1 falha" : `${failures} falhas`;
}

export function createIcon(outcome: Outcome): SVGElement {
  const icon = addShape(createElement("span", ""), "svg", {
    class: `outcome ${outcome}`,
    viewBox: "0 0 20 20",
    "aria-hidden": "true",
  });
  addShape(icon, "path", { d: ICONS[outcome] });

  return icon;
}
