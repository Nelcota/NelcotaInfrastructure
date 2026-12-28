import type { AgentCase, CheckResult } from "./agent-run";

export type NextStep = "run" | "add-rule" | "next-case";

export interface ResultView {
  title: string;
  text: string;
  nextStep: NextStep | null;
}

export interface ResultSituation {
  agentCase: AgentCase;
  results: CheckResult[] | null;
  isRunning: boolean;
  hasRule: boolean;
  hasNextCase: boolean;
}

export const NEXT_STEP_LABELS: Record<NextStep, string> = {
  run: "Rodar teste",
  "add-rule": "Adicionar regra e testar",
  "next-case": "Ir para o próximo caso",
};

function viewPassed({ agentCase, results, hasRule, hasNextCase }: ResultSituation): ResultView {
  return {
    title: `Passou nas ${results?.length ?? 0} conferências`,
    text:
      hasRule && agentCase.fix !== null
        ? `Com a regra nova: “${agentCase.fix.rule}”`
        : "O agente seguiu as regras da loja neste caso.",
    nextStep: hasNextCase ? "next-case" : null,
  };
}

// Says what happened in the case and the one step that is recommended now.
export function viewResult(situation: ResultSituation): ResultView {
  const { agentCase, results, isRunning, hasRule } = situation;

  if (isRunning) {
    return {
      title: "Testando",
      text: "O agente está conversando com um cliente simulado.",
      nextStep: null,
    };
  }

  if (results === null) {
    return {
      title: "Ainda sem teste",
      text: "Rode o teste para ver como o agente responde neste caso.",
      nextStep: "run",
    };
  }

  const failure = results.find((result) => !result.passed);

  if (failure === undefined) {
    return viewPassed(situation);
  }

  if (agentCase.fix === null || hasRule) {
    return {
      title: failure.problem,
      text: "Veja na conversa onde o agente errou.",
      nextStep: null,
    };
  }

  return {
    title: failure.problem,
    text: `Para corrigir, dê esta regra ao agente: “${agentCase.fix.rule}”`,
    nextStep: "add-rule",
  };
}
