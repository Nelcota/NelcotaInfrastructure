import {
  History,
  House,
  ListChecks,
  MessagesSquare,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  X,
} from "lucide";
import type { IconNode } from "lucide";

import { getElement } from "../../../page";
import { createIcon } from "../../agent/outcome";
import { box, button, closeOnOutsidePress, icon, link } from "../elements/dom";
import { readinessOf } from "../state/app-state";
import { CATALOG } from "../state/catalog";
import { countToResolve, getSituation } from "../state/store";

export type SectionId = "inicio" | "casos" | "regras" | "historico" | "configuracoes";

export interface Section {
  id: SectionId;
  name: string;
  icon: IconNode;
}

export const SECTIONS: Section[] = [
  { id: "inicio", name: "Início", icon: House },
  { id: "casos", name: "Casos", icon: MessagesSquare },
  { id: "regras", name: "Regras", icon: ListChecks },
  { id: "historico", name: "Histórico", icon: History },
  { id: "configuracoes", name: "Configurações", icon: Settings },
];

const SIDEBAR_KEY = "agent-tests-sidebar";
const MAX_COUNT = 99;
const READINESS_TEXTS = {
  passed: "Pronto para atender",
  running: "Testando",
  failed: "Ainda não pode atender",
};
const sidebar = getElement("sidebar", HTMLElement);
const drawer = getElement("drawer", HTMLDialogElement);
const drawerSidebar = getElement("drawer-sidebar", HTMLElement);
const menuButton = getElement("menu-button", HTMLButtonElement);
const readiness = getElement("readiness", HTMLAnchorElement);
const tooltip = getElement("tooltip", HTMLElement);
const phone = matchMedia("(width < 48rem)");

export function sectionHref(id: SectionId): string {
  return `#/${id}`;
}

function createRow(section: Section): HTMLAnchorElement {
  const row = link(
    sectionHref(section.id),
    "nav-row",
    box("span", "icon", icon(section.icon)),
    box("span", "label", section.name),
  );
  row.dataset["section"] = section.id;

  if (section.id === "casos") {
    row.append(box("span", "count"), box("span", "badge"));
  }

  return row;
}

function fillSidebar(container: HTMLElement, headerButton: HTMLButtonElement): void {
  const mainRows = SECTIONS.filter((section) => section.id !== "configuracoes").map(createRow);
  const footerRows = SECTIONS.filter((section) => section.id === "configuracoes").map(createRow);

  container.append(
    box(
      "div",
      "sidebar-header",
      link(
        sectionHref("inicio"),
        "nav-row brand-row",
        box("span", "icon", box("span", "mark", "V")),
        box("span", "label", "Loja Varal"),
      ),
      headerButton,
    ),
    box("div", "nav-scroll", box("div", "nav-group", ...mainRows)),
    box("div", "sidebar-footer", ...footerRows),
  );
}

// Collapsing on a computer

// The script in the page's head sets this before the first paint, so the menu never blinks.
function isCollapsed(): boolean {
  return document.documentElement.dataset["sidebar"] === "collapsed";
}

function saveCollapsed(collapsed: boolean): void {
  try {
    localStorage.setItem(SIDEBAR_KEY, collapsed ? "collapsed" : "open");
  } catch (error) {
    console.warn("Could not save the menu state", error);
  }
}

const collapseButton = button("icon-button collapse-button", toggleSidebar);

function showCollapsed(collapsed: boolean): void {
  document.documentElement.dataset["sidebar"] = collapsed ? "collapsed" : "open";
  collapseButton.setAttribute("aria-expanded", String(!collapsed));
  collapseButton.replaceChildren(icon(collapsed ? PanelLeftOpen : PanelLeftClose));
}

export function toggleSidebar(): void {
  const collapsed = !isCollapsed();

  showCollapsed(collapsed);
  saveCollapsed(collapsed);
  hideTooltip();
}

// A collapsed menu shows only icons, so the name appears beside the one in use.

