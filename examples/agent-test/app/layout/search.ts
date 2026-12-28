import { ListChecks, MessagesSquare } from "lucide";
import type { IconNode } from "lucide";

import { getElement } from "../../../page";
import { box, closeOnOutsidePress, icon, link } from "../elements/dom";
import { matchesQuery, searchTextsOf } from "../state/app-state";
import { CATALOG } from "../state/catalog";
import { hasRule, isRuleSuggested } from "../state/store";
import { sectionHref, SECTIONS } from "./shell";

interface SearchItem {
  group: string;
  name: string;
  detail: string;
  href: string;
  icon: IconNode;
  texts: string[];
}

const MAX_RESULTS_PER_GROUP = 6;
const GROUPS = ["Casos", "Regras", "Páginas"];
const dialog = getElement("search", HTMLDialogElement);
const field = getElement("search-field", HTMLInputElement);
const results = getElement("search-results", HTMLElement);
const openButton = getElement("search-button", HTMLButtonElement);
const isMac = /Mac|iPhone|iPad/i.test(navigator.userAgent);

// The rules change while the person works, so the list is made each time the search opens.
const createItems = (): SearchItem[] => [
  ...CATALOG.map((item) => ({
    group: "Casos",
    name: item.name,
    detail: item.topic,
    href: `#/casos/${item.id}`,
    icon: MessagesSquare,
    texts: searchTextsOf(item),
  })),
  ...CATALOG.flatMap((item) =>
    item.fix === null || !(hasRule(item.id) || isRuleSuggested(item))
      ? []
      : [
          {
            group: "Regras",
            name: item.fix.rule,
            detail: item.name,
            href: "#/regras",
            icon: ListChecks,
            texts: [item.fix.rule, item.name],
          },
        ],
  ),
  ...SECTIONS.map((section) => ({
    group: "Páginas",
    name: section.name,
    detail: "",
    href: sectionHref(section.id),
    icon: section.icon,
    texts: [section.name],
  })),
];

let items: SearchItem[] = [];

function createResult(item: SearchItem): HTMLElement {
  const text = box("span", "search-text", box("span", "search-name", item.name));

  if (item.detail !== "") {
    text.append(box("span", "search-detail", item.detail));
  }

  return box("li", "", link(item.href, "search-result", icon(item.icon), text));
}

function showResults(): void {
  const found = items.filter((item) => matchesQuery(field.value, item.texts));

  results.replaceChildren(
    ...GROUPS.flatMap((group) => {
      const groupItems = found
        .filter((item) => item.group === group)
        .slice(0, MAX_RESULTS_PER_GROUP);

      if (groupItems.length === 0) {
        return [];
      }

      return [box("h2", "", group), box("ul", "", ...groupItems.map(createResult))];
    }),
  );

  if (found.length === 0) {
    results.append(
      box(
        "p",
        "search-empty",
        `Nada encontrado para “${field.value.trim()}”. Tente outra palavra.`,
      ),
    );
  }

  results.scrollTop = 0;
}

function openSearch(): void {
  if (dialog.open) {
    return;
  }

  field.value = "";
  items = createItems();
  showResults();
  dialog.showModal();
}

// The arrows walk through the results, which are ordinary links.
function walkResults(event: KeyboardEvent, links: HTMLAnchorElement[]): void {
  const currentIndex = links.findIndex((item) => item === document.activeElement);

  if (event.key === "ArrowDown") {
    event.preventDefault();
    links[Math.min(currentIndex + 1, links.length - 1)]?.focus();
  }

  if (event.key === "ArrowUp") {
    event.preventDefault();
    (currentIndex <= 0 ? field : links[currentIndex - 1])?.focus();
  }
}

function answerKey(event: KeyboardEvent): void {
  if (event.isComposing) {
    return;
  }

  // A search field uses the first Esc to clear itself. Here one Esc is enough to leave.
  if (event.key === "Escape") {
    event.preventDefault();
    dialog.close();
  }

  const links = [...results.querySelectorAll("a")];

  if (event.key === "Enter" && document.activeElement === field) {
    event.preventDefault();
    links[0]?.click();
  }

  walkResults(event, links);
}

function openWithShortcut(event: KeyboardEvent): void {
  const hasModifier = isMac ? event.metaKey : event.ctrlKey;

  if (!hasModifier || event.altKey || event.shiftKey || event.repeat || event.isComposing) {
    return;
  }

  if (event.key.toLowerCase() !== "k") {
    return;
  }

  event.preventDefault();
  openSearch();
}

export function startSearch(): void {
  getElement("search-shortcut", HTMLElement).textContent = isMac ? "⌘ K" : "Ctrl K";
  openButton.setAttribute("aria-keyshortcuts", isMac ? "Meta+K" : "Control+K");
  openButton.addEventListener("click", openSearch);
  closeOnOutsidePress(dialog);
  field.addEventListener("input", showResults);
  dialog.addEventListener("keydown", answerKey);
  dialog.addEventListener("click", (event) => {
    if (event.target instanceof Element && event.target.closest("a") !== null) {
      dialog.close();
    }
  });
  addEventListener("keydown", openWithShortcut);
}
