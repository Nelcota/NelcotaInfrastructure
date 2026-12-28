import { createElement } from "../../page";
import { findPhrase, splitWords, stepIndexAt, wordTimeMs } from "./agent-run";
import type { CheckResult, Lookup, Speech, Step } from "./agent-run";
import { createIcon } from "./outcome";

interface TimedPart {
  element: HTMLElement;
  atMs: number;
}

export interface Conversation {
  rows: HTMLElement[];
  showUntil: (timeMs: number) => void;
}

function createSpeech(
  speech: Speech,
  brokenPhrase: string,
): { bubble: HTMLElement; parts: TimedPart[] } {
  const bubble = createElement("div", `bubble ${speech.kind}`);
  const text = createElement("p", "");
  const broken = speech.kind === "agent" ? findPhrase(speech.text, brokenPhrase) : null;
  const mark = createElement("mark", "");
  const parts = splitWords(speech.text).map((word, index) => ({
    element: createElement("span", "", `${word} `),
    atMs: wordTimeMs(speech, index),
  }));

  parts.forEach(({ element }, index) => {
    if (broken === null || index < broken.first || index > broken.last) {
      text.append(element);

      return;
    }

    if (index === broken.first) {
      text.append(mark, " ");
    }

    if (index === broken.last) {
      element.textContent = element.textContent.trimEnd();
    }

    mark.append(element);
  });

  bubble.append(
    createElement("span", "speaker", speech.kind === "agent" ? "Agente" : "Cliente"),
    text,
  );

  return { bubble, parts };
}

function createLookup(lookup: Lookup): HTMLElement {
  const line = createElement("div", "lookup-line");
  const verb = lookup.answered ? "Consultou" : "Tentou abrir";

  line.append(
    createElement("span", "speaker", `${verb} ${lookup.system}`),
    createElement("p", "", lookup.answer),
  );

  return line;
}

function createNote(result: CheckResult): HTMLElement {
  const note = createElement("div", result.passed ? "note" : "note failed");
  const text = createElement("div", "");

  text.append(createElement("p", "note-title", result.passed ? result.label : result.problem));

  if (!result.passed) {
    text.append(createElement("p", "note-detail", result.detail));
  }

  note.append(createIcon(result.passed ? "passed" : "failed"), text);

  return note;
}

// Every row exists from the start and only becomes visible, so the page does not grow while it runs.
export function createConversation(
  steps: Step[],
  results: CheckResult[],
  brokenPhrase: string,
): Conversation {
  const timedParts: TimedPart[] = [];

  const rows = steps.map((step, index) => {
    const row = createElement("li", "message");
    const notes = createElement("div", "notes");
    const noteResults = results.filter((result) => stepIndexAt(steps, result.atMs) === index);

    notes.append(...noteResults.map(createNote));

    if (step.kind === "lookup") {
      row.append(createLookup(step), notes);
      timedParts.push({ element: row, atMs: step.startMs });

      return row;
    }

    const { bubble, parts } = createSpeech(step, brokenPhrase);
    row.append(bubble, notes);
    timedParts.push({ element: row, atMs: step.startMs }, ...parts);

    return row;
  });

  return {
    rows,
    showUntil: (timeMs) => {
      for (const { element, atMs } of timedParts) {
        element.classList.toggle("later", atMs > timeMs);
      }
    },
  };
}
