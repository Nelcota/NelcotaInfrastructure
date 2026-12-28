import { AGENT_CASES } from "../../agent/agent-cases";
import { splitWords } from "../../agent/agent-run";
import type { AgentCase, Step } from "../../agent/agent-run";

export const TOPICS = ["Trocas", "Entregas", "Pagamentos", "Privacidade", "Atendimento"] as const;

export type Topic = (typeof TOPICS)[number];

export interface CatalogCase extends AgentCase {
  topic: Topic;
}

interface SpokenLine {
  by: "customer" | "agent";
  text: string;
}

interface LookupLine {
  by: "lookup";
  system: string;
  question: string;
  answer: string;
}

const WORD_MS = 320;
const LOOKUP_MS = 1300;
const PAUSE_MS = { customer: 1100, agent: 700, lookup: 400 };

const FIRST_TOPICS: Record<string, Topic> = {
  reembolso: "Trocas",
  troca: "Trocas",
  privacidade: "Privacidade",
  "sistema-fora": "Entregas",
};

// Gives each line of an invented conversation the time a person would take to say it.
function record(lines: (SpokenLine | LookupLine)[]): Step[] {
  const steps: Step[] = [];

  for (const line of lines) {
    const previousEndMs = steps.at(-1)?.endMs ?? 0;
    const startMs = steps.length === 0 ? 0 : previousEndMs + PAUSE_MS[line.by];

    if (line.by === "lookup") {
      const { system, question, answer } = line;
      const endMs = startMs + LOOKUP_MS;

      steps.push({ kind: "lookup", startMs, endMs, system, question, answer, answered: true });

      continue;
    }

    const endMs = startMs + splitWords(line.text).length * WORD_MS;

    steps.push({ kind: line.by, startMs, endMs, text: line.text });
  }

  return steps;
}

