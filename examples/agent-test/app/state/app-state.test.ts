import { describe, expect, test } from "bun:test";

import { checkRun, countFailures } from "../../agent/agent-run";
import { formatAgo } from "../elements/dates";
import {
  addToHistory,
  createInitialState,
  filterCases,
  filterToParams,
  matchesQuery,
  MAX_HISTORY,
  parseFilter,
  parseSavedState,
  readinessOf,
  situationOf,
} from "./app-state";
import type { CaseFilter, HistoryEntry, Situation } from "./app-state";
import { CATALOG } from "./catalog";
import type { CatalogCase } from "./catalog";

const NOW_MS = Date.UTC(2026, 11, 28, 15);
const EVERYTHING: CaseFilter = { query: "", situation: null, topic: null };
const FIXED_RUNS = CATALOG.flatMap((item) =>
  item.fix === null ? [] : [{ id: item.id, item, steps: item.fix.steps }],
);

const entry = (failures: number): HistoryEntry => ({
  caseId: "troca",
  finishedAtMs: NOW_MS,
  failures,
});

const names = (filter: Partial<CaseFilter>) =>
  filterCases({ ...EVERYTHING, ...filter }, () => "passed").map((item) => item.id);

const onlyPessoaFails = (item: CatalogCase): Situation =>
  item.id === "pessoa" ? "failed" : "passed";

describe("saved state", () => {
  const valid = createInitialState(NOW_MS);

  test("comes back the same after being saved", () => {
    expect(parseSavedState(JSON.stringify(valid))).toEqual(valid);
  });

  test("accepts the last date that exists", () => {
    const history = [{ ...entry(0), finishedAtMs: 8.64e15 }];

    expect(parseSavedState(JSON.stringify({ ...valid, history }))?.history).toEqual(history);
  });

  test.each([
    ["nothing was saved", null],
    ["the text is not JSON", "{"],
    ["the JSON is not an object", "null"],
    ["a field is missing", "{}"],
    ["a case does not exist", JSON.stringify({ ...valid, testedIds: ["unknown"] })],
    ["a rule does not exist", JSON.stringify({ ...valid, ruleIds: [1] })],
    ["the wait is not an option", JSON.stringify({ ...valid, maxWaitSeconds: 0 })],
    ["the text size is not a yes or no", JSON.stringify({ ...valid, hasLargeText: "yes" })],
    [
      "a date is negative",
      JSON.stringify({ ...valid, history: [{ ...entry(0), finishedAtMs: -1 }] }),
    ],
    [
      "a date is after the last one that exists",
      JSON.stringify({ ...valid, history: [{ ...entry(0), finishedAtMs: 8.64e15 + 1 }] }),
    ],
    [
      "the history is too long",
      JSON.stringify({
        ...valid,
        history: Array.from({ length: MAX_HISTORY + 1 }, () => entry(0)),
      }),
    ],
  ])("is refused when %s", (_, text) => {
    expect(parseSavedState(text)).toBeNull();
  });

  test("keeps the newest history entries up to the limit", () => {
    const full = Array.from({ length: MAX_HISTORY }, () => entry(0));
    const history = addToHistory(full, entry(2));

    expect([history.length, history[0]?.failures]).toEqual([MAX_HISTORY, 2]);
  });
});

describe("search", () => {
  test.each([
    ["without accents", "cobranca", "Cobrança em dobro"],
    ["with capitals", "CUPOM", "Cupom vencido"],
    ["with the words in another order", "vencido cupom", "Cupom vencido"],
    ["with an empty query", "  ", "Cupom vencido"],
  ])("finds text %s", (_, query, text) => {
    expect(matchesQuery(query, [text])).toBe(true);
  });

  test("needs every word", () => {
    expect(matchesQuery("cupom vestido", ["Cupom vencido"])).toBe(false);
  });

  test("looks inside the conversation too", () => {
    expect(names({ query: "costura" })).toEqual(["defeito"]);
  });
});

describe("filter", () => {
  test("combines the topic and the search", () => {
    expect(names({ topic: "Pagamentos", query: "vestido" })).toEqual(["cobranca"]);
  });

  test("returns an empty list when nothing matches", () => {
    expect(names({ query: "helicóptero" })).toEqual([]);
  });

  test("puts what needs attention first", () => {
    const order = filterCases(EVERYTHING, onlyPessoaFails);

    expect(order[0]?.id).toBe("pessoa");
  });

  test("survives a trip through the address", () => {
    const filter: CaseFilter = { query: "preço & prazo", situation: "failed", topic: "Trocas" };

    expect(parseFilter(filterToParams(filter))).toEqual(filter);
  });

  test("ignores unknown values in the address", () => {
    const params = new URLSearchParams("situacao=constructor&assunto=Tudo");

    expect(parseFilter(params)).toEqual(EVERYTHING);
  });
});

describe("catalog", () => {
  test("has no repeated case", () => {
    expect(new Set(CATALOG.map((item) => item.id)).size).toBe(CATALOG.length);
  });

  test("fails only where a rule is suggested", () => {
    const failing = CATALOG.filter((item) => countFailures(checkRun(item, item.steps)) > 0);

    expect(failing.map((item) => item.id)).toEqual(FIXED_RUNS.map((run) => run.id));
  });

  test.each(FIXED_RUNS)("$id passes with the suggested rule", ({ item, steps }) => {
    expect(countFailures(checkRun(item, steps))).toBe(0);
  });

  test("a shorter wait limit can turn a pass into a failure", () => {
    const item = CATALOG.find((candidate) => candidate.id === "troca");

    expect(item).toBeDefined();
    expect(
      CATALOG.map((candidate) => countFailures(checkRun(candidate, candidate.steps, 1))),
    ).not.toContain(0);
  });
});

describe("situation", () => {
  test("is untested without results", () => {
    expect(situationOf(null, false)).toBe("untested");
  });

  test("is running even when there is an older result", () => {
    expect(situationOf([], true)).toBe("running");
  });

  test("is passed when nothing failed", () => {
    expect(situationOf([], false)).toBe("passed");
  });
});

describe("readiness of the agent", () => {
  test.each<[string, Situation[], ReturnType<typeof readinessOf>]>([
    ["ready only when every case passed", ["passed", "passed"], "passed"],
    ["not ready while a test is running", ["passed", "running"], "running"],
    ["not ready with a failure, even during a test", ["running", "failed"], "failed"],
    ["not ready with a case that was never tested", ["passed", "untested"], "failed"],
    ["not ready without any case", [], "failed"],
  ])("is %s", (_, situations, expected) => {
    expect(readinessOf(situations)).toBe(expected);
  });
});

describe("time since a test", () => {
  test.each([
    [0, "agora"],
    [59, "agora"],
    [60, "há 1 minuto"],
    [59 * 60, "há 59 minutos"],
    [60 * 60, "há 1 hora"],
    [23 * 60 * 60, "há 23 horas"],
    [24 * 60 * 60, "ontem"],
    [3 * 24 * 60 * 60, "há 3 dias"],
  ])("%d seconds ago is written as %s", (seconds, expected) => {
    expect(formatAgo(NOW_MS, NOW_MS - seconds * 1000)).toBe(expected);
  });

  test("does not talk about the future when the clock changed", () => {
    expect(formatAgo(NOW_MS, NOW_MS + 90_000)).toBe("agora");
  });
});
