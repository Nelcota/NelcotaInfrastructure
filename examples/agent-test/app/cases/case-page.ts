import { ArrowRight } from "lucide";

import { nextUnresolvedIndex } from "../../agent/agent-run";
import { NEXT_STEP_LABELS, viewResult } from "../../agent/result-view";
import type { NextStep, ResultView } from "../../agent/result-view";
import { box, button, icon, link, pageTitle, timeAgo } from "../elements/dom";
import type { Page } from "../elements/dom";
import { CATALOG } from "../state/catalog";
import type { CatalogCase } from "../state/catalog";
import {
  getResults,
  getRunStart,
  getSituation,
  hasRule,
  lastTestOf,
  runCases,
  setRule,
  stopCase,
} from "../state/store";
import { createCaseConversation } from "./case-conversation";

function findNextCase(item: CatalogCase): CatalogCase | null {
  const resolved = CATALOG.map((other) => ["passed", "running"].includes(getSituation(other)));
  const nextIndex = nextUnresolvedIndex(resolved, CATALOG.indexOf(item));

  if (nextIndex === null) {
    return null;
  }

  return CATALOG[nextIndex] ?? null;
}

function openNextCase(item: CatalogCase): void {
  const nextCase = findNextCase(item);

  if (nextCase !== null) {
    location.hash = `#/casos/${nextCase.id}`;
  }
}

function lastTestText(item: CatalogCase): (Node | string)[] {
  const lastTest = lastTestOf(item.id);

  if (lastTest === null) {
    return ["Nunca foi testado."];
  }

  return ["Último teste: ", timeAgo(lastTest.finishedAtMs), "."];
}

function viewOf(item: CatalogCase): ResultView {
  return viewResult({
    agentCase: item,
    results: getResults(item),
    isRunning: getRunStart(item.id) !== null,
    hasRule: hasRule(item.id),
    hasNextCase: findNextCase(item) !== null,
  });
}

export function createCasePage(item: CatalogCase): Page {
  let nextStep: NextStep | null = null;

  const about = box("p", "page-text");
  const resultTitle = box("h2", "");
  const resultText = box("p", "");
  const nextText = box("span", "");
  const nextButton = button("main-button", takeNextStep, nextText, icon(ArrowRight));
  const conversation = createCaseConversation(item, toggleRun);

  function startRun(): void {
    runCases([item]);
    conversation.focusRunButton();
  }

  function takeNextStep(): void {
    switch (nextStep) {
      case "run":
        startRun();
        break;
      case "add-rule":
        setRule(item.id, true);
        startRun();
        break;
      case "next-case":
        openNextCase(item);
        break;
      case null:
        break;
    }
  }

  function toggleRun(): void {
    if (getRunStart(item.id) === null) {
      startRun();

      return;
    }

    stopCase(item.id);

    if (getResults(item) === null) {
      nextButton.focus({ preventScroll: true });
    }
  }

  function update(): void {
    const view = viewOf(item);

    nextStep = view.nextStep;
    about.replaceChildren(`${item.topic}. `, ...lastTestText(item));
    resultTitle.textContent = view.title;
    resultText.textContent = view.text;
    nextText.textContent = nextStep === null ? "" : NEXT_STEP_LABELS[nextStep];
    nextButton.hidden = nextStep === null;
    conversation.update();
  }

  const element = box(
    "div",
    "page",
    box("div", "page-back", link("#/casos", "text-link", "Voltar para os casos")),
    pageTitle(item.name),
    about,
    box("section", "result", box("div", "", resultTitle, resultText), nextButton),
    conversation.element,
  );

  return { title: item.name, element, update, dispose: conversation.dispose };
}
