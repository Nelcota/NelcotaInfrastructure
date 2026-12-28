import { createRadio } from "../../../page";
import { box, button, closeOnOutsidePress, pageTitle } from "../elements/dom";
import type { Page } from "../elements/dom";
import { WAIT_OPTIONS_SECONDS } from "../state/app-state";
import {
  getMaxWaitSeconds,
  hasLargeText,
  resetExample,
  setLargeText,
  setMaxWaitSeconds,
} from "../state/store";

function createResetDialog(): HTMLDialogElement {
  const dialog = document.createElement("dialog");
  const cancel = button("quiet-button", () => dialog.close(), "Cancelar");
  const confirm = button(
    "main-button compact",
    () => {
      resetExample();
      dialog.close();
    },
    "Voltar ao início",
  );
  const title = box("h1", "", "Voltar ao exemplo inicial?");

  title.id = "reset-title";
  cancel.autofocus = true;
  dialog.className = "confirm";
  dialog.setAttribute("aria-labelledby", title.id);
  dialog.setAttribute("closedby", "any");
  dialog.append(
    title,
    box("p", "", "As regras que você adicionou e os testes que você rodou serão apagados."),
    box("div", "confirm-actions", cancel, confirm),
  );
  closeOnOutsidePress(dialog);

  return dialog;
}

function createSetting(name: string, text: string, control: HTMLElement): HTMLElement {
  return box(
    "section",
    "setting",
    box("div", "", box("h2", "", name), box("p", "section-text", text)),
    control,
  );
}

export function createSettingsPage(): Page {
  const resetDialog = createResetDialog();

  const waits = WAIT_OPTIONS_SECONDS.map((seconds) => {
    const input = createRadio("wait", String(seconds), false);
    input.addEventListener("change", () => setMaxWaitSeconds(seconds));

    return { seconds, input, element: box("label", "choice", input, `${seconds} s`) };
  });

  const largeText = document.createElement("input");
  largeText.type = "checkbox";
  largeText.className = "switch";
  largeText.setAttribute("role", "switch");
  largeText.setAttribute("aria-label", "Letra maior");
  largeText.addEventListener("change", () => setLargeText(largeText.checked));

  return {
    title: "Configurações",
    element: box(
      "div",
      "page",
      pageTitle("Configurações"),
      createSetting(
        "Espera máxima",
        "Se o agente demorar mais que isso para responder, o teste falha.",
        box(
          "fieldset",
          "choices",
          box("legend", "visually-hidden", "Espera máxima em segundos"),
          ...waits.map((wait) => wait.element),
        ),
      ),
      createSetting("Letra maior", "Aumenta o texto de todas as páginas.", largeText),
      createSetting(
        "Exemplo inicial",
        "A loja e as conversas são inventadas, e nenhuma IA é chamada aqui.",
        button("quiet-button", () => resetDialog.showModal(), "Voltar ao início"),
      ),
      resetDialog,
    ),
    update: () => {
      largeText.checked = hasLargeText();

      for (const { seconds, input } of waits) {
        input.checked = seconds === getMaxWaitSeconds();
      }
    },
  };
}
