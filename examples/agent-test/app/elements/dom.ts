import { createElement as createLucideIcon } from "lucide";
import type { IconNode } from "lucide";

import type { Situation } from "../state/app-state";
import { formatAgo, formatFullDate } from "./dates";

type Child = Node | string;

export interface Page {
  title: string;
  element: HTMLElement;
  update: () => void;
  dispose?: () => void;
}

export function box(tag: string, className: string, ...children: Child[]): HTMLElement {
  const element = document.createElement(tag);
  element.className = className;
  element.append(...children);

  return element;
}

export function link(href: string, className: string, ...children: Child[]): HTMLAnchorElement {
  const element = document.createElement("a");
  element.href = href;
  element.className = className;
  element.append(...children);

  return element;
}

export function button(
  className: string,
  onClick: () => void,
  ...children: Child[]
): HTMLButtonElement {
  const element = document.createElement("button");
  element.type = "button";
  element.className = className;
  element.append(...children);
  element.addEventListener("click", onClick);

  return element;
}

export function icon(node: IconNode): SVGElement {
  return createLucideIcon(node, { "stroke-width": 1.5, "aria-hidden": "true" });
}

// Redrawing a list removes the focused control. The new one with the same id takes the focus back.
export function redraw(container: HTMLElement, ...children: Child[]): void {
  const focused = document.activeElement;
  const focusedId = container.contains(focused) ? (focused?.id ?? "") : "";

  container.replaceChildren(...children);

  if (focusedId !== "") {
    document.getElementById(focusedId)?.focus({ preventScroll: true });
  }
}

// Safari has no "closedby" yet. The press must start outside too, so selecting text does not close it.
export function closeOnOutsidePress(dialog: HTMLDialogElement): void {
  if ("closedBy" in HTMLDialogElement.prototype) {
    return;
  }

  const isOutside = (event: PointerEvent) => {
    const bounds = dialog.getBoundingClientRect();

    return (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    );
  };

  let startedOutside = false;

  dialog.addEventListener("pointerdown", (event) => {
    startedOutside = isOutside(event);
  });
  dialog.addEventListener("pointerup", (event) => {
    if (startedOutside && isOutside(event)) {
      dialog.close();
    }
  });
}

export function pageTitle(...children: Child[]): HTMLElement {
  const title = box("h1", "", ...children);
  title.tabIndex = -1;

  return title;
}

export function failuresText(failures: number): string {
  if (failures === 0) {
    return "Passou";
  }

  return failures === 1 ? "1 falha" : `${failures} falhas`;
}

export function situationBadge(situation: Situation, failures: number): HTMLElement {
  switch (situation) {
    case "running":
      return box("span", "badge-line", box("span", "spinner"), "Testando");
    case "untested":
      return box("span", "badge-line", "Sem teste");
    case "passed":
      return box("span", "badge-line passed", "Passou");
    case "failed":
      return box("span", "badge-line failed", failuresText(failures));
  }
}

export function timeAgo(atMs: number): HTMLElement {
  const time = document.createElement("time");
  time.dateTime = new Date(atMs).toISOString();
  time.title = formatFullDate(atMs);
  time.textContent = formatAgo(Date.now(), atMs);

  return time;
}
