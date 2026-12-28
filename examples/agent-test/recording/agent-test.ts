import { createElement, createRadio, getElement } from "../../page";
import { AGENT_CASES } from "../agent/agent-cases";
import {
  checkRun,
  countFailures,
  endOf,
  findPhrase,
  formatSeconds,
  limitTime,
  splitWords,
  stepIndexAt,
  summarize,
  wordTimeMs,
} from "../agent/agent-run";
import type { AgentCase, CheckResult, Step } from "../agent/agent-run";
import { createIcon, outcomeOf, outcomeText } from "../agent/outcome";
import { drawRecording } from "./recording";

const RUN_SPEED = 4;
const FIRST_CASE_ID = "reembolso";
const UNTESTED_CASE_ID = "sistema-fora";

interface Moment {
  element: HTMLElement;
  words: HTMLElement[];
  clip: HTMLElement | SVGElement;
}

const byId = (id: string) => getElement(id, HTMLElement);
const track = byId("track");
const slider = getElement("playhead", HTMLInputElement);
const runButton = getElement("run", HTMLButtonElement);
const addRuleButton = getElement("add-rule", HTMLButtonElement);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const state = {
  caseId: FIRST_CASE_ID,
  playheadMs: 0,
  testedIds: new Set(AGENT_CASES.map((item) => item.id).filter((id) => id !== UNTESTED_CASE_ID)),
  ruleIds: new Set<string>(),
  frameId: null as number | null,
};

let moments: Moment[] = [];

function findCase(id: string): AgentCase | undefined {
  return AGENT_CASES.find((item) => item.id === id);
}

function selectedCase(): AgentCase {
  const agentCase = findCase(state.caseId);

  if (agentCase === undefined) {
    throw new Error(`Unknown case: ${state.caseId}`);
  }

  return agentCase;
}

function stepsOf(agentCase: AgentCase): Step[] {
  if (agentCase.fix !== null && state.ruleIds.has(agentCase.id)) {
    return agentCase.fix.steps;
  }

  return agentCase.steps;
}

function resultsOf(agentCase: AgentCase): CheckResult[] | null {
  if (!state.testedIds.has(agentCase.id)) {
    return null;
  }

  return checkRun(agentCase, stepsOf(agentCase));
}

// Moment under the playhead

function speakerOf(step: Step): string {
  switch (step.kind) {
    case "customer":
      return "Cliente";
    case "agent":
      return "Agente";
    case "lookup":
      return `Agente consulta ${step.system}: ${step.question}`;
  }
}

function createMoment(step: Step, clip: HTMLElement | SVGElement, brokenPhrase: string): Moment {
  const element = createElement("div", "moment-step");
  const text = step.kind === "lookup" ? step.answer : step.text;
  const broken = step.kind === "agent" ? findPhrase(text, brokenPhrase) : null;
  const line = createElement("p", "moment-text");
  const words = splitWords(text).map((word, index) => {
    const isBroken = broken !== null && index >= broken.first && index <= broken.last;

    return createElement("span", isBroken ? "broken" : "", word);
  });

  words.forEach((word) => line.append(word, " "));
  element.append(createElement("p", "moment-speaker", speakerOf(step)), line);

  return { element, words, clip };
}

function wordsSaid(step: Step, wordCount: number): number {
  if (step.kind === "lookup") {
    return state.playheadMs >= step.endMs ? wordCount : 0;
  }

  return Array.from({ length: wordCount }, (_, index) => wordTimeMs(step, index)).filter(
    (startMs) => startMs < state.playheadMs,
  ).length;
}

function movePlayhead(timeMs: number): void {
  const steps = stepsOf(selectedCase());
  const currentIndex = stepIndexAt(steps, timeMs);
  const step = steps[currentIndex];
  const moment = moments[currentIndex];

  if (step === undefined || moment === undefined) {
    return;
  }

  state.playheadMs = limitTime(timeMs, steps);
  track.style.setProperty("--progress", String(state.playheadMs / endOf(steps)));
  slider.value = String(state.playheadMs);
  byId("clock-now").textContent = formatSeconds(state.playheadMs);

  moments.forEach((item, index) => {
    item.element.classList.toggle("current", index === currentIndex);
    item.clip.classList.toggle("current", index === currentIndex);
  });

  const said = wordsSaid(step, moment.words.length);
  moment.words.forEach((word, index) => word.classList.toggle("said", index < said));

  const spoken = step.kind === "lookup" ? step.answer : step.text;
  slider.setAttribute(
    "aria-valuetext",
    `${formatSeconds(state.playheadMs)}. ${speakerOf(step)}: ${spoken}`,
  );
}

