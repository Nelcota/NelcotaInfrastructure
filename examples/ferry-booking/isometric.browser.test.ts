import { afterAll, beforeAll, expect, setDefaultTimeout, test } from "bun:test";

import { openPage, read, servePage, TEST_LIMIT_MS, waitForText } from "../browser";
import ferry from "./isometric.html";

let server: Bun.Server<undefined>;

setDefaultTimeout(TEST_LIMIT_MS);

beforeAll(() => {
  server = servePage(ferry);
});

afterAll(() => server.stop(true));

test("the ticket shows what was sent, even if the form changes while it is sent", async () => {
  using page = await openPage(server.url.href);
  const { view } = page;

  await view.scrollTo("#full-name");
  await view.click("#full-name");
  await view.type("Ana Souza");
  await view.click("#phone");
  await view.type("48999990000");
  await view.click("#plate");
  await view.type("ABC1D23");
  await view.press("Enter");
  await waitForText(view, "Reservando");

  await view.evaluate(`(() => {
    document.querySelector('[name="vehicle"][value="truck"]').click();
    document.querySelector('[name="departure"][value="1130"]').click();
    document.getElementById("full-name").value = "Bia";
  })()`);
  await waitForText(view, "Lugar reservado");

  const ticket = await read(view, "document.getElementById('confirmation').innerText");

  expect(ticket).toContain("8h30");
  expect(ticket).toContain("Ana Souza");
  expect(ticket).toContain("38,00");
  expect(page.errors).toEqual([]);
});
