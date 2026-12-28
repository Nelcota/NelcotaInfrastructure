import { addShape, createElement } from "../../page";
import {
  endOf,
  findPhrase,
  findWaits,
  formatSeconds,
  MAX_WAIT_MS,
  splitWords,
} from "../agent/agent-run";
import type { Lookup, Speech, Step } from "../agent/agent-run";

const LABEL_EVERY_SECONDS = 5;
const LABEL_ROOM_MS = 1500;
const LONG_WORD_LENGTH = 9;
const WORD_WIDTH = 10;
const SPEECH_HEIGHT = 40;

function place(element: HTMLElement | SVGElement, startMs: number, endMs: number, totalMs: number) {
  element.style.left = `${(startMs / totalMs) * 100}%`;
  element.style.width = `${((endMs - startMs) / totalMs) * 100}%`;
}

function createRuler(totalMs: number): HTMLElement {
  const ruler = createElement("div", "ruler");
  ruler.style.setProperty("--second", `${100000 / totalMs}%`);

  for (let seconds = 0; seconds * 1000 < totalMs - LABEL_ROOM_MS; seconds += LABEL_EVERY_SECONDS) {
    const label = createElement("span", "ruler-label", `${seconds} s`);
    label.style.left = `${((seconds * 1000) / totalMs) * 100}%`;
    ruler.append(label);
  }

  return ruler;
}

// Each word is one bar. The longer the word, the taller the bar.
function wordPath(word: string, wordIndex: number): string {
  const share = Math.min(word.length / LONG_WORD_LENGTH, 1);
  const height = SPEECH_HEIGHT * (0.15 + 0.85 * share);
  const x = (wordIndex + 0.5) * WORD_WIDTH;

  return `M${x} ${(SPEECH_HEIGHT - height) / 2}v${height}`;
}

function createSpeech(lane: HTMLElement, speech: Speech, brokenPhrase: string): SVGElement {
  const words = splitWords(speech.text);
  const broken = speech.kind === "agent" ? findPhrase(speech.text, brokenPhrase) : null;
  const clip = addShape(lane, "svg", {
    class: "speech",
    viewBox: `0 0 ${Math.max(words.length, 1) * WORD_WIDTH} ${SPEECH_HEIGHT}`,
    preserveAspectRatio: "none",
  });

  words.forEach((word, index) => {
    const isBroken = broken !== null && index >= broken.first && index <= broken.last;

    addShape(clip, "path", { d: wordPath(word, index), class: isBroken ? "broken" : "" });
  });

  return clip;
}

function createLookup(lookup: Lookup): HTMLElement {
  const clip = createElement("div", lookup.answered ? "lookup" : "lookup unanswered");
  clip.append(createElement("span", "", lookup.answered ? lookup.system : "Falhou"));

  return clip;
}

// Draws the conversation and returns one element per step, in the same order.
export function drawRecording(
  container: HTMLElement,
  steps: Step[],
  brokenPhrase: string,
): (HTMLElement | SVGElement)[] {
  const totalMs = endOf(steps);
  const lanes = {
    customer: createElement("div", "lane customer-lane"),
    agent: createElement("div", "lane agent-lane"),
    lookup: createElement("div", "lane lookup-lane"),
  };

  container.replaceChildren(lanes.customer, lanes.agent, lanes.lookup);

  if (totalMs === 0) {
    return [];
  }

  container.prepend(createRuler(totalMs));

  for (const wait of findWaits(steps)) {
    const waitMs = wait.endMs - wait.startMs;
    const line = createElement("div", waitMs > MAX_WAIT_MS ? "wait too-long" : "wait");
    line.append(createElement("span", "", formatSeconds(waitMs)));
    place(line, wait.startMs, wait.endMs, totalMs);
    lanes.agent.append(line);
  }

  for (const lane of Object.values(lanes)) {
    const clip = createElement("div", "cover-clip");
    clip.append(createElement("div", "cover"));
    lane.append(clip);
  }

  return steps.map((step) => {
    const lane = lanes[step.kind];

    if (step.kind === "lookup") {
      const clip = createLookup(step);
      place(clip, step.startMs, step.endMs, totalMs);
      lane.prepend(clip);

      return clip;
    }

    const clip = createSpeech(lane, step, brokenPhrase);
    lane.prepend(clip);
    place(clip, step.startMs, step.endMs, totalMs);

    return clip;
  });
}
