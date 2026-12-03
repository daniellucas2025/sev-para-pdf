chrome.action.onClicked.addListener((tab) => {
  if (!tab.id) return;
  chrome.tabs.sendMessage(tab.id, { action: "GERAR_PDF_SEV" });
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg && msg.action === "EXEC_BOTAO_MAIN" && sender.tab && sender.tab.id) {
    const alvoTexto = (msg.textoBotao || "").trim().toLowerCase();

    chrome.scripting.executeScript(
      {
        target: { tabId: sender.tab.id, allFrames: true },
        world: "MAIN",
        args: [alvoTexto],
        func: (textoBusca) => {
          const elementos = Array.from(
            document.querySelectorAll(
              "button, input[type='button'], input[type='submit'], a, span"
            )
          );

          for (const el of elementos) {
            const texto = (el.value || el.innerText || el.textContent || "")
              .trim()
              .toLowerCase();

            if (texto === textoBusca) {
              const alvo =
                el.closest("button, input[type='button'], input[type='submit'], a") ||
                el;

              alvo.focus();
              alvo.dispatchEvent(
                new MouseEvent("mousedown", { bubbles: true, cancelable: true, view: window })
              );
              alvo.dispatchEvent(
                new MouseEvent("mouseup", { bubbles: true, cancelable: true, view: window })
              );
              alvo.click();
              return true;
            }
          }
          return false;
        }
      },
      (results) => {
        const clicou = Array.isArray(results) && results.some((r) => r && r.result === true);
        sendResponse({ ok: true, clicou });
      }
    );
    return true;
  }
});
