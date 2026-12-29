import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  setDefaultTimeout,
  test,
} from "bun:test";

import app from "./app.html";

const COMPUTER = { width: 1280, height: 800 };
const PHONE = { width: 320, height: 640 };
const TEST_LIMIT_MS = 15_000;
const CHECK_INTERVAL_MS = 25;
const MAX_CHECKS = 200;
const LONGEST_RUN_MS = 30_000;

// Fonts and any other site stay out, so the test gives the same result without internet.
const ONLY_THIS_COMPUTER = "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1";

let server: Bun.Server<undefined>;
let pageErrors: string[] = [];

setDefaultTimeout(TEST_LIMIT_MS);

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    development: false,
    routes: { "/": app },
  });
});

afterAll(() => server.stop(true));

beforeEach(() => {
  pageErrors = [];
});

function rememberError(event: Event): void {
  pageErrors.push(event instanceof MessageEvent ? JSON.stringify(event.data) : event.type);
}

async function openApp(address: string, size = COMPUTER): Promise<Bun.WebView> {
  const view = new Bun.WebView({
    backend: { type: "chrome", argv: [ONLY_THIS_COMPUTER] },
  });

  // The browser only reports errors after a first page is open.
  await view.navigate("about:blank");
  view.addEventListener("Runtime.exceptionThrown", rememberError);
  await view.cdp("Runtime.enable");

  // The constructor cannot make a window as narrow as a phone. This can.
  await view.resize(size.width, size.height);
  await view.navigate(`${server.url.href}${address}`);

  return view;
}

async function read(view: Bun.WebView, script: string): Promise<string> {
  return String(await view.evaluate(script));
}

async function waitForText(
  view: Bun.WebView,
  text: string,
  checksLeft = MAX_CHECKS,
): Promise<void> {
  const shown = await read(view, "document.body.innerText");

  if (shown.includes(text)) {
    return;
  }

  if (checksLeft === 0) {
    throw new Error(`"${text}" did not appear. The page shows:\n${shown}`);
  }

  await Bun.sleep(CHECK_INTERVAL_MS);

  return waitForText(view, text, checksLeft - 1);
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

/** Moves the clock of the page, so nobody waits for the recording to play. */
async function skipTime(view: Bun.WebView, milliseconds: number): Promise<void> {
  const { promise: skipped, resolve } = Promise.withResolvers<void>();

  view.addEventListener("Emulation.virtualTimeBudgetExpired", () => resolve(), { once: true });
  await view.cdp("Emulation.setVirtualTimePolicy", { policy: "advance", budget: milliseconds });
  await skipped;

  // The clock stops at the end of the jump, and a stopped page never finishes loading again.
  await view.cdp("Emulation.setVirtualTimePolicy", { policy: "advance" });
}

describe("agent test system", () => {
  test("fixes a failed case with the keyboard and remembers it after a reload", async () => {
    await using view = await openApp("#/inicio");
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
    expect(pageErrors).toEqual([]);
  });

  test("explains an empty search and gives the focus back after Esc", async () => {
    await using view = await openApp("#/inicio");

    await view.click("#search-button");
    await view.type("xyz");
    await waitForText(view, "Nada encontrado para “xyz”");

    await view.press("Escape");
    expect(await read(view, "document.querySelector('dialog[open]') === null")).toBe("true");
    expect(await read(view, "document.activeElement.id")).toBe("search-button");
    expect(pageErrors).toEqual([]);
  });

  test("opens a page from the menu on a phone, with nothing cut at the edge", async () => {
    await using view = await openApp("#/inicio", PHONE);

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
    expect(pageErrors).toEqual([]);
  });

  test("shows the way back when the address does not exist", async () => {
    await using view = await openApp("#/casos/nao-existe");
    await waitForText(view, "Página não encontrada");

    await view.click('main a[href="#/inicio"]');
    await waitForText(view, "Para resolver");
    expect(pageErrors).toEqual([]);
  });
});
