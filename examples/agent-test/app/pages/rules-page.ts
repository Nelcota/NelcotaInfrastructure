import { countFailures } from "../../agent/agent-run";
import { box, button, link, pageTitle, redraw, situationBadge } from "../elements/dom";
import type { Page } from "../elements/dom";
import { CATALOG } from "../state/catalog";
import type { CatalogCase } from "../state/catalog";
import {
  getResults,
  getSituation,
  hasRule,
  isRuleSuggested,
  runCases,
  setRule,
} from "../state/store";

function addAndTest(item: CatalogCase): void {
  setRule(item.id, true);
  runCases([item]);
}

function createRule(item: CatalogCase): HTMLElement {
  const isInUse = hasRule(item.id);
  const caseLink = link(`#/casos/${item.id}`, "text-link", item.name);
  const action = button(
    "quiet-button",
    isInUse ? () => setRule(item.id, false) : () => addAndTest(item),
    isInUse ? "Remover" : "Adicionar e testar",
    box("span", "visually-hidden", ` a regra do caso ${item.name}`),
  );
  caseLink.id = `rule-case-${item.id}`;
  action.id = `rule-action-${item.id}`;

  return box(
    "li",
    "rule",
    box(
      "div",
      "",
      box("p", "rule-text", item.fix?.rule ?? ""),
      box(
        "div",
        "rule-about",
        caseLink,
        situationBadge(getSituation(item), countFailures(getResults(item) ?? [])),
      ),
    ),
    action,
  );
}

function createGroup(name: string, emptyText: string, items: CatalogCase[]): HTMLElement {
  return box(
    "section",
    "page-section",
    box("h2", "", name),
    items.length === 0
      ? box("p", "section-text", emptyText)
      : box("ul", "rules", ...items.map(createRule)),
  );
}

export function createRulesPage(): Page {
  const content = box("div", "");

  return {
    title: "Regras",
    element: box(
      "div",
      "page",
      pageTitle("Regras"),
      box(
        "p",
        "page-text",
        "O que o agente precisa seguir. As sugestões vêm dos testes que falharam.",
      ),
      content,
    ),
    update: () =>
      redraw(
        content,
        createGroup("Sugeridas", "Nenhuma sugestão agora.", CATALOG.filter(isRuleSuggested)),
        createGroup(
          "Em uso",
          "Nenhuma regra adicionada ainda.",
          CATALOG.filter((item) => hasRule(item.id)),
        ),
      ),
  };
}
