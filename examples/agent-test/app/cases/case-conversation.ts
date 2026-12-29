import { endOf, stepIndexAt } from "../../agent/agent-run";
import { createConversation } from "../../agent/messages";
import type { Conversation } from "../../agent/messages";
import { box, button } from "../elements/dom";
import type { CatalogCase } from "../state/catalog";
import {
  checkCase,
  getMaxWaitSeconds,
  getResults,
  getRunStart,
  getSteps,
  hasRule,
  RUN_SPEED,
} from "../state/store";

export interface CaseConversation {
  element: HTMLElement;
  update: () => void;
  focusRunButton: () => void;
  dispose: () => void;
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

// With reduced motion, each message appears whole instead of word by word.
function shownTimeOf(item: CatalogCase, startedAtMs: number): number {
  const steps = getSteps(item);
  const timeMs = Math.min((performance.now() - startedAtMs) * RUN_SPEED, endOf(steps));

  if (!reducedMotion.matches) {
    return timeMs;
  }

  return steps[stepIndexAt(steps, timeMs)]?.endMs ?? 0;
}

export function createCaseConversation(
  item: CatalogCase,
  onRunPress: () => void,
): CaseConversation {
  let conversation: Conversation = { rows: [], showUntil: () => undefined };
  let drawnVersion = "";
  let frameId = 0;

  const messages = box("ol", "messages");
  const runButton = button("quiet-button", onRunPress, "Testar de novo");
  runButton.id = "run-case";
  const emptyText = box(
    "p",
    "no-conversation",
    "A conversa entre o cliente e o agente aparece aqui, com os erros marcados.",
  );

  function followRun(): void {
    const startedAtMs = getRunStart(item.id);

    if (startedAtMs === null) {
      return;
    }

    conversation.showUntil(shownTimeOf(item, startedAtMs));
    frameId = requestAnimationFrame(followRun);
  }

  function update(): void {
    const startedAtMs = getRunStart(item.id);
    const isRunning = startedAtMs !== null;
    const hasConversation = isRunning || getResults(item) !== null;
    const version = [startedAtMs, hasConversation, hasRule(item.id), getMaxWaitSeconds()].join();

    // Other cases also change the store. This conversation is drawn again only when it changed.
    if (version === drawnVersion) {
      return;
    }

    drawnVersion = version;
    conversation = createConversation(
      hasConversation ? getSteps(item) : [],
      hasConversation ? checkCase(item) : [],
      item.forbidden.phrase,
    );
    messages.replaceChildren(...conversation.rows);
    messages.classList.toggle("running", isRunning);
    emptyText.hidden = hasConversation;
    runButton.hidden = !hasConversation;
    runButton.textContent = isRunning ? "Parar teste" : "Testar de novo";
    cancelAnimationFrame(frameId);
    followRun();
  }

  return {
    element: box(
      "section",
      "conversation",
      box("div", "conversation-top", box("h2", "", "Conversa"), runButton),
      messages,
      emptyText,
    ),
    update,
    focusRunButton: () => runButton.focus({ preventScroll: true }),
    dispose: () => cancelAnimationFrame(frameId),
  };
}
