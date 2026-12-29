import { Database } from "bun:sqlite";
import { expect, setDefaultTimeout, test } from "bun:test";

import { openPage, PHONE, read, TEST_LIMIT_MS, waitForText } from "../examples/browser";
import { startServer } from "../src/app/http";

setDefaultTimeout(TEST_LIMIT_MS);

function isLoginCentered(view: Bun.WebView) {
  return read(
    view,
    `(() => {
    const form = document.querySelector('form').getBoundingClientRect();
    const content = document.querySelector('main section').getBoundingClientRect();
    const center = document.documentElement.clientWidth / 2;

    const hands = [...document.querySelectorAll('main img')];

    return hands.length === 2 && hands.every(hand => hand.complete && hand.naturalWidth > 0) &&
      Math.abs(content.top + content.height / 2 - innerHeight / 2) < 1 &&
      Math.abs(content.left + content.width / 2 - center) < 1 &&
      Math.abs(form.left + form.width / 2 - center) < 1 &&
      document.querySelector('button[type="submit"]').getBoundingClientRect().bottom <= innerHeight;
  })()`,
  );
}

function handsMeet(view: Bun.WebView) {
  return read(
    view,
    `(() => {
      const hands = [...document.querySelectorAll("main img")].map(image => image.parentElement);
      const [left, right] = hands.map(hand => hand.getBoundingClientRect());
      const center = document.documentElement.clientWidth / 2;

      return document.querySelector("form") === null && left.width > 0 && right.width > 0 &&
        Math.abs(left.right - center) < 1 && Math.abs(right.left - center) < 1 &&
        Math.abs(left.top - right.top) < 1 && left.left <= 0 && right.right >= center * 2 - 1;
    })()`,
  );
}

test("registers with Enter, restores the session and joins the hands on sign-in", async () => {
  using database = new Database(":memory:");
  const server = await startServer(database, 0, { identity: { secret: crypto.randomUUID() } });
  try {
    using page = await openPage(server.url.href);
    const { view } = page;
    await waitForText(view, "Criar conta");
    expect(await isLoginCentered(view)).toBe("true");
    await view.resize(820, 750);
    expect(
      await read(
        view,
        `document.querySelector("main img").getBoundingClientRect().top >=
      document.querySelector("header span").getBoundingClientRect().bottom`,
      ),
    ).toBe("true");
    expect(await isLoginCentered(view)).toBe("true");
    await view.click("#switch");
    await waitForText(view, "Crie sua conta");
    await view.click("#email");
    await view.type("reader@example.test");
    await view.press("Tab");
    await view.type("a sample passphrase");
    await view.press("Enter");
    await waitForText(view, "reader@example.test");
    await waitForText(view, "Sair da conta");
    await expect.poll(() => handsMeet(view), { timeout: 3000 }).toBe("true");
    await view.reload();
    await waitForText(view, "reader@example.test");
    await expect.poll(() => handsMeet(view), { timeout: 3000 }).toBe("true");
    await view.click("#logout");
    await waitForText(view, "Criar conta");
    await view.click("#email");
    await view.type("reader@example.test");
    await view.press("Tab");
    await view.type("a sample passphrase");
    await view.click("#submit");
    await waitForText(view, "reader@example.test");
    await waitForText(view, "Sair da conta");
    await expect.poll(() => handsMeet(view), { timeout: 3000 }).toBe("true");
    expect(await read(view, "document.cookie")).toBe("");
    expect(page.errors).toEqual([]);
  } finally {
    await server.stop(true);
  }
});

