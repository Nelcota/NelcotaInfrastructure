import * as z from "zod";

import { email, RESET_MINUTES } from "../../../packages/contracts/account";

const subject = "Redefina sua senha da Nelcota";
const expires = `O link é válido por ${RESET_MINUTES} minutos e só pode ser usado uma vez.`;
const ignore = "Se você não pediu para mudar sua senha, ignore este e-mail.";
const accepted = z.object({ id: z.uuid() });

function message(address: string, link: string) {
  return {
    from: "Nelcota <acesso@nelcota.com>",
    to: [email.parse(address)],
    subject,
    text: `${subject}\n\n${link}\n\n${expires}\n\n${ignore}`,
    html: `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
      <meta name="viewport" content="width=device-width, initial-scale=1">
      <title>${subject}</title></head>
      <body style="font:16px/1.5 Arial,sans-serif;color:#161618;padding:24px">
        <main style="max-width:480px;margin:auto">
          <strong>Nelcota</strong>
          <h1 style="font-size:24px">Escolha uma nova senha</h1>
          <p>${expires}</p>
          <p><a href="${Bun.escapeHTML(link)}" style="display:inline-block;background:#101012;color:white;padding:14px 24px;border-radius:12px;text-decoration:none">Redefinir senha</a></p>
          <p>${ignore}</p>
        </main>
      </body></html>`,
  };
}

export function resend(
  key: string | undefined,
  deliver: (request: Request) => Promise<Response> = fetch,
) {
  if (key === undefined || !/^re_[\w-]{16,150}$/.test(key)) {
    throw new Error("Set RESEND_API_KEY to a sending key for nelcota.com.");
  }

  return async (address: string, link: string) => {
    const request = new Request("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        authorization: "Bearer " + key,
        "content-type": "application/json",
        "idempotency-key": crypto.randomUUID(),
      },
      body: JSON.stringify(message(address, link)),
      redirect: "error",
      signal: AbortSignal.timeout(8000),
    });
    const response = await deliver(request);
    if (!response.ok) {
      throw new Error("Resend rejected the email.");
    }

    accepted.parse(await response.json());
  };
}
