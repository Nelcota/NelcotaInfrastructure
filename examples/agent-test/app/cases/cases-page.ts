import { createRadio } from "../../../page";
import { box, button, pageTitle, redraw } from "../elements/dom";
import type { Page } from "../elements/dom";
import { EMPTY_FILTER, filterCases, filterToParams, MAX_QUERY_LENGTH } from "../state/app-state";
import type { CaseFilter, Situation } from "../state/app-state";
import { CATALOG, TOPICS } from "../state/catalog";
import { getSituation, runCases } from "../state/store";
import { createCaseTable, rowOfCase } from "./case-table";

interface Choice {
  situation: Situation | null;
  input: HTMLInputElement;
  count: HTMLElement;
  element: HTMLElement;
}

const CHOICES: { situation: Situation | null; name: string }[] = [
  { situation: null, name: "Todos" },
  { situation: "failed", name: "Com falha" },
  { situation: "untested", name: "Sem teste" },
  { situation: "passed", name: "Passou" },
];

function countOf(situation: Situation | null): number {
  return CATALOG.filter((item) => situation === null || getSituation(item) === situation).length;
}

// The button keeps the focus while it waits, so it is not disabled and has to refuse here.
function runAll(): void {
  if (countOf("running") === 0) {
    runCases(CATALOG);
  }
}

function createQueryField(): HTMLInputElement {
  const field = document.createElement("input");
  field.type = "search";
  field.id = "case-query";
  field.maxLength = MAX_QUERY_LENGTH;
  field.placeholder = "Nome do caso ou parte da conversa";
  field.autocomplete = "off";

  return field;
}

function createTopicField(): HTMLSelectElement {
  const field = document.createElement("select");
  field.id = "case-topic";
  field.append(new Option("Todos", ""), ...TOPICS.map((topic) => new Option(topic)));

  return field;
}

function createField(name: string, field: HTMLElement): HTMLElement {
  const label = box("label", "", name);
  label.setAttribute("for", field.id);

  return box("div", "field", label, field);
}

function createEmptyState(onClear: () => void): HTMLElement {
  return box(
    "div",
    "empty",
    box("h2", "", "Nenhum caso encontrado"),
    box("p", "", "Tente outra palavra ou veja todos os casos de novo."),
    button("quiet-button", onClear, "Limpar filtros"),
  );
}

function createChoices(onChoose: (situation: Situation | null) => void): Choice[] {
  return CHOICES.map(({ situation, name }) => {
    const input = createRadio("situation", situation ?? "", false);
    const count = box("span", "choice-count");
    input.addEventListener("change", () => onChoose(situation));

    return { situation, input, count, element: box("label", "choice", input, name, count) };
  });
}

function createFilters(query: HTMLElement, topic: HTMLElement, choices: Choice[]): HTMLElement {
  return box(
    "div",
    "filters",
    createField("Buscar caso", query),
    createField("Assunto", topic),
    box(
      "fieldset",
      "choices",
      box("legend", "visually-hidden", "Resultado"),
      ...choices.map((choice) => choice.element),
    ),
  );
}

export function createCasesPage(initialFilter: CaseFilter): Page {
  let filter = initialFilter;

  const queryField = createQueryField();
  const topicField = createTopicField();
  const list = box("div", "");
  const foundText = box("p", "found-text");
  foundText.setAttribute("role", "status");

  const choices = createChoices((situation) => changeFilter({ situation }));
  const runAllButton = button("quiet-button", runAll, "Testar todos");
  runAllButton.id = "run-all";

  function changeFilter(changes: Partial<CaseFilter>): void {
    filter = { ...filter, ...changes };

    const params = filterToParams(filter).toString();

    history.replaceState(history.state, "", params === "" ? "#/casos" : `#/casos?${params}`);
    update();
  }

  function clearFilter(): void {
    changeFilter(EMPTY_FILTER);
    queryField.focus();
  }

  function update(): void {
    const items = filterCases(filter, getSituation);
    const isRunning = countOf("running") > 0;

    if (queryField.value !== filter.query) {
      queryField.value = filter.query;
    }

    topicField.value = filter.topic ?? "";

    for (const { situation, input, count } of choices) {
      input.checked = situation === filter.situation;
      count.textContent = String(countOf(situation));
    }

    runAllButton.textContent = isRunning ? "Testando" : "Testar todos";
    runAllButton.setAttribute("aria-disabled", String(isRunning));
    foundText.textContent = items.length === 1 ? "1 caso" : `${items.length} casos`;
    redraw(
      list,
      items.length === 0
        ? createEmptyState(clearFilter)
        : createCaseTable("Casos", "Último teste", items.map(rowOfCase)),
    );
  }

  queryField.addEventListener("input", () => changeFilter({ query: queryField.value }));
  topicField.addEventListener("change", () =>
    changeFilter({ topic: TOPICS.find((topic) => topic === topicField.value) ?? null }),
  );

  return {
    title: "Casos",
    element: box(
      "div",
      "page",
      box("div", "page-top", pageTitle("Casos"), runAllButton),
      createFilters(queryField, topicField, choices),
      foundText,
      list,
    ),
    update,
  };
}
