import { createCaseTable, rowOfEntry } from "../cases/case-table";
import { box, pageTitle, redraw } from "../elements/dom";
import type { Page } from "../elements/dom";
import { MAX_HISTORY } from "../state/app-state";
import { getHistory } from "../state/store";

export function createHistoryPage(): Page {
  const content = box("div", "page-section");

  return {
    title: "Histórico",
    element: box(
      "div",
      "page",
      pageTitle("Histórico"),
      box("p", "page-text", `Os últimos ${MAX_HISTORY} testes, do mais novo para o mais antigo.`),
      content,
    ),
    update: () =>
      redraw(content, createCaseTable("Histórico", "Quando", getHistory().flatMap(rowOfEntry))),
  };
}
