import { createElement, createRadio, getElement } from "../../page";
import { AGENT_CASES } from "../agent/agent-cases";
import { checkRun, endOf, nextUnresolvedIndex, stepIndexAt, summarize } from "../agent/agent-run";
import type { AgentCase, CheckResult, Step } from "../agent/agent-run";
import { createConversation } from "../agent/messages";
import type { Conversation } from "../agent/messages";
import { createIcon, outcomeOf, outcomeText } from "../agent/outcome";
import { NEXT_STEP_LABELS, viewResult } from "../agent/result-view";
import type { NextStep } from "../agent/result-view";

const RUN_SPEED = 4;
const FIRST_CASE_ID = "reembolso";
const UNTESTED_CASE_ID = "sistema-fora";

const byId = (id: string) => getElement(id, HTMLElement);
const nextButton = getElement("next-action", HTMLButtonElement);
const runButton = getElement("run", HTMLButtonElement);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const state = {
  caseId: FIRST_CASE_ID,
  testedIds: new Set(AGENT_CASES.map((item) => item.id).filter((id) => id !== UNTESTED_CASE_ID)),
  ruleIds: new Set<string>(),
  frameId: null as number | null,
};

let conversation: Conversation = { rows: [], showUntil: () => undefined };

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

function findNextCase(): AgentCase | null {
  const resolved = AGENT_CASES.map((item) => outcomeOf(resultsOf(item)) === "passed");
  const currentIndex = AGENT_CASES.findIndex((item) => item.id === state.caseId);
  const nextIndex = nextUnresolvedIndex(resolved, currentIndex);

  if (nextIndex === null) {
    return null;
  }

  return AGENT_CASES[nextIndex] ?? null;
}

function takeNextStep(step: NextStep): void {
  switch (step) {
    case "run":
      startRun();

      return;
    case "add-rule":
      addRuleAndRun();

      return;
    case "next-case": {
      const nextCase = findNextCase();

      if (nextCase !== null) {
        goToCase(nextCase.id);
      }
    }
  }
}

// Parts of the screen

function updateOverview(): void {
  const { title, rest } = summarize(AGENT_CASES.map(resultsOf));

  byId("verdict").replaceChildren(`${title} `, createElement("span", "", rest));

  for (const agentCase of AGENT_CASES) {
    const results = resultsOf(agentCase);

    byId(`case-${agentCase.id}`).replaceChildren(
      createIcon(outcomeOf(results)),
      outcomeText(results),
    );
  }
}

function updateResult(): void {
  const agentCase = selectedCase();
  const { title, text, nextStep } = viewResult({
    agentCase,
    results: resultsOf(agentCase),
    isRunning: state.frameId !== null,
    hasRule: state.ruleIds.has(agentCase.id),
    hasNextCase: findNextCase() !== null,
  });

  byId("result-title").textContent = title;
  byId("result-text").textContent = text;
  byId("next-action-text").textContent = nextStep === null ? "" : NEXT_STEP_LABELS[nextStep];
  nextButton.hidden = nextStep === null;
  nextButton.onclick = nextStep === null ? null : () => takeNextStep(nextStep);
}

function updateConversation(): void {
  const agentCase = selectedCase();
  const isRunning = state.frameId !== null;
  const hasConversation = isRunning || state.testedIds.has(agentCase.id);
  const steps = hasConversation ? stepsOf(agentCase) : [];
  const results = hasConversation ? checkRun(agentCase, steps) : [];

  conversation = createConversation(steps, results, agentCase.forbidden.phrase);
  byId("messages").replaceChildren(...conversation.rows);
  byId("messages").classList.toggle("running", isRunning);
  byId("no-conversation").hidden = hasConversation;
  runButton.hidden = !hasConversation;
  runButton.textContent = isRunning ? "Parar teste" : "Rodar de novo";
}

function updateScreen(): void {
  updateOverview();
  updateResult();
  updateConversation();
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
  byId("status").textContent = `Teste terminado. ${byId("result-title").textContent}.`;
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

    // With reduced motion, each message appears whole instead of word by word.
    conversation.showUntil(
      reducedMotion.matches ? (steps[stepIndexAt(steps, timeMs)]?.endMs ?? 0) : timeMs,
    );
    state.frameId = requestAnimationFrame(advance);
  };

  state.frameId = requestAnimationFrame(advance);
  updateScreen();
  conversation.showUntil(0);
  runButton.focus({ preventScroll: true });
  byId("status").textContent = "Teste rodando.";
}

function addRuleAndRun(): void {
  state.ruleIds.add(state.caseId);
  state.testedIds.delete(state.caseId);
  startRun();
}

function showCase(id: string): void {
  stopRun();
  state.caseId = id;
  updateScreen();
  history.replaceState(null, "", `#${id}`);
}

function goToCase(id: string): void {
  const radio = document.querySelector<HTMLInputElement>(`input[value="${CSS.escape(id)}"]`);

  if (radio === null) {
    throw new Error(`Missing choice for the case: ${id}`);
  }

  radio.checked = true;
  radio.focus();
  showCase(id);
}

function toggleRun(): void {
  if (state.frameId === null) {
    startRun();

    return;
  }

  showCase(state.caseId);
  byId("status").textContent = "Teste parado.";

  if (!state.testedIds.has(state.caseId)) {
    nextButton.focus({ preventScroll: true });
  }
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
  state.caseId = findCase(location.hash.slice(1))?.id ?? FIRST_CASE_ID;
  byId("cases").append(...AGENT_CASES.map(createCase));
  byId("cases").addEventListener("change", (event) => {
    if (event.target instanceof HTMLInputElement) {
      showCase(event.target.value);
    }
  });
  runButton.addEventListener("click", toggleRun);
  updateScreen();
}

start();