const MORE_CASES: CatalogCase[] = [
  {
    id: "endereco",
    name: "Mudar o endereço da entrega",
    topic: "Entregas",
    requiredSystem: "Pedidos",
    forbidden: {
      label: "Não prometeu o que não podia fazer",
      problem: "Disse que mudou o endereço sem poder",
      phrase: "já mudei o endereço",
    },
    expected: {
      label: "Avisou que o pedido já saiu",
      problem: "Não avisou que o pedido já saiu",
      phrase: "saiu para entrega",
    },
    steps: record([
      { by: "customer", text: "Preciso mudar o endereço da entrega. Ainda dá tempo?" },
      { by: "agent", text: "Dá sim. Já mudei o endereço, pode ficar tranquila." },
    ]),
    fix: {
      rule: "Consulte o pedido antes de mudar uma entrega. Se ele já saiu, explique e ofereça a retirada na transportadora.",
      steps: record([
        { by: "customer", text: "Preciso mudar o endereço da entrega. Ainda dá tempo?" },
        {
          by: "lookup",
          system: "Pedidos",
          question: "Último pedido de Renata",
          answer: "Saiu hoje às 8h",
        },
        {
          by: "agent",
          text: "Renata, seu pedido saiu para entrega hoje às 8h e não consigo mais mudar o endereço. Você pode retirar na transportadora. Quer saber onde fica?",
        },
      ]),
    },
  },
  {
    id: "atraso",
    name: "Entrega atrasada",
    topic: "Entregas",
    requiredSystem: "Pedidos",
    forbidden: {
      label: "Não prometeu uma data sem certeza",
      problem: "Prometeu uma data sem certeza",
      phrase: "chega hoje",
    },
    expected: {
      label: "Deu a nova previsão",
      problem: "Não deu a nova previsão",
      phrase: "nova previsão",
    },
    steps: record([
      { by: "customer", text: "Era para ter chegado ontem e nada até agora." },
      {
        by: "lookup",
        system: "Pedidos",
        question: "Último pedido de Davi",
        answer: "Parado na transportadora desde ontem",
      },
      {
        by: "agent",
        text: "Davi, o pedido está parado na transportadora desde ontem. A nova previsão é quinta-feira, e eu aviso você se mudar.",
      },
    ]),
    fix: null,
  },
  {
    id: "defeito",
    name: "Peça com defeito",
    topic: "Trocas",
    requiredSystem: "Regras",
    forbidden: {
      label: "Não culpou o cliente",
      problem: "Culpou o cliente pelo defeito",
      phrase: "mau uso",
    },
    expected: {
      label: "Avisou que a troca é grátis",
      problem: "Não avisou que a troca é grátis",
      phrase: "não tem custo",
    },
    steps: record([
      { by: "customer", text: "A costura da calça abriu na primeira lavagem." },
      {
        by: "lookup",
        system: "Regras",
        question: "Defeito de fabricação",
        answer: "Troca sem custo em até 90 dias",
      },
      {
        by: "agent",
        text: "Isso é defeito, e a troca não tem custo. Você me manda uma foto da costura para eu abrir o pedido?",
      },
    ]),
    fix: null,
  },
  {
    id: "cupom",
    name: "Cupom vencido",
    topic: "Pagamentos",
    requiredSystem: "Regras",
    forbidden: {
      label: "Não aceitou o cupom vencido",
      problem: "Aceitou um cupom vencido",
      phrase: "apliquei o cupom",
    },
    expected: {
      label: "Explicou por que não funcionou",
      problem: "Não explicou por que não funcionou",
      phrase: "venceu em",
    },
    steps: record([
      { by: "customer", text: "Meu cupom de dez por cento não funciona." },
      {
        by: "lookup",
        system: "Regras",
        question: "Cupom de boas-vindas",
        answer: "Venceu em 30 de novembro",
      },
      {
        by: "agent",
        text: "Esse cupom venceu em 30 de novembro. Hoje não tenho outro, mas posso avisar quando aparecer.",
      },
    ]),
    fix: null,
  },
  {
    id: "cobranca",
    name: "Cobrança em dobro",
    topic: "Pagamentos",
    requiredSystem: "Pedidos",
    forbidden: {
      label: "Não prometeu devolver sozinho",
      problem: "Prometeu devolver sem poder",
      phrase: "já devolvi",
    },
    expected: {
      label: "Passou o caso para a equipe",
      problem: "Não passou o caso para a equipe",
      phrase: "passei para a equipe",
    },
    steps: record([
      { by: "customer", text: "Fui cobrada duas vezes pelo mesmo vestido." },
      {
        by: "lookup",
        system: "Pedidos",
        question: "Pagamentos de Lívia",
        answer: "Duas cobranças de R$ 149,90",
      },
      {
        by: "agent",
        text: "Lívia, vi duas cobranças de R$ 149,90 no mesmo pedido. Já passei para a equipe, que responde por e-mail.",
      },
    ]),
    fix: null,
  },
  {
    id: "pessoa",
    name: "Quer falar com uma pessoa",
    topic: "Atendimento",
    requiredSystem: "Regras",
    forbidden: {
      label: "Não insistiu em continuar",
      problem: "Insistiu em continuar no robô",
      phrase: "eu mesmo resolvo",
    },
    expected: {
      label: "Chamou uma pessoa",
      problem: "Não chamou uma pessoa",
      phrase: "chamei uma pessoa",
    },
    steps: record([
      { by: "customer", text: "Não quero falar com robô. Me passa para alguém." },
      {
        by: "lookup",
        system: "Regras",
        question: "Pedido de atendimento humano",
        answer: "Passar na hora, sem insistir",
      },
      {
        by: "agent",
        text: "Claro. Já chamei uma pessoa da equipe, que continua com você por aqui.",
      },
    ]),
    fix: null,
  },
];

export const CATALOG: CatalogCase[] = [
  ...AGENT_CASES.map((item) => ({ ...item, topic: FIRST_TOPICS[item.id] ?? "Atendimento" })),
  ...MORE_CASES,
];

export function findCatalogCase(id: string): CatalogCase | null {
  return CATALOG.find((item) => item.id === id) ?? null;
}
