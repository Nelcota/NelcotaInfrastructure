/* What the browser tests of the examples share. */

export const COMPUTER = { width: 1280, height: 800 };
export const PHONE = { width: 320, height: 640 };
export const TEST_LIMIT_MS = 15_000;

const CHECK_INTERVAL_MS = 25;
const MAX_CHECKS = 200;

// Fonts and any other site stay out, so the test gives the same result without internet.
const ONLY_THIS_COMPUTER = "--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1";

export interface OpenPage extends Disposable {
  view: Bun.WebView;
  errors: string[];
}

export function servePage(page: Bun.HTMLBundle): Bun.Server<undefined> {
  return Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    development: false,
    routes: { "/": page },
  });
}

export async function openPage(address: string, size = COMPUTER): Promise<OpenPage> {
  const errors: string[] = [];
  const view = new Bun.WebView({
    backend: { type: "chrome", argv: [ONLY_THIS_COMPUTER] },
  });

  // The browser only reports errors after a first page is open.
  await view.navigate("about:blank");
  view.addEventListener("Runtime.exceptionThrown", (event: Event) => {
    errors.push(event instanceof MessageEvent ? JSON.stringify(event.data) : event.type);
  });
  await view.cdp("Runtime.enable");

  // The constructor cannot make a window as narrow as a phone. This can.
  await view.resize(size.width, size.height);
  await view.navigate(address);

  return { view, errors, [Symbol.dispose]: () => view.close() };
}

export async function read(view: Bun.WebView, script: string): Promise<string> {
  return String(await view.evaluate(script));
}

export async function waitForText(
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

/** Moves the clock of the page, so nobody waits for what it does later. */
export async function skipTime(view: Bun.WebView, milliseconds: number): Promise<void> {
  const { promise: skipped, resolve } = Promise.withResolvers<void>();

  view.addEventListener("Emulation.virtualTimeBudgetExpired", () => resolve(), { once: true });
  await view.cdp("Emulation.setVirtualTimePolicy", { policy: "advance", budget: milliseconds });
  await skipped;

  // The clock stops at the end of the jump, and a stopped page never finishes loading again.
  await view.cdp("Emulation.setVirtualTimePolicy", { policy: "advance" });
}
