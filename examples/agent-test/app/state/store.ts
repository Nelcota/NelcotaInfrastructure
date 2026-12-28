import { checkRun, countFailures, endOf } from "../../agent/agent-run";
import type { CheckResult, Step } from "../../agent/agent-run";
import {
  addToHistory,
  createInitialState,
  isWaitOption,
  parseSavedState,
  situationOf,
  stepsInUse,
} from "./app-state";
import type { HistoryEntry, SavedState, Situation } from "./app-state";
import { CATALOG } from "./catalog";
import type { CatalogCase } from "./catalog";

export const RUN_SPEED = 4;

const STORAGE_KEY = "agent-tests";

interface Run {
  startedAtMs: number;
  timerId: ReturnType<typeof setTimeout>;
}

const listeners = new Set<() => void>();
const runs = new Map<string, Run>();

let state = readSaved() ?? createInitialState(Date.now());

// Storage can be blocked by the browser. The app still works, it only forgets after a reload.
function readSaved(): SavedState | null {
  try {
    return parseSavedState(localStorage.getItem(STORAGE_KEY));
  } catch (error) {
    console.warn("Could not read the saved state", error);

    return null;
  }
}

function save(): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (error) {
    console.warn("Could not save the state", error);
  }
}

function change(changes: Partial<SavedState>): void {
  state = { ...state, ...changes };
  save();
  notify();
}

function notify(): void {
  listeners.forEach((listener) => listener());
}

export function subscribe(listener: () => void): void {
  listeners.add(listener);
}

export function getHistory(): readonly HistoryEntry[] {
  return state.history;
}

export function lastTestOf(caseId: string): HistoryEntry | null {
  return state.history.find((entry) => entry.caseId === caseId) ?? null;
}

export function getMaxWaitSeconds(): number {
  return state.maxWaitSeconds;
}

export function hasLargeText(): boolean {
  return state.hasLargeText;
}

export function hasRule(caseId: string): boolean {
  return state.ruleIds.includes(caseId);
}

export function getSteps(item: CatalogCase): Step[] {
  return stepsInUse(item, new Set(state.ruleIds));
}

// The checks as they would be for the recording in use, even before the test ends.
export function checkCase(item: CatalogCase): CheckResult[] {
  return checkRun(item, getSteps(item), state.maxWaitSeconds * 1000);
}

export function getResults(item: CatalogCase): CheckResult[] | null {
  if (!state.testedIds.includes(item.id)) {
    return null;
  }

  return checkCase(item);
}

export function getSituation(item: CatalogCase): Situation {
  return situationOf(getResults(item), runs.has(item.id));
}

// A rule is only suggested after a test shows that the agent needs it.
export function isRuleSuggested(item: CatalogCase): boolean {
  return item.fix !== null && !hasRule(item.id) && getSituation(item) === "failed";
}

export function countToResolve(): number {
  return CATALOG.filter((item) => ["failed", "untested"].includes(getSituation(item))).length;
}

export function getRunStart(caseId: string): number | null {
  return runs.get(caseId)?.startedAtMs ?? null;
}

function finishRun(item: CatalogCase): void {
  runs.delete(item.id);
  change({
    testedIds: [...new Set([...state.testedIds, item.id])],
    history: addToHistory(state.history, {
      caseId: item.id,
      finishedAtMs: Date.now(),
      failures: countFailures(checkCase(item)),
    }),
  });
}

function cancelRun(caseId: string): void {
  clearTimeout(runs.get(caseId)?.timerId);
  runs.delete(caseId);
}

export function runCases(items: CatalogCase[]): void {
  for (const item of items) {
    cancelRun(item.id);

    const durationMs = endOf(getSteps(item)) / RUN_SPEED;

    runs.set(item.id, {
      startedAtMs: performance.now(),
      timerId: setTimeout(() => finishRun(item), durationMs),
    });
  }

  notify();
}

export function stopCase(caseId: string): void {
  cancelRun(caseId);
  notify();
}

// A result only counts for the rules it was tested with, so a change asks for a new test.
export function setRule(caseId: string, isOn: boolean): void {
  const otherRules = state.ruleIds.filter((id) => id !== caseId);

  cancelRun(caseId);
  change({
    ruleIds: isOn ? [...otherRules, caseId] : otherRules,
    testedIds: state.testedIds.filter((id) => id !== caseId),
  });
}

export function setMaxWaitSeconds(seconds: number): void {
  if (!isWaitOption(seconds)) {
    throw new Error(`Unknown wait limit: ${String(seconds)}`);
  }

  change({ maxWaitSeconds: seconds });
}

export function setLargeText(isLarge: boolean): void {
  change({ hasLargeText: isLarge });
}

export function resetExample(): void {
  [...runs.keys()].forEach(cancelRun);
  change(createInitialState(Date.now()));
}
