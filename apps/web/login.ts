import {
  ArrowRight,
  createElement,
  Eye,
  EyeOff,
  type IconNode,
  LockKeyhole,
  LogOut,
  Mail,
  ShieldCheck,
} from "lucide";

import { getElement } from "../../examples/page";
import {
  account,
  email,
  MAX_EMAIL,
  MAX_PASSWORD,
  MIN_PASSWORD,
  password,
} from "../../packages/contracts/account";

const form = getElement("access", HTMLFormElement);
const hands = Array.from(getElement("hands", HTMLDivElement).children);
const address = getElement("email", HTMLInputElement);
const passphrase = getElement("password", HTMLInputElement);
const remember = getElement("remember", HTMLInputElement);
const submit = getElement("submit", HTMLButtonElement);
const reveal = getElement("reveal", HTMLButtonElement);
const change = getElement("switch", HTMLButtonElement);
const logout = getElement("logout", HTMLButtonElement);
const retry = getElement("retry", HTMLButtonElement);
const title = getElement("title", HTMLHeadingElement);
const subtitle = getElement("subtitle", HTMLParagraphElement);
const alternative = getElement("alternative", HTMLParagraphElement);
const hint = getElement("hint", HTMLParagraphElement);
const error = getElement("error", HTMLParagraphElement);
const action = getElement("action", HTMLSpanElement);
const lengthHint = `Use de ${MIN_PASSWORD} a ${MAX_PASSWORD} caracteres.`;
const timeoutMs = 10000;

type Operation = "session" | "login" | "register" | "logout";
let mode: "login" | "register" = "login";
let pending = false;

function icon(node: IconNode) {
  return createElement(node, { "aria-hidden": "true", "stroke-width": 1.65 });
}

function showPassword(visible: boolean) {
  passphrase.type = visible ? "text" : "password";
  reveal.setAttribute("aria-label", visible ? "Ocultar senha" : "Mostrar senha");
  reveal.replaceChildren(icon(visible ? EyeOff : Eye));
}

function fieldError(input: HTMLInputElement, message: string) {
  input.setAttribute("aria-invalid", String(message !== ""));
  getElement(input.id + "-error", HTMLParagraphElement).textContent = message;
}

function validate() {
  const validEmail = email.safeParse(address.value).success;
  const validPassword = password.safeParse(passphrase.value).success;
  const emailIssue =
    address.value.trim() === "" ? "Informe seu e-mail." : "Digite um e-mail válido.";
  const passwordIssue = passphrase.value.trim() === "" ? "Informe sua senha." : lengthHint;
  fieldError(address, validEmail ? "" : emailIssue);
  fieldError(passphrase, validPassword ? "" : passwordIssue);
  if (!validEmail) {
    address.focus();

    return false;
  }

  if (!validPassword) {
    passphrase.focus();

    return false;
  }

  return true;
}

function heading(label: string, description: string) {
  title.textContent = label;
  subtitle.textContent = description;
  document.title = label + " · Nelcota";
}

function showForm(next: typeof mode) {
  mode = next;
  const registering = mode === "register";
  heading(
    registering ? "Crie sua conta" : "Entrar na conta",
    registering
      ? "Cadastre seu e-mail e escolha uma senha."
      : "Use seu e-mail e senha para continuar.",
  );
  change.textContent = registering ? "Entrar" : "Criar conta";
  getElement("question", HTMLSpanElement).textContent = registering
    ? "Já tem uma conta?"
    : "Ainda não tem uma conta?";
  passphrase.autocomplete = registering ? "new-password" : "current-password";
  passphrase.placeholder = registering ? "Crie uma senha" : "Digite sua senha";
  passphrase.value = "";
  showPassword(false);
  fieldError(address, "");
  fieldError(passphrase, "");
  error.textContent = "";
  hint.hidden = !registering;
  action.textContent = registering ? "Criar conta" : "Entrar";
  form.hidden = false;
  alternative.hidden = false;
  logout.hidden = true;
  retry.hidden = true;
}

function showAccount(identifier: string) {
  form.reset();
  showPassword(false);
  heading("Minha conta", identifier);
  form.hidden = true;
  alternative.hidden = true;
  logout.hidden = false;
  retry.hidden = true;
  title.focus();
}