// Parts of the screen

function updateVerdict(): void {
  const { title, rest } = summarize(AGENT_CASES.map(resultsOf));

  byId("verdict").replaceChildren(`${title} `, createElement("span", "", rest));
}

function updateCases(): void {
  for (const agentCase of AGENT_CASES) {
    const results = resultsOf(agentCase);

    byId(`case-${agentCase.id}`).replaceChildren(
      createIcon(outcomeOf(results)),
      outcomeText(results),
    );
  }
}

function createCheck(result: CheckResult): HTMLElement {
  const item = createElement("li", "");
  const button = createElement("button", "check");
  const text = createElement("span", "check-text");

  text.append(
    createElement("span", "check-label", result.label),
    createElement("span", "check-detail", result.detail),
  );
  button.setAttribute("type", "button");
  button.append(
    createIcon(result.passed ? "passed" : "failed"),
    createElement("span", "visually-hidden", result.passed ? "Passou:" : "Falhou:"),
    text,
  );
  button.addEventListener("click", () => {
    movePlayhead(result.atMs);
    byId("moments").scrollIntoView({ block: "nearest" });
  });
  item.append(button);

  return item;
}

function createPendingCheck(result: CheckResult, detail: string): HTMLElement {
  const item = createElement("li", "check waiting");
  const text = createElement("span", "check-text");

  text.append(
    createElement("span", "check-label", result.label),
    createElement("span", "check-detail", detail),
  );
  item.append(createIcon("pending"), text);

  return item;
}

function updateChecks(agentCase: AgentCase, isRunning: boolean): void {
  const results = isRunning ? null : resultsOf(agentCase);

  if (results !== null) {
    byId("checks").replaceChildren(...results.map(createCheck));

    return;
  }

  const detail = isRunning ? "Conferindo" : "Esperando o teste";
  const pending = checkRun(agentCase, stepsOf(agentCase));

  byId("checks").replaceChildren(...pending.map((result) => createPendingCheck(result, detail)));
}

function noFixText(results: CheckResult[] | null): string {
  if (results === null) {
    return "Se o agente errar, uma regra para corrigir aparece aqui.";
  }

  return "Nada para corrigir. O agente seguiu as regras neste caso.";
}

function updateFix(agentCase: AgentCase): void {
  const hasRule = state.ruleIds.has(agentCase.id);
  const results = resultsOf(agentCase);
  const hasFailed = results !== null && countFailures(results) > 0;

  addRuleButton.hidden = agentCase.fix === null || !(hasFailed || hasRule);
  byId("fix-text").textContent = addRuleButton.hidden
    ? noFixText(results)
    : `Dê esta regra ao agente: “${agentCase.fix?.rule ?? ""}”`;
  addRuleButton.disabled = hasRule;
  addRuleButton.textContent = hasRule ? "Regra adicionada" : "Adicionar regra";
}

function runText(isRunning: boolean, isTested: boolean): string {
  if (isRunning) {
    return "Parar teste";
  }

  return isTested ? "Rodar de novo" : "Rodar teste";
}