test("requests a link on a phone and resets the password from the email", async () => {
  using database = new Database(":memory:");
  let link = "";
  const server = await startServer(database, 0, {
    identity: {
      secret: crypto.randomUUID(),
      sendReset(_email, url) {
        link = url;

        return Promise.resolve();
      },
    },
  });
  try {
    const email = "reader@example.test";
    const created = await fetch(new URL("/api/register", server.url), {
      method: "POST",
      headers: { origin: server.url.origin, "content-type": "application/json" },
      body: JSON.stringify({ email, password: "a sample passphrase" }),
      signal: AbortSignal.timeout(4000),
    });
    expect(created.status).toBe(200);
    using page = await openPage(server.url.href, PHONE);
    const { view } = page;
    await waitForText(view, "Esqueci minha senha");
    expect(await read(view, 'document.querySelectorAll("input[type=checkbox]").length')).toBe("0");
    await view.click("#forgot");
    await waitForText(view, "Recuperar senha");
    await view.click("#submit");
    await waitForText(view, "Informe seu e-mail.");
    await view.type(email);
    await view.press("Enter");
    await waitForText(view, "Confira seu e-mail");
    expect(link.startsWith(server.url.href + "#reset=")).toBe(true);
    await view.click("#switch");
    await waitForText(view, "Entrar na conta");

    using resetPage = await openPage(link, PHONE);
    const reset = resetPage.view;
    await waitForText(reset, "Salvar nova senha");
    expect(await read(reset, "location.hash")).toBe("");
    await reset.click("#password");
    await reset.type("a new sample passphrase");
    await reset.press("Enter");
    await waitForText(reset, "Senha alterada");
    await reset.navigate("about:blank");
    await reset.navigate(link);
    await waitForText(reset, "Salvar nova senha");
    await reset.click("#password");
    await reset.type("a different passphrase");
    await reset.click("#submit");
    await waitForText(reset, "Link inválido ou expirado");
    expect(page.errors).toEqual([]);
    expect(resetPage.errors).toEqual([]);
  } finally {
    await server.stop(true);
  }
});

test("keeps the form still while both arms drift and respects reduced motion", async () => {
  using database = new Database(":memory:");
  const server = await startServer(database, 0, { identity: { secret: crypto.randomUUID() } });
  try {
    using page = await openPage(server.url.href);
    const { view } = page;
    await waitForText(view, "Criar conta");
    const preference = (value: string) =>
      view.cdp("Emulation.setEmulatedMedia", {
        features: [{ name: "prefers-reduced-motion", value }],
      });
    const running = `[...document.querySelectorAll("main img")].filter(image =>
        image.getAnimations().some(animation => animation.playState === "running")).length`;
    await preference("no-preference");
    await expect.poll(() => read(view, running)).toBe("2");
    expect(await isLoginCentered(view)).toBe("true");
    await preference("reduce");
    await expect.poll(() => read(view, running)).toBe("0");
    expect(await isLoginCentered(view)).toBe("true");
    expect(page.errors).toEqual([]);
  } finally {
    await server.stop(true);
  }
});

test("extends both arms to the edges of an ultrawide screen", async () => {
  using database = new Database(":memory:");
  const server = await startServer(database, 0, { identity: { secret: crypto.randomUUID() } });
  try {
    using page = await openPage(server.url.href, { width: 2752, height: 1020 });
    const { view } = page;
    await waitForText(view, "Criar conta");

    expect(await read(view, "innerWidth")).toBe("2752");
    expect(await isLoginCentered(view)).toBe("true");
    expect(
      await read(
        view,
        `(() => {
          const [left, right] = [...document.querySelectorAll("main img")]
            .map(image => image.getBoundingClientRect());
          return left.left <= 0 && right.right >= document.documentElement.clientWidth - 1;
        })()`,
      ),
    ).toBe("true");
    expect(page.errors).toEqual([]);
  } finally {
    await server.stop(true);
  }
});

test("shows field errors, moves focus and fits a narrow phone", async () => {
  using database = new Database(":memory:");
  const server = await startServer(database, 0, { identity: { secret: crypto.randomUUID() } });
  try {
    using page = await openPage(server.url.href, PHONE);
    const { view } = page;
    await waitForText(view, "Criar conta");
    expect(await isLoginCentered(view)).toBe("true");
    await view.click("#submit");
    await waitForText(view, "Informe seu e-mail.");
    expect(await read(view, "document.activeElement.id")).toBe("email");
    expect(await read(view, "innerWidth")).toBe(String(PHONE.width));
    expect(
      await read(
        view,
        `[...document.querySelectorAll("header *,form *")].some(element=>element.getBoundingClientRect().right>innerWidth)`,
      ),
    ).toBe("false");
    expect(page.errors).toEqual([]);
  } finally {
    await server.stop(true);
  }
});