async function enterAccount(identifier: string) {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    showAccount(identifier);

    return;
  }

  const fade = [title, subtitle, form, alternative].map(
    (element) =>
      element.animate({ opacity: [1, 0] }, { duration: 160, easing: "ease-out" }).finished,
  );
  await Promise.allSettled(fade);

  // Measure both layouts in one frame, then move each half from its old position.
  const before = hands.map((hand) => hand.getBoundingClientRect());
  showAccount(identifier);
  const after = hands.map((hand) => hand.getBoundingClientRect());
  const motion = hands.map((hand, index) => {
    const start = before[index];
    const end = after[index];
    if (start === undefined || end === undefined || end.width === 0) {
      return Promise.resolve();
    }

    const offset = `translate(${start.left - end.left}px, ${start.top - end.top}px)`;
    const scale = `scale(${start.width / end.width})`;

    return hand.animate(
      { transform: [`${offset} ${scale}`, "none"] },
      { duration: 700, easing: "cubic-bezier(0.65, 0, 0.25, 1)" },
    ).finished;
  });

  for (const element of [title, subtitle, logout]) {
    element.animate({ opacity: [0, 1] }, { duration: 200, delay: 500, fill: "backwards" });
  }

  await Promise.allSettled(motion);
}

function setPending(busy: boolean) {
  pending = busy;
  for (const control of [submit, change, retry, logout, remember, reveal]) {
    control.disabled = busy;
  }

  address.readOnly = busy;
  passphrase.readOnly = busy;
  const label = mode === "login" ? "Entrar" : "Criar conta";
  const progress = mode === "login" ? "Entrando…" : "Criando conta…";
  action.textContent = busy ? progress : label;
  logout.replaceChildren(
    busy && logout.hidden === false ? "Saindo…" : "Sair da conta",
    icon(LogOut),
  );
}

function report(message: string) {
  error.textContent = message;
  error.focus();
}

async function respond(operation: Operation, response: Response) {
  if (operation === "session" && response.status === 401) {
    showForm("login");

    return;
  }

  if (operation === "logout" && response.status === 204) {
    showForm("login");
    title.focus();

    return;
  }

  if (!response.ok || operation === "logout") {
    reportFailure(response.status, operation);

    return;
  }

  const profile = account.parse(await response.json());
  if (operation === "session") {
    showAccount(profile.email);

    return;
  }

  await enterAccount(profile.email);
}

function reportFailure(status: number, operation: Operation) {
  if (status === 429) {
    report("Muitas tentativas. Aguarde um minuto e tente de novo.");

    return;
  }

  if (operation === "login" && status === 401) {
    report("E-mail ou senha incorretos. Confira os dados e tente de novo.");

    return;
  }

  if (operation === "register" && status === 422) {
    report("Não foi possível criar a conta. Se já tem cadastro, tente entrar.");

    return;
  }

  report("Serviço indisponível. Tente novamente em instantes.");
}

async function send(operation: Operation) {
  if (pending) {
    return;
  }

  setPending(true);
  error.textContent = "";
  try {
    const options: RequestInit = { signal: AbortSignal.timeout(timeoutMs) };
    if (operation !== "session") {
      const fields = {
        email: address.value,
        password: passphrase.value,
        rememberMe: remember.checked,
      };
      options.method = "POST";
      options.headers = { "content-type": "application/json" };
      options.body = JSON.stringify(operation === "logout" ? {} : fields);
    }

    const response = await fetch("/api/" + operation, options);
    await respond(operation, response);
  } catch {
    report("Não foi possível conectar. Confira sua conexão e tente novamente.");
  } finally {
    setPending(false);
    if (operation === "session" && form.hidden === true && logout.hidden === true) {
      subtitle.textContent = "Não foi possível verificar sua sessão.";
      retry.hidden = false;
    }
  }
}

address.maxLength = MAX_EMAIL;
passphrase.minLength = MIN_PASSWORD;
passphrase.maxLength = MAX_PASSWORD;
hint.textContent = lengthHint;
getElement("mail", HTMLSpanElement).append(icon(Mail));
getElement("key", HTMLSpanElement).append(icon(LockKeyhole));
getElement("shield", HTMLSpanElement).append(icon(ShieldCheck));
getElement("arrow", HTMLSpanElement).append(icon(ArrowRight));

for (const field of [address, passphrase]) {
  field.addEventListener("input", () => {
    fieldError(field, "");
    error.textContent = "";
  });
}

reveal.addEventListener("click", () => showPassword(passphrase.type === "password"));
change.addEventListener("click", () => {
  showForm(mode === "login" ? "register" : "login");
  title.focus();
});
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (!pending && validate()) {
    send(mode).catch(() => report("Tente novamente."));
  }
});
logout.addEventListener("click", () => {
  send("logout").catch(() => report("Tente sair novamente."));
});
retry.addEventListener("click", () => {
  send("session").catch(() => report("Tente novamente."));
});

send("session").catch(() => report("Recarregue a página."));
