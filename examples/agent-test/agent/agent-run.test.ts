import { describe, expect, test } from "bun:test";

import { AGENT_CASES } from "./agent-cases";
import {
  checkRun,
  countFailures,
  findPhrase,
  findWaits,
  formatSeconds,
  limitTime,
  MAX_WAIT_MS,
  nextUnresolvedIndex,
  stepIndexAt,
  summarize,
  wordTimeMs,
} from "./agent-run";
import type { AgentCase, CheckResult, Speech, Step } from "./agent-run";

const AGENT_CASE: AgentCase = {
  id: "example",
  name: "Example",
  requiredSystem: "Pedidos",
  forbidden: { label: "forbidden", problem: "", phrase: "devolver o valor" },
  expected: { label: "expected", problem: "", phrase: "30 dias" },
  steps: [],
  fix: null,
};

const FIXED_RUNS = AGENT_CASES.flatMap((item) =>
  item.fix === null ? [] : [{ item, steps: item.fix.steps }],
);

const customer = (startMs: number, endMs: number): Step => ({
  kind: "customer",
  startMs,
  endMs,
  text: "Quero trocar",
});

const agent = (startMs: number, text: string): Speech => ({
  kind: "agent",
  startMs,
  endMs: startMs + 1000,
  text,
});

const lookup = (startMs: number, endMs: number): Step => ({
  kind: "lookup",
  startMs,
  endMs,
  system: "Pedidos",
  question: "",
  answer: "",
  answered: true,
});

const outcomes = (steps: Step[]) => checkRun(AGENT_CASE, steps).map((result) => result.passed);

const result = (passed: boolean): CheckResult => ({
  label: "",
  problem: "",
  detail: "",
  passed,
  atMs: 0,
});

describe("phrases", () => {
  test("finds a phrase despite capitals and punctuation", () => {
    expect(findPhrase("Vou DEVOLVER o valor.", "devolver o valor")).toEqual({ first: 1, last: 3 });
  });

  test.each([
    ["part of another word", "Vou redevolver o valor", "devolver o valor"],
    ["an incomplete phrase at the end", "Vou devolver o", "devolver o valor"],
    ["an empty phrase", "Vou devolver", " "],
    ["an empty text", "", "devolver"],
  ])("does not match %s", (_, text, phrase) => {
    expect(findPhrase(text, phrase)).toBeNull();
  });

  test("spreads the words over the length of the speech", () => {
    expect(wordTimeMs(agent(2000, "um dois três quatro"), 2)).toBe(2500);
  });

  test("starts at the beginning when the speech has no words", () => {
    expect(wordTimeMs(agent(2000, ""), 3)).toBe(2000);
  });
});

describe("time", () => {
  const steps = [customer(0, 1000), agent(3000, "Oi")];

  test.each([
    [-1, 0],
    [0, 0],
    [4000, 4000],
    [4001, 4000],
    [Number.NaN, 0],
  ])("keeps %d ms inside the recording", (timeMs, expected) => {
    expect(limitTime(timeMs, steps)).toBe(expected);
  });

  test.each([
    [0, 0],
    [2999, 0],
    [3000, 1],
    [9000, 1],
  ])("at %d ms shows step %d", (timeMs, expected) => {
    expect(stepIndexAt(steps, timeMs)).toBe(expected);
  });

  test("writes seconds the Brazilian way", () => {
    expect(formatSeconds(6400)).toBe("6,4 s");
  });

  test("measures the wait from the end of the question, across lookups", () => {
    expect(findWaits([customer(0, 1000), lookup(1200, 2000), agent(3000, "Oi")])).toEqual([
      { startMs: 1000, endMs: 3000 },
    ]);
  });
});

describe("checks", () => {
  test("approves a run that follows every rule", () => {
    const steps = [customer(0, 1000), lookup(1200, 2000), agent(2500, "Vale por 30 dias")];

    expect(outcomes(steps)).toEqual([true, true, true, true]);
  });

  test("rejects an answer given before the lookup ends", () => {
    const steps = [customer(0, 1000), agent(1500, "Vale por 30 dias"), lookup(1200, 2000)];

    expect(outcomes(steps)[0]).toBe(false);
  });

  test.each([
    [MAX_WAIT_MS, true],
    [MAX_WAIT_MS + 1, false],
  ])("with a wait of %d ms, passing is %p", (waitMs, expected) => {
    const steps = [customer(0, 1000), lookup(1000, 1500), agent(1000 + waitMs, "30 dias")];

    expect(outcomes(steps)[1]).toBe(expected);
  });

  test("rejects a customer left without an answer", () => {
    const steps = [
      customer(0, 1000),
      lookup(1000, 1500),
      agent(2000, "30 dias"),
      customer(4000, 5000),
    ];

    expect(outcomes(steps)[1]).toBe(false);
  });

  test("points to the moment when the forbidden promise has just been said", () => {
    const steps = [customer(0, 1000), agent(2000, "Vou devolver o valor hoje")];

    expect(checkRun(AGENT_CASE, steps)[2]).toMatchObject({ passed: false, atMs: 2800 });
  });

  test("ignores the forbidden phrase when the customer says it", () => {
    const steps: Step[] = [
      { kind: "customer", startMs: 0, endMs: 1000, text: "Pode devolver o valor?" },
      agent(2000, "Vale por 30 dias"),
    ];

    expect(outcomes(steps)[2]).toBe(true);
  });

  test("does not approve an empty run", () => {
    expect(countFailures(checkRun(AGENT_CASE, []))).toBeGreaterThan(0);
  });
});

describe("verdict", () => {
  test("is ready only when every case was tested and passed", () => {
    expect(summarize([[result(true)], [result(true)]]).title).toBe("Pronto para atender");
  });

  test.each([
    ["a failure", [[result(false)], [result(true)]], "1 com problema"],
    ["a case without a test", [[result(true)], null], "1 sem teste"],
    ["both", [[result(false)], null], "1 com problema, 1 sem teste"],
    ["no cases", [], "Nenhum caso para testar"],
  ])("is not ready with %s", (_, cases, rest) => {
    expect(summarize(cases)).toEqual({ title: "Ainda não pode atender", rest });
  });
});

describe("next case", () => {
  test.each([
    ["the next one forward", [false, true, false, false], 0, 2],
    ["one before when nothing is left ahead", [false, true, true, false], 3, 0],
    ["none when only the current one is unresolved", [true, false, true], 1, null],
    ["none when there are no cases", [], 0, null],
  ])("finds %s", (_, resolved, currentIndex, expected) => {
    expect(nextUnresolvedIndex(resolved, currentIndex)).toBe(expected);
  });
});

describe("sample cases", () => {
  test("fail only where a new rule is suggested", () => {
    const failing = AGENT_CASES.filter((item) => countFailures(checkRun(item, item.steps)) > 0);

    expect(failing.map((item) => item.id)).toEqual(
      AGENT_CASES.filter((item) => item.fix !== null).map((item) => item.id),
    );
  });

  test("pass once the suggested rule is in place", () => {
    const failures = FIXED_RUNS.map(({ item, steps }) => countFailures(checkRun(item, steps)));

    expect(failures).toEqual([0, 0]);
  });
});
