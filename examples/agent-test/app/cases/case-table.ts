import { CircleCheck, Clock, MessagesSquare, Tag } from "lucide";
import type { IconNode } from "lucide";

import { countFailures } from "../../agent/agent-run";
import { box, icon, link, situationBadge, timeAgo } from "../elements/dom";
import type { HistoryEntry } from "../state/app-state";
import { findCatalogCase } from "../state/catalog";
import type { CatalogCase } from "../state/catalog";
import { getResults, getSituation, lastTestOf } from "../state/store";

export interface CaseRow {
  id: string;
  item: CatalogCase;
  testedAtMs: number | null;
  result: HTMLElement;
}

export function rowOfCase(item: CatalogCase): CaseRow {
  return {
    id: `case-link-${item.id}`,
    item,
    testedAtMs: lastTestOf(item.id)?.finishedAtMs ?? null,
    result: situationBadge(getSituation(item), countFailures(getResults(item) ?? [])),
  };
}

export function rowOfEntry(entry: HistoryEntry): CaseRow[] {
  const item = findCatalogCase(entry.caseId);

  if (item === null) {
    return [];
  }

  return [
    {
      id: `entry-${entry.caseId}-${entry.finishedAtMs}`,
      item,
      testedAtMs: entry.finishedAtMs,
      result: situationBadge(entry.failures === 0 ? "passed" : "failed", entry.failures),
    },
  ];
}

function createHeader(text: string, iconNode: IconNode): HTMLElement {
  const header = box("th", "", box("span", "column-name", icon(iconNode), text));
  header.setAttribute("scope", "col");

  return header;
}

function createRow({ id, item, testedAtMs, result }: CaseRow): HTMLElement {
  const nameLink = link(`#/casos/${item.id}`, "row-link", item.name);
  nameLink.id = id;

  const name = box("th", "", nameLink);
  name.setAttribute("scope", "row");

  return box(
    "tr",
    "",
    name,
    box("td", "cell-topic", item.topic),
    box("td", "cell-time", testedAtMs === null ? "Nunca" : timeAgo(testedAtMs)),
    box("td", "cell-result", result),
  );
}

export function createCaseTable(caption: string, timeHeader: string, rows: CaseRow[]): HTMLElement {
  return box(
    "table",
    "case-table",
    box("caption", "visually-hidden", caption),
    box(
      "thead",
      "",
      box(
        "tr",
        "",
        createHeader("Caso", MessagesSquare),
        createHeader("Assunto", Tag),
        createHeader(timeHeader, Clock),
        createHeader("Resultado", CircleCheck),
      ),
    ),
    box("tbody", "", ...rows.map(createRow)),
  );
}
