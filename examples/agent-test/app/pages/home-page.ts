import { summarize } from "../../agent/agent-run";
import { createCaseTable, rowOfCase, rowOfEntry } from "../cases/case-table";
import { box, link, pageTitle, redraw } from "../elements/dom";
import type { Page } from "../elements/dom";
import { EMPTY_FILTER, filterCases } from "../state/app-state";
import { CATALOG } from "../state/catalog";
import { getHistory, getResults, getSituation } from "../state/store";

const MAX_RECENT = 4;

function createAttention(): HTMLElement {
  const items = filterCases(EMPTY_FILTER, getSituation).filter(
    (item) => getSituation(item) !== "passed",
  );
  const first = items.find((item) => getSituation(item) !== "running");
  const section = box("section", "page-section");

  if (items.length === 0) {
    section.append(
      box("h2", "", "Nada para resolver"),
      box("p", "section-text", "Todos os casos passaram. O agente pode atender clientes."),
    );

    return section;
  }

  const top = box("div", "section-top", box("h2", "", "Para resolver"));

  if (first !== undefined) {
    const start = link(`#/casos/${first.id}`, "main-button compact", "Resolver o primeiro");
    start.id = "resolve-first";
    top.append(start);
  }

  section.append(top, createCaseTable("Casos para resolver", "Último teste", items.map(rowOfCase)));

  return section;
}

function createRecent(): HTMLElement {
  const recent = getHistory().slice(0, MAX_RECENT);
  const all = link("#/historico", "text-link", "Ver histórico");
  all.id = "all-history";

  return box(
    "section",
    "page-section",
    box("div", "section-top", box("h2", "", "Últimos testes"), all),
    createCaseTable("Últimos testes", "Quando", recent.flatMap(rowOfEntry)),
  );
}

export function createHomePage(): Page {
  const title = pageTitle();
  const content = box("div", "");

  return {
    title: "Início",
    element: box("div", "page", title, content),
    update: () => {
      const { title: verdict, rest } = summarize(CATALOG.map(getResults));

      title.replaceChildren(`${verdict} `, box("span", "", rest));
      redraw(content, createAttention(), createRecent());
    },
  };
}
