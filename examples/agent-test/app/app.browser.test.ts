import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";

import {
  COMPUTER,
  openPage,
  PHONE,
  read,
  servePage,
  skipTime,
  TEST_LIMIT_MS,
  waitForText,
} from "../../browser";
import type { OpenPage } from "../../browser";
import app from "./app.html";
import { CATALOG } from "./state/catalog";

const LONGEST_RUN_MS = 30_000;

let server: Bun.Server<undefined>;

setDefaultTimeout(TEST_LIMIT_MS);

beforeAll(() => {
  server = servePage(app);
});

afterAll(() => server.stop(true));

async function openApp(address: string, size = COMPUTER): Promise<OpenPage> {
  return openPage(`${server.url.href}${address}`, size);
}

/** The page hides what passes its edge, so a sideways scroll would never show the problem. */
async function findCutElements(view: Bun.WebView): Promise<string> {
  return read(
    view,
    `[...document.querySelectorAll("header *, main *")]
      .filter((element) => element.getBoundingClientRect().right > innerWidth)
      .map((element) => element.outerHTML.slice(0, 80))
      .join("\\n")`,
  );
}

describe("finding the way", () => {
  test("fixes a failed case with the keyboard and remembers it after a reload", async () => {
    using page = await openApp("#/inicio");
    const { view } = page;
    await waitForText(view, "2 com problema");

    await view.press("k", { modifiers: ["Control"] });
    await view.type("reembolso");
    await view.press("Enter");
    await waitForText(view, "Prometeu um reembolso que não podia");

    await view.press("Tab");
    expect(await read(view, "document.activeElement.innerText")).toBe("Adicionar regra e testar");

    await view.press("Enter");
    await waitForText(view, "O agente está conversando com um cliente simulado.");
    await skipTime(view, LONGEST_RUN_MS);
    await waitForText(view, "Passou nas 4 conferências");

    await view.reload();
    await waitForText(view, "Passou nas 4 conferências");
    expect(page.errors).toEqual([]);
  });

  test("explains an empty search and gives the focus back after Esc", async () => {
    using page = await openApp("#/inicio");
    const { view } = page;

    await view.click("#search-button");
    await view.type("xyz");
    await waitForText(view, "Nada encontrado para “xyz”");

    await view.press("Escape");
    expect(await read(view, "document.querySelector('dialog[open]') === null")).toBe("true");
    expect(await read(view, "document.activeElement.id")).toBe("search-button");
    expect(page.errors).toEqual([]);
  });

  test("opens a page from the menu on a phone, with nothing cut at the edge", async () => {
    using page = await openApp("#/inicio", PHONE);
    const { view } = page;

    await view.click('button[aria-label="Abrir menu"]');
    await view.click('dialog[open] a[href="#/historico"]');
    await waitForText(view, "Os últimos 100 testes");

    expect(await read(view, "location.hash")).toBe("#/historico");
    expect(await read(view, "document.querySelector('dialog[open]') === null")).toBe("true");
    expect(await read(view, "innerWidth")).toBe(String(PHONE.width));
    expect(await findCutElements(view)).toBe("");

    // view.goBack() waits for a full load, which a page inside the app never has.
    await view.evaluate("history.back()");
    await waitForText(view, "Para resolver");
    expect(await read(view, "document.querySelector('dialog[open]') === null")).toBe("true");
    expect(page.errors).toEqual([]);
  });

  test("shows the way back when the address does not exist", async () => {
    using page = await openApp("#/casos/nao-existe");
    const { view } = page;
    await waitForText(view, "Página não encontrada");

    await view.click('main a[href="#/inicio"]');
    await waitForText(view, "Para resolver");
    expect(page.errors).toEqual([]);
  });
});

describe("running tests", () => {
  test("ignores a second press while every case is being tested", async () => {
    using page = await openApp("#/casos");
    const { view } = page;

    // The second press comes right after the first one, before any case ends.
    await view.evaluate(`(() => {
      const button = document.getElementById("run-all");
      const { setTimeout: startTimer } = window;
      window.startedTimers = 0;
      window.setTimeout = (...args) => {
        window.startedTimers += 1;
        return startTimer(...args);
      };
      button.click();
      button.click();
    })()`);

    expect(await read(view, "window.startedTimers")).toBe(String(CATALOG.length));
    expect(page.errors).toEqual([]);
  });

  test("says that a test was stopped, not that it ended", async () => {
    using page = await openApp("#/casos/atraso");
    const { view } = page;

    await view.click("#run-case");
    await waitForText(view, "Parar teste");
    await view.click("#run-case");
    await waitForText(view, "Testar de novo");

    expect(await read(view, "document.getElementById('status').textContent")).toBe("Teste parado.");
    expect(page.errors).toEqual([]);
  });
});
