import { LogOut, ShieldCheck } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useEffect, useState } from "react";

import { RESET_MINUTES, resetToken } from "../../packages/contracts/account";
import { AccessForm } from "./access-form";
import { type Screen, session, signOut } from "./account";
import hands from "./creation.webp";
import logo from "./logo-mark.svg";

function Header() {
  return (
    <header className="top">
      <div className="brand">
        <img src={logo} width={32} height={32} alt="" />
        Nelcota
      </div>
      <span className="security">
        <ShieldCheck aria-hidden="true" />
        Acesso seguro
      </span>
    </header>
  );
}

function Hands({ joined }: { joined: boolean }) {
  const reduced = useReducedMotion() ?? true;
  const duration = joined && !reduced ? 0.7 : 0;

  return (
    <div className="illustration" aria-hidden="true">
      {["left", "right"].map((side) => (
        <motion.div
          key={side}
          layout
          layoutDependency={joined}
          transition={{ layout: { duration, ease: [0.65, 0, 0.25, 1] } }}
        >
          <img src={hands} width={2172} height={724} alt="" />
        </motion.div>
      ))}
    </div>
  );
}

function Account({
  screen,
  leave,
}: {
  screen: Extract<Screen, { mode: "account" }>;
  leave: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const reduced = useReducedMotion() ?? true;
  const reveal = {
    initial: { opacity: screen.restored ? 1 : 0 },
    animate: { opacity: 1 },
    transition: { delay: reduced ? 0 : 0.5, duration: reduced ? 0 : 0.2 },
  };

  function logout() {
    setBusy(true);
    setError("");
    signOut()
      .then(leave)
      .catch(() => {
        setBusy(false);
        setError("Não foi possível sair. Tente novamente.");
      });
  }

  return (
    <>
      <motion.h1 id="title" {...reveal}>
        Minha conta
      </motion.h1>
      <motion.p id="subtitle" aria-live="polite" {...reveal}>
        {screen.email}
      </motion.p>
      <motion.button
        {...reveal}
        className="main-button"
        id="logout"
        type="button"
        disabled={busy}
        onClick={logout}
      >
        {busy ? "Saindo…" : "Sair da conta"}
        <LogOut aria-hidden="true" />
      </motion.button>
      <p id="error" role="alert">
        {error}
      </p>
    </>
  );
}

function initialScreen(signal: AbortSignal): Promise<Screen> {
  const prefix = "#reset=";
  if (!location.hash.startsWith(prefix)) {
    return session(signal);
  }

  const token = resetToken.safeParse(location.hash.slice(prefix.length));
  history.replaceState(null, "", location.pathname);

  return Promise.resolve(
    token.success ? { mode: "reset", token: token.data } : { mode: "recover", invalid: true },
  );
}

function Content({ screen, show }: { screen: Screen; show: (screen: Screen) => void }) {
  const back = () => show({ mode: "login" });

  switch (screen.mode) {
    case "loading":
      return (
        <>
          <h1 id="title">Entrar na conta</h1>
          <p id="subtitle" aria-live="polite">
            Verificando sessão…
          </p>
        </>
      );
    case "offline":
      return (
        <>
          <h1 id="title">Entrar na conta</h1>
          <p id="subtitle" role="alert">
            Não foi possível verificar sua sessão.
          </p>
          <button className="quiet-button" type="button" onClick={() => location.reload()}>
            Tentar novamente
          </button>
        </>
      );
    case "account":
      return <Account screen={screen} leave={back} />;
    case "sent":
      return (
        <>
          <h1 id="title">Confira seu e-mail</h1>
          <p id="subtitle" aria-live="polite">
            Se houver uma conta com esse e-mail, você receberá um link válido por {RESET_MINUTES}{" "}
            minutos. Confira também a caixa de spam.
          </p>
          <p id="alternative">
            <button id="switch" type="button" onClick={back}>
              Voltar ao login
            </button>
          </p>
        </>
      );
    default:
      return <AccessForm key={screen.mode} screen={screen} show={show} />;
  }
}

export function Login() {
  const [screen, show] = useState<Screen>({ mode: "loading" });

  useEffect(() => {
    const controller = new AbortController();
    initialScreen(controller.signal)
      .then(show)
      .catch(() => {
        if (!controller.signal.aborted) {
          show({ mode: "offline" });
        }
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    const title = document.getElementById("title");
    if (title !== null) {
      document.title = title.textContent + " · Nelcota";
    }
  }, [screen]);

  return (
    <>
      <Header />
      <main>
        <section aria-labelledby="title">
          <Hands joined={screen.mode === "account" && !screen.restored} />
          <Content screen={screen} show={show} />
          <noscript>Ative o JavaScript para entrar na sua conta.</noscript>
        </section>
      </main>
    </>
  );
}
