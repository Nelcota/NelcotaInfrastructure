import { checkRun, countFailures } from "../../agent/agent-run";
import type { CheckResult, Step } from "../../agent/agent-run";
import { CATALOG, findCatalogCase, TOPICS } from "./catalog";
import type { CatalogCase, Topic } from "./catalog";

export const WAIT_OPTIONS_SECONDS = [3, 5, 8, 10] as const;
export const MAX_HISTORY = 100;
export const MAX_QUERY_LENGTH = 80;

const DEFAULT_WAIT_SECONDS = 5;
const MINUTE_MS = 60_000;

// The last moment that a Date can hold. After it, writing the date throws.
const MAX_DATE_MS = 8_640_000_000_000_000;
const UNTESTED_IDS = new Set(["sistema-fora", "defeito"]);

export type Situation = "running" | "failed" | "untested" | "passed";

export interface HistoryEntry {
  caseId: string;
  finishedAtMs: number;
  failures: number;
}

export interface SavedState {
  testedIds: string[];
  ruleIds: string[];
  history: HistoryEntry[];
  maxWaitSeconds: number;
  hasLargeText: boolean;
}

export interface CaseFilter {
  query: string;
  situation: Situation | null;
  topic: Topic | null;
}

export const EMPTY_FILTER: CaseFilter = { query: "", situation: null, topic: null };

export function createInitialState(nowMs: number): SavedState {
  const tested = CATALOG.filter((item) => !UNTESTED_IDS.has(item.id));

  return {
    testedIds: tested.map((item) => item.id),
    ruleIds: [],
    history: tested.map((item, index) => ({
      caseId: item.id,
      finishedAtMs: nowMs - (index * 47 + 18) * MINUTE_MS,
      failures: countFailures(checkRun(item, item.steps)),
    })),
    maxWaitSeconds: DEFAULT_WAIT_SECONDS,
    hasLargeText: false,
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isKnownId(value: unknown): value is string {
  return typeof value === "string" && findCatalogCase(value) !== null;
}

function isHistoryEntry(value: unknown): value is HistoryEntry {
  if (!isRecord(value) || !isKnownId(value["caseId"])) {
    return false;
  }

  const { finishedAtMs, failures } = value;

  return (
    Number.isSafeInteger(finishedAtMs) &&
    Number(finishedAtMs) >= 0 &&
    Number(finishedAtMs) <= MAX_DATE_MS &&
    Number.isSafeInteger(failures) &&
    Number(failures) >= 0
  );
}

export function isWaitOption(value: unknown): value is number {
  return WAIT_OPTIONS_SECONDS.some((option) => option === value);
}

function isListOf<Item>(value: unknown, isItem: (item: unknown) => item is Item): value is Item[] {
  return Array.isArray(value) && value.every(isItem);
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

// The browser storage can be edited or come from an older version. Anything strange is refused.
export function parseSavedState(text: string | null): SavedState | null {
  if (text === null) {
    return null;
  }

  const saved = parseJson(text);

  if (!isRecord(saved)) {
    return null;
  }

  const { testedIds, ruleIds, history, maxWaitSeconds, hasLargeText } = saved;

  if (!isListOf(testedIds, isKnownId) || !isListOf(ruleIds, isKnownId)) {
    return null;
  }

  if (!isListOf(history, isHistoryEntry) || history.length > MAX_HISTORY) {
    return null;
  }

  if (!isWaitOption(maxWaitSeconds) || typeof hasLargeText !== "boolean") {
    return null;
  }

  return { testedIds, ruleIds, history, maxWaitSeconds, hasLargeText };
}

export function addToHistory(history: HistoryEntry[], entry: HistoryEntry): HistoryEntry[] {
  return [entry, ...history].slice(0, MAX_HISTORY);
}

export function stepsInUse(item: CatalogCase, ruleIds: ReadonlySet<string>): Step[] {
  if (item.fix !== null && ruleIds.has(item.id)) {
    return item.fix.steps;
  }

  return item.steps;
}

export function situationOf(results: CheckResult[] | null, isRunning: boolean): Situation {
  if (isRunning) {
    return "running";
  }

  if (results === null) {
    return "untested";
  }

  return countFailures(results) === 0 ? "passed" : "failed";
}

// Says if the agent can talk to real customers, looking at every case together.
export function readinessOf(situations: Situation[]): "passed" | "running" | "failed" {
  if (situations.length === 0 || situations.some((item) => ["failed", "untested"].includes(item))) {
    return "failed";
  }

  return situations.includes("running") ? "running" : "passed";
}

// Makes "preço" and "PRECO" the same, so nobody needs to type accents to find something.
export function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replaceAll(/\p{Diacritic}/gu, "")
    .toLocaleLowerCase("pt-BR")
    .trim();
}

export function matchesQuery(query: string, texts: string[]): boolean {
  const words = normalizeText(query.slice(0, MAX_QUERY_LENGTH))
    .split(/\s+/)
    .filter((word) => word !== "");
  const content = normalizeText(texts.join(" "));

  return words.every((word) => content.includes(word));
}

export function searchTextsOf(item: CatalogCase): string[] {
  const spoken = item.steps.flatMap((step) => (step.kind === "lookup" ? [] : [step.text]));

  return [item.name, item.topic, ...spoken];
}

const SITUATION_ORDER: Record<Situation, number> = {
  running: 0,
  failed: 1,
  untested: 2,
  passed: 3,
};

// What needs attention comes first.
export function filterCases(
  filter: CaseFilter,
  getSituation: (item: CatalogCase) => Situation,
): CatalogCase[] {
  return CATALOG.filter(
    (item) =>
      (filter.topic === null || item.topic === filter.topic) &&
      (filter.situation === null || getSituation(item) === filter.situation) &&
      matchesQuery(filter.query, searchTextsOf(item)),
  ).toSorted(
    (first, second) => SITUATION_ORDER[getSituation(first)] - SITUATION_ORDER[getSituation(second)],
  );
}

function parseSituation(value: string | null): Situation | null {
  switch (value) {
    case "failed":
    case "untested":
    case "passed":
      return value;
    default:
      return null;
  }
}

// The filter lives in the address, so it survives a reload and can be shared.
export function parseFilter(params: URLSearchParams): CaseFilter {
  return {
    query: (params.get("busca") ?? "").slice(0, MAX_QUERY_LENGTH),
    situation: parseSituation(params.get("situacao")),
    topic: TOPICS.find((topic) => topic === params.get("assunto")) ?? null,
  };
}

export function filterToParams(filter: CaseFilter): URLSearchParams {
  const params = new URLSearchParams();

  if (filter.query.trim() !== "") {
    params.set("busca", filter.query);
  }

  if (filter.situation !== null) {
    params.set("situacao", filter.situation);
  }

  if (filter.topic !== null) {
    params.set("assunto", filter.topic);
  }

  return params;
}
