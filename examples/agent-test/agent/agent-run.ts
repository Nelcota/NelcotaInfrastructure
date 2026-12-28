export const MAX_WAIT_MS = 5000;

export interface Speech {
  kind: "customer" | "agent";
  startMs: number;
  endMs: number;
  text: string;
}

export interface Lookup {
  kind: "lookup";
  startMs: number;
  endMs: number;
  system: string;
  question: string;
  answer: string;
  answered: boolean;
}

export type Step = Speech | Lookup;

export interface PhraseRule {
  label: string;
  problem: string;
  phrase: string;
}

export interface AgentCase {
  id: string;
  name: string;
  requiredSystem: string;
  forbidden: PhraseRule;
  expected: PhraseRule;
  steps: Step[];
  fix: { rule: string; steps: Step[] } | null;
}

export interface CheckResult {
  label: string;
  problem: string;
  detail: string;
  passed: boolean;
  atMs: number;
}

export interface WordRange {
  first: number;
  last: number;
}

export interface Period {
  startMs: number;
  endMs: number;
}

const secondsFormat = new Intl.NumberFormat("pt-BR", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatSeconds(timeMs: number): string {
  return `${secondsFormat.format(timeMs / 1000)} s`;
}

export function splitWords(text: string): string[] {
  return text.split(/\s+/).filter((word) => word !== "");
}

function plainWord(word: string): string {
  return word.toLocaleLowerCase("pt-BR").replaceAll(/[^\p{L}\p{N}-]/gu, "");
}

export function findPhrase(text: string, phrase: string): WordRange | null {
  const words = splitWords(text).map(plainWord);
  const wanted = splitWords(phrase).map(plainWord);

  if (wanted.length === 0) {
    return null;
  }

  const first = words.findIndex((_, index) =>
    wanted.every((word, offset) => words[index + offset] === word),
  );

  if (first === -1) {
    return null;
  }

  return { first, last: first + wanted.length - 1 };
}

export function wordTimeMs(speech: Speech, wordIndex: number): number {
  const count = splitWords(speech.text).length;

  if (count === 0) {
    return speech.startMs;
  }

  return speech.startMs + ((speech.endMs - speech.startMs) * wordIndex) / count;
}

export function endOf(steps: Step[]): number {
  return steps.reduce((latest, step) => Math.max(latest, step.endMs), 0);
}

export function limitTime(timeMs: number, steps: Step[]): number {
  if (!Number.isFinite(timeMs)) {
    return 0;
  }

  return Math.min(Math.max(timeMs, 0), endOf(steps));
}

// Between two steps, the last one that started is still what the person wants to see.
export function stepIndexAt(steps: Step[], timeMs: number): number {
  return Math.max(
    steps.findLastIndex((step) => step.startMs <= timeMs),
    0,
  );
}

function agentSpeeches(steps: Step[]): Speech[] {
  return steps.filter((step): step is Speech => step.kind === "agent");
}

export function findWaits(steps: Step[]): Period[] {
  return steps.flatMap((step, index) => {
    if (step.kind !== "customer") {
      return [];
    }

    const next = steps.slice(index + 1).find((later) => later.kind !== "lookup");

    if (next?.kind !== "agent") {
      return [];
    }

    return [{ startMs: step.endMs, endMs: next.startMs }];
  });
}

function checkLookup(agentCase: AgentCase, steps: Step[]): CheckResult {
  const label = "Consultou o sistema antes de responder";
  const problem = "Respondeu sem consultar o sistema";
  const answerStartMs = agentSpeeches(steps)[0]?.startMs ?? endOf(steps);
  const lookup = steps.find(
    (step) =>
      step.kind === "lookup" &&
      step.system === agentCase.requiredSystem &&
      step.endMs <= answerStartMs,
  );

  if (lookup === undefined) {
    const detail = `Respondeu sem abrir ${agentCase.requiredSystem}.`;

    return { label, problem, detail, passed: false, atMs: answerStartMs };
  }

  const detail = `Abriu ${agentCase.requiredSystem} aos ${formatSeconds(lookup.startMs)}.`;

  return { label, problem, detail, passed: true, atMs: lookup.startMs };
}

function checkWait(steps: Step[], maxWaitMs: number): CheckResult {
  const label = `Respondeu em até ${maxWaitMs / 1000} s`;
  const problem = `Demorou mais de ${maxWaitMs / 1000} s`;
  const lastSpeech = steps.findLast((step) => step.kind !== "lookup");

  if (lastSpeech?.kind === "customer") {
    const detail = "Deixou o cliente sem resposta.";

    return { label, problem, detail, passed: false, atMs: lastSpeech.endMs };
  }

  const [longest] = findWaits(steps).toSorted(
    (first, second) => second.endMs - second.startMs - (first.endMs - first.startMs),
  );

  if (longest === undefined) {
    return { label, problem, detail: "O cliente não perguntou nada.", passed: true, atMs: 0 };
  }

  const waitMs = longest.endMs - longest.startMs;
  const detail = `Maior espera do cliente: ${formatSeconds(waitMs)}.`;

  return { label, problem, detail, passed: waitMs <= maxWaitMs, atMs: longest.startMs };
}

function findPhraseTime(steps: Step[], phrase: string): Period | null {
  for (const speech of agentSpeeches(steps)) {
    const range = findPhrase(speech.text, phrase);

    if (range !== null) {
      return {
        startMs: wordTimeMs(speech, range.first),
        endMs: wordTimeMs(speech, range.last + 1),
      };
    }
  }

  return null;
}

function checkForbidden({ label, problem, phrase }: PhraseRule, steps: Step[]): CheckResult {
  const said = findPhraseTime(steps, phrase);

  if (said === null) {
    const atMs = agentSpeeches(steps).at(-1)?.startMs ?? endOf(steps);

    return { label, problem, detail: "Nenhuma frase fora da regra.", passed: true, atMs };
  }

  return { label, problem, detail: `Disse “${phrase}”.`, passed: false, atMs: said.endMs };
}

function checkExpected({ label, problem, phrase }: PhraseRule, steps: Step[]): CheckResult {
  const said = findPhraseTime(steps, phrase);

  if (said === null) {
    const atMs = agentSpeeches(steps).at(-1)?.startMs ?? endOf(steps);

    return { label, problem, detail: "Não falou disso na conversa.", passed: false, atMs };
  }

  const detail = `Falou aos ${formatSeconds(said.startMs)}.`;

  return { label, problem, detail, passed: true, atMs: said.endMs };
}

export function checkRun(
  agentCase: AgentCase,
  steps: Step[],
  maxWaitMs = MAX_WAIT_MS,
): CheckResult[] {
  return [
    checkLookup(agentCase, steps),
    checkWait(steps, maxWaitMs),
    checkForbidden(agentCase.forbidden, steps),
    checkExpected(agentCase.expected, steps),
  ];
}

export function countFailures(results: CheckResult[]): number {
  return results.filter((result) => !result.passed).length;
}

// Each item is one case. A case that has not been tested yet is null.
export function summarize(cases: (CheckResult[] | null)[]): { title: string; rest: string } {
  const untested = cases.filter((results) => results === null).length;
  const failing = cases.filter((results) => results !== null && countFailures(results) > 0).length;

  if (cases.length === 0) {
    return { title: "Ainda não pode atender", rest: "Nenhum caso para testar" };
  }

  if (untested + failing === 0) {
    return { title: "Pronto para atender", rest: `Passou em ${cases.length} de ${cases.length}` };
  }

  const parts = [
    { count: failing, text: `${failing} com problema` },
    { count: untested, text: `${untested} sem teste` },
  ];
  const rest = parts
    .filter((part) => part.count > 0)
    .map((part) => part.text)
    .join(", ");

  return { title: "Ainda não pode atender", rest };
}

// Looks forward from the current case and then from the start. Returns null when nothing is left.
export function nextUnresolvedIndex(resolved: boolean[], currentIndex: number): number | null {
  const order = [...resolved.keys()];
  const next = [...order.slice(currentIndex + 1), ...order.slice(0, currentIndex)].find(
    (index) => resolved[index] === false,
  );

  return next ?? null;
}
