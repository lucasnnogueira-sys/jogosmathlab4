/* =====================================================================
   js/core/dialogs.js — janelas (modais)
   ---------------------------------------------------------------------
   Usa o elemento <dialog>: Esc fecha e o foco fica preso dentro dela.
   • [data-dialog="id"] abre a janela; [data-close] fecha.
   • Clicar no fundo escurecido fecha (menos nas janelas com data-sticky).
   • Avisa a sessão de jogo (eventos dialog:open / dialog:close) para o
     cronômetro pausar enquanto uma janela de ajuda ou pausa está aberta.
   • ask() e confirm() substituem o window.confirm por uma janela do site.
   ===================================================================== */
(function (JM) {
  'use strict';

  const { $, $$, htmlEl } = JM.util;

  function open(id) {
    const dialog = document.getElementById(id);
    if (!dialog || dialog.open) return;
    dialog.showModal();
    JM.events.emit('dialog:open', id);
  }

  function close(id) {
    const dialog = document.getElementById(id);
    if (dialog?.open) dialog.close();
  }

  const closeAll = () => $$('dialog[open]').forEach((dialog) => dialog.close());
  const anyOpen = () => !!$('dialog[open]');

  $$('dialog').forEach((dialog) => {
    dialog.addEventListener('close', () => JM.events.emit('dialog:close', dialog.id));
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog && !dialog.hasAttribute('data-sticky')) dialog.close();
    });
  });

  document.addEventListener('click', (event) => {
    const opener = event.target.closest('[data-dialog]');
    if (opener) {
      open(opener.dataset.dialog);
      return;
    }
    const closer = event.target.closest('[data-close]');
    if (closer) closer.closest('dialog')?.close();
  });

  /**
   * Pergunta com botões. Resolve com o "value" do botão escolhido,
   * ou null se a janela for fechada (Esc ou troca de tela).
   *   ask({ title, text, buttons: [{ value, label, primary, danger }] })
   */
  const askDialog = $('#pergunta');
  let pending = null;        // pergunta aberta agora: { resolve, answer }
  askDialog?.addEventListener('close', () => {
    const current = pending;
    pending = null;
    current?.resolve(current.answer);
  });

  function ask({ title, text, buttons }) {
    if (pending) {             // uma pergunta nova substitui a anterior (que responde null)
      pending.resolve(null);
      pending = null;
    }
    $('#pergunta-titulo', askDialog).textContent = title;
    $('#pergunta-texto', askDialog).textContent = text;
    const box = $('#pergunta-botoes', askDialog);
    box.replaceChildren();
    buttons.forEach((b) => {
      const button = htmlEl('button', `btn${b.primary ? ' btn-primary' : ''}${b.danger ? ' btn-danger' : ''}`, b.label);
      button.type = 'button';
      button.dataset.value = b.value;
      button.addEventListener('click', () => {
        if (pending) pending.answer = b.value;
        askDialog.close();
      });
      box.appendChild(button);
    });
    return new Promise((resolve) => {
      pending = { resolve, answer: null };
      if (!askDialog.open) {
        askDialog.showModal();
        JM.events.emit('dialog:open', 'pergunta');
      }
      (box.querySelector('.btn-primary') || box.lastElementChild)?.focus();
    });
  }

  /** Confirmação simples: resolve true (confirmou) ou false. */
  async function confirm({ title, text, ok = 'Confirmar', cancel = 'Cancelar', danger = false }) {
    const answer = await ask({
      title,
      text,
      buttons: [{ value: 'nao', label: cancel }, { value: 'sim', label: ok, primary: !danger, danger }],
    });
    return answer === 'sim';
  }

  JM.dialogs = { open, close, closeAll, anyOpen, ask, confirm };
})(window.JM);