function updateRecorder(agentCase: AgentCase, isRunning: boolean): void {
  const isTested = state.testedIds.has(agentCase.id);
  const hasRecording = isRunning || isTested;
  const steps = hasRecording ? stepsOf(agentCase) : [];
  const { phrase } = agentCase.forbidden;
  const clips = drawRecording(byId("recording"), steps, phrase);

  moments = steps.flatMap((step, index) => {
    const clip = clips[index];

    return clip === undefined ? [] : [createMoment(step, clip, phrase)];
  });

  track.classList.toggle("running", isRunning);
  track.classList.toggle("empty", !hasRecording);
  slider.disabled = !isTested || isRunning;
  slider.max = String(endOf(steps));
  runButton.classList.toggle("running", isRunning);
  byId("run-text").textContent = runText(isRunning, isTested);
  byId("clock-end").textContent = hasRecording ? `de ${formatSeconds(endOf(steps))}` : "";
  byId("no-recording").textContent = state.ruleIds.has(agentCase.id)
    ? "A regra mudou. Rode o teste para ver se resolveu."
    : "Este caso ainda não foi testado.";
  byId("no-recording").hidden = hasRecording;

  if (!hasRecording) {
    byId("clock-now").textContent = formatSeconds(0);
    byId("moments").replaceChildren(
      createElement("p", "no-moment", "A conversa aparece aqui depois do teste."),
    );

    return;
  }

  byId("moments").replaceChildren(...moments.map((moment) => moment.element));
}

function updateScreen(): void {
  const agentCase = selectedCase();
  const isRunning = state.frameId !== null;

  updateVerdict();
  updateCases();
  updateRecorder(agentCase, isRunning);
  updateChecks(agentCase, isRunning);
  updateFix(agentCase);
}

function showResult(agentCase: AgentCase): void {
  const steps = stepsOf(agentCase);
  const failure = resultsOf(agentCase)?.find((result) => !result.passed && result.atMs > 0);

  movePlayhead(failure?.atMs ?? endOf(steps));
}

// Running a test

function stopRun(): void {
  if (state.frameId !== null) {
    cancelAnimationFrame(state.frameId);
  }

  state.frameId = null;
}

function finishRun(agentCase: AgentCase): void {
  stopRun();
  state.testedIds.add(agentCase.id);
  updateScreen();
  showResult(agentCase);
  byId("status").textContent = `Teste terminado. ${outcomeText(resultsOf(agentCase))}.`;
}

function startRun(): void {
  const agentCase = selectedCase();
  const steps = stepsOf(agentCase);
  const startedAt = performance.now();

  const advance = (now: number) => {
    const timeMs = Math.max(now - startedAt, 0) * RUN_SPEED;

    if (timeMs >= endOf(steps)) {
      finishRun(agentCase);

      return;
    }

    // With reduced motion, the playhead jumps from step to step instead of sliding.
    movePlayhead(
      reducedMotion.matches ? (steps[stepIndexAt(steps, timeMs)]?.startMs ?? 0) : timeMs,
    );
    state.frameId = requestAnimationFrame(advance);
  };

  state.frameId = requestAnimationFrame(advance);
  updateScreen();
  movePlayhead(0);
  byId("status").textContent = "Teste rodando.";
}

function showCase(id: string): void {
  stopRun();
  state.caseId = id;
  updateScreen();
  showResult(selectedCase());
  history.replaceState(null, "", `#${id}`);
}

function toggleRun(): void {
  if (state.frameId === null) {
    startRun();

    return;
  }

  showCase(state.caseId);
  byId("status").textContent = "Teste parado.";
}

function addRule(): void {
  stopRun();
  state.ruleIds.add(state.caseId);
  state.testedIds.delete(state.caseId);
  updateScreen();
  runButton.focus({ preventScroll: true });
  byId("status").textContent = "Regra adicionada. Rode o teste de novo.";
}

function createCase(agentCase: AgentCase): HTMLElement {
  const cell = createElement("label", "case");
  const outcome = createElement("span", "case-outcome");
  outcome.id = `case-${agentCase.id}`;

  cell.append(
    createRadio("case", agentCase.id, agentCase.id === state.caseId),
    createElement("span", "case-name", agentCase.name),
    outcome,
  );

  return cell;
}

function start(): void {
  const linkedCase = findCase(location.hash.slice(1));

  state.caseId = linkedCase?.id ?? FIRST_CASE_ID;
  byId("cases").append(...AGENT_CASES.map(createCase));
  byId("cases").addEventListener("change", (event) => {
    if (event.target instanceof HTMLInputElement) {
      showCase(event.target.value);
    }
  });
  slider.addEventListener("input", () => movePlayhead(slider.valueAsNumber));
  runButton.addEventListener("click", toggleRun);
  addRuleButton.addEventListener("click", addRule);
  updateScreen();
  showResult(selectedCase());
}

start();