function hideTooltip(): void {
  if (tooltip.matches(":popover-open")) {
    tooltip.hidePopover();
  }
}

function showTooltip(event: Event): void {
  const row = event.target instanceof Element ? event.target.closest(".nav-row") : null;

  if (row === null || !isCollapsed()) {
    hideTooltip();

    return;
  }

  const bounds = row.getBoundingClientRect();

  tooltip.textContent = row.querySelector(".label")?.textContent ?? "";
  tooltip.style.left = `${bounds.right + 12}px`;
  tooltip.style.top = `${bounds.top + bounds.height / 2}px`;
  tooltip.showPopover();
}

// The menu on a phone. Its entry in the history makes the Back button close it.

function hasMenuEntry(): boolean {
  const entry: unknown = history.state;

  return typeof entry === "object" && entry !== null && "overlay" in entry;
}

function syncDrawer(): void {
  const isOpen = hasMenuEntry() && phone.matches;

  if (isOpen && !drawer.open) {
    drawer.showModal();
  }

  if (!isOpen && drawer.open) {
    drawer.close();
  }

  menuButton.setAttribute("aria-expanded", String(isOpen));
}

function followDrawerLink(event: MouseEvent): void {
  const target = event.target instanceof Element ? event.target.closest("a[href]") : null;
  const opensElsewhere = event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;

  if (!(target instanceof HTMLAnchorElement) || opensElsewhere) {
    return;
  }

  // The destination takes the place of the menu's entry, so Back does not reopen the menu.
  event.preventDefault();
  history.replaceState(null, "");
  location.replace(target.href);
  drawer.close();
}

// Shared updates

export function markSection(current: SectionId | null): void {
  for (const row of document.querySelectorAll<HTMLElement>(".nav-row[data-section]")) {
    const isCurrent = row.dataset["section"] === current;

    row.toggleAttribute("autofocus", isCurrent);
    row.removeAttribute("aria-current");

    if (isCurrent) {
      row.setAttribute("aria-current", "page");
    }
  }
}

export function updateShell(): void {
  const state = readinessOf(CATALOG.map(getSituation));
  const count = countToResolve();

  for (const badge of document.querySelectorAll<HTMLElement>(".nav-row .count")) {
    const shown = count > MAX_COUNT ? `${MAX_COUNT}+` : String(count);

    badge.hidden = count === 0;
    badge.replaceChildren(shown, box("span", "visually-hidden", " para resolver"));
    badge.closest(".nav-row")?.classList.toggle("has-count", count > 0);
  }

  readiness.replaceChildren(
    state === "running" ? box("span", "spinner") : createIcon(state),
    box("span", "readiness-text", READINESS_TEXTS[state]),
  );
}

export function startShell(): void {
  const closeButton = button("icon-button collapse-button", () => drawer.close(), icon(X));
  closeButton.setAttribute("aria-label", "Fechar menu");
  collapseButton.id = "collapse-button";
  collapseButton.setAttribute("aria-label", "Recolher menu");
  collapseButton.setAttribute("aria-controls", "sidebar");

  fillSidebar(sidebar, collapseButton);
  fillSidebar(drawerSidebar, closeButton);
  showCollapsed(isCollapsed());

  sidebar.addEventListener("pointerover", showTooltip);
  sidebar.addEventListener("focusin", showTooltip);
  sidebar.addEventListener("pointerleave", hideTooltip);
  sidebar.addEventListener("focusout", hideTooltip);

  menuButton.addEventListener("click", () => {
    history.pushState({ overlay: "menu" }, "");
    syncDrawer();
  });
  closeOnOutsidePress(drawer);
  drawer.addEventListener("click", followDrawerLink);
  drawer.addEventListener("close", () => {
    menuButton.setAttribute("aria-expanded", "false");

    if (hasMenuEntry()) {
      history.back();
    }
  });
  addEventListener("popstate", syncDrawer);
  phone.addEventListener("change", syncDrawer);
  syncDrawer();
}
