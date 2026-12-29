import { account } from "../../packages/contracts/account";

export type Access =
  | { mode: "login"; email?: string; changed?: boolean }
  | { mode: "register"; email: string }
  | { mode: "recover"; email?: string; invalid?: boolean }
  | { mode: "reset"; token: string };

export type Screen =
  | Access
  | { mode: "loading" | "offline" | "sent" }
  | { mode: "account"; email: string; restored: boolean };
type Fields = { email: string; password: string };
const timeout = 10000;

export async function session(signal: AbortSignal): Promise<Screen> {
  const response = await fetch("/api/session", {
    signal: AbortSignal.any([signal, AbortSignal.timeout(timeout)]),
  });
  if (response.status === 401) {
    return { mode: "login" };
  }

  if (!response.ok) {
    return { mode: "offline" };
  }

  return { mode: "account", restored: true, ...account.parse(await response.json()) };
}

function post(operation: Access["mode"] | "logout", body: object) {
  return fetch("/api/" + operation, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeout),
  });
}

export async function signOut() {
  const response = await post("logout", {});
  if (response.status !== 204) {
    throw new Error("Sign-out failed.");
  }
}

function payload(screen: Access, values: Fields) {
  if (screen.mode === "recover") {
    return { email: values.email };
  }

  if (screen.mode === "reset") {
    return { token: screen.token, newPassword: values.password };
  }

  return values;
}

export async function submitAccess(screen: Access, values: Fields): Promise<Screen | string> {
  const response = await post(screen.mode, payload(screen, values));
  if (response.status === 429) {
    return "Muitas tentativas. Aguarde um minuto e tente de novo.";
  }

  if (screen.mode === "recover" && response.status === 204) {
    return { mode: "sent" };
  }

  if (screen.mode === "reset" && response.status === 400) {
    return { mode: "recover", invalid: true };
  }

  if (screen.mode === "reset" && response.status === 204) {
    return { mode: "login", changed: true };
  }

  return signInResult(response);
}

async function signInResult(response: Response): Promise<Screen | string> {
  if (response.status === 200) {
    return { mode: "account", restored: false, ...account.parse(await response.json()) };
  }

  if (response.status === 401) {
    return "E-mail ou senha incorretos. Confira os dados e tente de novo.";
  }

  if (response.status === 422) {
    return "Não foi possível criar a conta. Se já tem cadastro, tente entrar.";
  }

  return "Serviço indisponível. Tente novamente em instantes.";
}
