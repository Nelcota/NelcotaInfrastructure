import { useForm, useSelector } from "@tanstack/react-form";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from "lucide-react";
import { useAnimate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";

import {
  email,
  MAX_EMAIL,
  MAX_PASSWORD,
  MIN_PASSWORD,
  password,
} from "../../packages/contracts/account";
import { type Access, type Screen, submitAccess } from "./account";

const lengthHint = `Use de ${MIN_PASSWORD} a ${MAX_PASSWORD} caracteres.`;

const forms = {
  login: {
    title: "Entrar na conta",
    description: "Use seu e-mail e senha para continuar.",
    action: "Entrar",
    progress: "Entrando…",
    question: "Ainda não tem uma conta?",
    change: "Criar conta",
  },
  register: {
    title: "Crie sua conta",
    description: "Cadastre seu e-mail e escolha uma senha.",
    action: "Criar conta",
    progress: "Criando conta…",
    question: "Já tem uma conta?",
    change: "Entrar",
  },
  recover: {
    title: "Recuperar senha",
    description: "Informe seu e-mail para receber o link.",
    action: "Enviar link",
    progress: "Enviando…",
    question: "",
    change: "Voltar ao login",
  },
  reset: {
    title: "Redefinir senha",
    description: "Escolha uma nova senha para sua conta.",
    action: "Salvar nova senha",
    progress: "Salvando…",
    question: "",
    change: "Voltar ao login",
  },
};

type Props = { screen: Access; show: (screen: Screen) => void };

function useAccessForm({ screen, show }: Props) {
  const [scope, animate] = useAnimate<HTMLDivElement>();
  const reduced = useReducedMotion() ?? true;
  const invalid = screen.mode === "recover" && screen.invalid === true;
  const [error, setError] = useState(
    invalid ? "Link inválido ou expirado. Solicite um novo link." : "",
  );
  const alert = useRef<HTMLParagraphElement>(null);

  useEffect(() => {
    if (error !== "") {
      alert.current?.focus();
    }
  }, [error]);

  const form = useForm({
    defaultValues: { email: screen.mode === "reset" ? "" : (screen.email ?? ""), password: "" },
    onSubmitInvalid: ({ formApi }) => {
      const field = formApi.getFieldMeta("email")?.isValid === false ? "email" : "password";
      document.getElementById(field)?.focus();
    },
    onSubmit: async ({ value }) => {
      setError("");
      const next = await submitAccess(screen, value).catch(
        () => "Não foi possível conectar. Confira sua conexão e tente novamente.",
      );
      if (typeof next === "string") {
        setError(next);

        return;
      }

      if (next.mode === "account" && !reduced) {
        await animate(scope.current, { opacity: 0 }, { duration: 0.16, ease: "easeOut" });
      }

      show(next);
    },
  });

  return { form, scope, error, alert, setError };
}

type FieldProps = { form: ReturnType<typeof useAccessForm>["form"]; busy: boolean };

function EmailField({ form, busy }: FieldProps) {
  return (
    <form.Field
      name="email"
      validators={{
        onSubmit: ({ value }) => {
          if (value.trim() === "") {
            return "Informe seu e-mail.";
          }

          return email.safeParse(value).success ? undefined : "Digite um e-mail válido.";
        },
      }}
    >
      {(field) => (
        <div id="email-group">
          <label htmlFor="email">E-mail</label>
          <div className="field">
            <Mail aria-hidden="true" />
            <input
              type="email"
              id="email"
              name={field.name}
              placeholder="voce@exemplo.com"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={MAX_EMAIL}
              required
              aria-describedby="email-error"
              aria-invalid={!field.state.meta.isValid}
              readOnly={busy}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
            />
          </div>
          <p id="email-error" role="alert">
            {field.state.meta.errors.at(0)}
          </p>
        </div>
      )}
    </form.Field>
  );
}

function PasswordField({ form, busy, mode }: FieldProps & { mode: Access["mode"] }) {
  const [visible, reveal] = useState(false);
  const Icon = visible ? EyeOff : Eye;

  return (
    <form.Field
      name="password"
      validators={{
        onSubmit: ({ value }) => {
          if (value.trim() === "") {
            return "Informe sua senha.";
          }

          return password.safeParse(value).success ? undefined : lengthHint;
        },
      }}
    >
      {(field) => (
        <div id="password-group">
          <label htmlFor="password">{mode === "reset" ? "Nova senha" : "Senha"}</label>
          <div className="field">
            <LockKeyhole aria-hidden="true" />
            <input
              type={visible ? "text" : "password"}
              id="password"
              name={field.name}
              placeholder={mode === "login" ? "Digite sua senha" : "Crie uma senha"}
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              required
              minLength={MIN_PASSWORD}
              maxLength={MAX_PASSWORD}
              readOnly={busy}
              aria-describedby="hint password-error"
              aria-invalid={!field.state.meta.isValid}
              value={field.state.value}
              onBlur={field.handleBlur}
              onChange={(event) => field.handleChange(event.target.value)}
            />
            <button
              id="reveal"
              type="button"
              disabled={busy}
              onClick={() => reveal(!visible)}
              aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
            >
              <Icon aria-hidden="true" />
            </button>
          </div>
          <p id="hint" hidden={mode === "login"}>
            {lengthHint}
          </p>
          <p id="password-error" role="alert">
            {field.state.meta.errors.at(0)}
          </p>
        </div>
      )}
    </form.Field>
  );
}

export function AccessForm({ screen, show }: Props) {
  const { form, scope, error, alert, setError } = useAccessForm({ screen, show });
  const busy = useSelector(form.store, (state) => state.isSubmitting);
  const { mode } = screen;
  const copy = forms[mode];
  const changed = mode === "login" && screen.changed === true;
  const switchMode = () =>
    show({ mode: mode === "login" ? "register" : "login", email: form.getFieldValue("email") });

  return (
    <div ref={scope}>
      <h1 id="title">{changed ? "Senha alterada" : copy.title}</h1>
      <p id="subtitle" aria-live="polite">
        {changed ? "Entre com sua nova senha." : copy.description}
      </p>
      <form
        id="access"
        method="post"
        noValidate
        onChange={() => setError("")}
        onSubmit={(event) => {
          event.preventDefault();
          if (!form.state.isSubmitting) {
            form.handleSubmit().catch(() => setError("Tente novamente."));
          }
        }}
      >
        {mode !== "reset" && <EmailField form={form} busy={busy} />}
        {mode !== "recover" && <PasswordField form={form} busy={busy} mode={mode} />}
        {mode === "login" && (
          <button
            type="button"
            id="forgot"
            disabled={busy}
            onClick={() => show({ mode: "recover", email: form.getFieldValue("email") })}
          >
            Esqueci minha senha
          </button>
        )}
        <button className="main-button" id="submit" type="submit" disabled={busy}>
          {busy ? copy.progress : copy.action}
          <ArrowRight aria-hidden="true" />
        </button>
      </form>
      <p id="error" ref={alert} role="alert" tabIndex={-1}>
        {error}
      </p>
      <p id="alternative">
        {copy.question}{" "}
        <button id="switch" type="button" disabled={busy} onClick={switchMode}>
          {copy.change}
        </button>
      </p>
    </div>
  );
}
