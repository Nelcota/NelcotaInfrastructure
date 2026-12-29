import { getElement } from "../../page";
import { createCasePage } from "./cases/case-page";
import { createCasesPage } from "./cases/cases-page";
import { box, link, pageTitle } from "./elements/dom";
import type { Page } from "./elements/dom";
import { startSearch } from "./layout/search";
import { markSection, sectionHref, startShell, updateShell } from "./layout/shell";
import type { SectionId } from "./layout/shell";
import { createHistoryPage } from "./pages/history-page";
import { createHomePage } from "./pages/home-page";
import { createRulesPage } from "./pages/rules-page";
import { createSettingsPage } from "./pages/settings-page";
import { parseFilter } from "./state/app-state";
import { CATALOG, findCatalogCase } from "./state/catalog";
import { countToResolve, getHistory, getSituation, hasLargeText, subscribe } from "./state/store";

interface Route {
  section: SectionId | null;
  page: Page;
}

const PRODUCT_NAME = "Testes do agente";
const CLOCK_MS = 60_000;
const view = getElement("view", HTMLElement);
const breadcrumb = getElement("breadcrumb", HTMLElement);
const status = getElement("status", HTMLElement);
const readiness = getElement("readiness", HTMLElement);

let route: Route | null = null;
let wasRunning = false;
let newestBeforeRun = getHistory()[0];

function createNotFoundPage(): Page {
  return {
    title: "Página não encontrada",
    element: box(
      "div",
      "page",
      pageTitle("Página não encontrada"),
      box("p", "page-text", "O endereço mudou ou foi digitado errado."),
      box("div", "page-back", link("#/inicio", "text-link", "Ir para o início")),
    ),
    update: () => undefined,
  };
}

function findCaseRoute(caseId: string): Route {
  const item = findCatalogCase(caseId);

  return { section: "casos", page: item === null ? createNotFoundPage() : createCasePage(item) };
}

function findSectionRoute(section: string, query: string): Route {
  switch (section) {
    case "":
    case "inicio":
      return { section: "inicio", page: createHomePage() };
    case "casos":
      return { section, page: createCasesPage(parseFilter(new URLSearchParams(query))) };
    case "regras":
      return { section, page: createRulesPage() };
    case "historico":
      return { section, page: createHistoryPage() };
    case "configuracoes":
      return { section, page: createSettingsPage() };
    default:
      return { section: null, page: createNotFoundPage() };
  }
}

function findRoute(address: string): Route {
  const [path = "", query = ""] = address.replace(/^#/, "").split("?", 2);
  const [, section = "", caseId = null, ...rest] = path.split("/");

  if (caseId === null) {
    return findSectionRoute(section, query);
  }

  if (section === "casos" && rest.length === 0) {
    return findCaseRoute(caseId);
  }

  return { section: null, page: createNotFoundPage() };
}

function updateBreadcrumb({ section, page }: Route): void {
  const current = box("li", "", page.title);
  current.setAttribute("aria-current", "page");

  const isInsideCases = section === "casos" && page.title !== "Casos";

  breadcrumb.replaceChildren(
    ...(isInsideCases ? [box("li", "", link(sectionHref("casos"), "", "Casos"))] : []),
    current,
  );
}

function openPage(): void {
  const isFirstPage = route === null;

  route?.page.dispose?.();
  route = findRoute(location.hash);
  route.page.update();
  view.replaceChildren(route.page.element);
  document.title = `${route.page.title} | ${PRODUCT_NAME}`;
  updateBreadcrumb(route);
  markSection(route.section);

  // The home page already says this in its title.
  readiness.hidden = route.section === "inicio";

  if (isFirstPage) {
    return;
  }

  // Tells a screen reader that the page changed, as a full page load would.
  scrollTo(0, 0);
  view.querySelector("h1")?.focus({ preventScroll: true });
}

function announceEnd(): void {
  const isRunning = CATALOG.some((item) => getSituation(item) === "running");

  if (wasRunning && !isRunning) {
    // A test that was stopped leaves no entry in the history.
    status.textContent =
      getHistory()[0] === newestBeforeRun
        ? "Teste parado."
        : `Teste terminado. Casos para resolver: ${countToResolve()}.`;
  }

  if (!wasRunning && isRunning) {
    status.textContent = "Teste rodando.";
    newestBeforeRun = getHistory()[0];
  }

  wasRunning = isRunning;
}

function updateEverything(): void {
  document.documentElement.dataset["text"] = hasLargeText() ? "large" : "normal";
  updateShell();
  route?.page.update();
  announceEnd();
}

startShell();
startSearch();
openPage();
updateEverything();
subscribe(updateEverything);
addEventListener("hashchange", openPage);

// Keeps "há 2 minutos" true while the page stays open.
setInterval(() => route?.page.update(), CLOCK_MS);
