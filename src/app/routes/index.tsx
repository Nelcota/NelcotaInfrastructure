import { createFileRoute } from "@tanstack/react-router";

import { Login } from "../../modules/identity";

import loginStyles from "../../modules/identity/styles.css?url";

export const Route = createFileRoute("/")({
  head: () => ({ links: [{ rel: "stylesheet", href: loginStyles }] }),
  component: Login,
});
