import { Database } from "bun:sqlite";
import { expect, setDefaultTimeout, test } from "bun:test";

import { openPage, PHONE, read, TEST_LIMIT_MS, waitForText } from "../../examples/browser";
import { startServer } from "../api/server";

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
    `(async () => {
      const hands = [...document.querySelectorAll("main img")].map(image => image.parentElement);
      const motion = hands.flatMap(hand => hand.getAnimations());
      await Promise.all(motion.map(animation => animation.finished));
      const [left, right] = hands.map(hand => hand.getBoundingClientRect());
      const center = document.documentElement.clientWidth / 2;

      return document.querySelector("form").hidden && left.width > 0 && right.width > 0 &&
        Math.abs(left.right - center) < 1 && Math.abs(right.left - center) < 1 &&
        Math.abs(left.top - right.top) < 1 && left.left <= 0 && right.right >= center * 2 - 1;
    })()`,
  );
}

test("registers with Enter, restores the session and joins the hands on sign-in", async () => {
  using database = new Database(":memory:");
  const server = await startServer(database, crypto.randomUUID(), 0);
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
    expect(await handsMeet(view)).toBe("true");
    await view.reload();
    await waitForText(view, "reader@example.test");
    expect(await handsMeet(view)).toBe("true");
    await view.click("#logout");
    await waitForText(view, "Criar conta");
    await view.click("#email");
    await view.type("reader@example.test");
    await view.press("Tab");
    await view.type("a sample passphrase");
    await view.click("#submit");
    await waitForText(view, "reader@example.test");
    await waitForText(view, "Sair da conta");
    expect(await handsMeet(view)).toBe("true");
    expect(await read(view, "document.cookie")).toBe("");
    expect(page.errors).toEqual([]);
  } finally {
    await server.stop(true);
  }
});

test("extends both arms to the edges of an ultrawide screen", async () => {
  using database = new Database(":memory:");
  const server = await startServer(database, crypto.randomUUID(), 0);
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
  const server = await startServer(database, crypto.randomUUID(), 0);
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
