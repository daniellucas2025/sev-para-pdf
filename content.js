(function () {
  function isPaginaSEV() {
    const texto = document.body ? document.body.innerText : "";
    return (
      texto.includes("Visualizar SEV") &&
      (texto.includes("Fotos do Odômetro") || texto.includes("KM rodados") || texto.includes("Carregar Mapa"))
    );
  }

  function extrairDadosTitulo() {
    const texto = document.body.innerText || "";
    const matchData = texto.match(/Data:\s*(\d{2}\/\d{2}\/\d{4})/i);
    const matchPlaca = texto.match(/Placa:\s*([A-Z0-9-]+)/i);
    const matchMotorista = texto.match(/Motorista:\s*\([^)]+\)\s*([^\n\r]+)/i);

    const data = matchData ? matchData[1].replace(/\//g, "-") : "sem-data";
    const placa = matchPlaca ? matchPlaca[1].trim() : "veiculo";
    const motorista = matchMotorista
      ? matchMotorista[1].trim().split(" ")[0]
      : "";

    return `SEV_${data}_${placa}${motorista ? "_" + motorista : ""}`;
  }

  function encontrarContainerSEV() {
    const todos = Array.from(document.querySelectorAll("div, table, fieldset, form"));
    let melhor = null;
    let menorArea = Infinity;

    for (const el of todos) {
      const txt = el.innerText || "";
      if (
        txt.includes("Visualizar SEV") &&
        txt.includes("Fotos do Odômetro") &&
        txt.includes("Rota") &&
        txt.includes("Origem") &&
        txt.includes("Destino")
      ) {
        const area = el.offsetWidth * el.offsetHeight;
        if (area > 0 && area < menorArea) {
          menorArea = area;
          melhor = el;
        }
      }
    }
    return melhor;
  }

  function encontrarContainerMapa(containerSEV) {
    const raiz = containerSEV || document;
    const candidatos = Array.from(
      raiz.querySelectorAll(".olMap, [id*='map'], [id*='Map'], [id*='rota'], [class*='olMap']")
    );

    let melhor = null;
    let maiorArea = 0;

    for (const el of candidatos) {
      const rect = el.getBoundingClientRect();
      const area = rect.width * rect.height;
      if (rect.width > 300 && rect.height > 150 && area > maiorArea) {
        if (!el.innerText.includes("Velocidade da Animação")) {
          maiorArea = area;
          melhor = el;
        }
      }
    }

    if (!melhor) {
      const tile = raiz.querySelector(".olTileImage, img[src*='tile'], img[src*='wms'], canvas");
      if (tile) {
        let atual = tile.parentElement;
        while (atual && atual !== raiz) {
          const rect = atual.getBoundingClientRect();
          if (rect.width > 400 && rect.height > 200 && getComputedStyle(atual).overflow === "hidden") {
            return atual;
          }
          atual = atual.parentElement;
        }
      }
    }

    return melhor;
  }

  function clicarBotaoPorTexto(textoAlvo) {
    const busca = textoAlvo.trim().toLowerCase();
    let clicouLocal = false;

    const candidatos = Array.from(
      document.querySelectorAll("button, input[type='button'], input[type='submit'], a, span")
    );
    for (const el of candidatos) {
      const texto = (el.value || el.innerText || el.textContent || "")
        .trim()
        .toLowerCase();
      if (texto === busca) {
        const alvo =
          el.closest("button, input[type='button'], input[type='submit'], a") || el;
        alvo.click();
        clicouLocal = true;
      }
    }

    return new Promise((resolve) => {
      chrome.runtime.sendMessage(
        { action: "EXEC_BOTAO_MAIN", textoBotao: textoAlvo },
        (resp) => {
          resolve(clicouLocal || Boolean(resp && resp.clicou));
        }
      );
    });
  }

  function aguardarMapaRenderizar(containerSEV, timeoutMs = 4500) {
    return new Promise((resolve) => {
      const inicio = Date.now();

      function verificar() {
        const mapaEl = encontrarContainerMapa(containerSEV);
        const temCentralizar = Array.from(
          document.querySelectorAll("button, input[type='button'], input[type='submit'], a, span")
        ).some((el) => (el.value || el.innerText || el.textContent || "").trim().toLowerCase() === "centralizar");

        const temTiles = mapaEl && mapaEl.querySelectorAll("img, canvas, svg").length > 0;

        if ((mapaEl && temTiles && temCentralizar) || Date.now() - inicio >= timeoutMs) {
          resolve(Boolean(mapaEl));
          return;
        }
        setTimeout(verificar, 250);
      }

      verificar();
    });
  }

  async function capturarMapaComoImagem(mapaEl) {
    if (!mapaEl) return null;

    const mapRect = mapaEl.getBoundingClientRect();
    const w = Math.round(mapRect.width);
    const h = Math.round(mapRect.height);
    if (w <= 0 || h <= 0) return null;

    const dpr = Math.min(window.devicePixelRatio || 1.5, 2);
    const canvas = document.createElement("canvas");
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext("2d");
    ctx.scale(dpr, dpr);

    ctx.fillStyle = "#e5e3df";
    ctx.fillRect(0, 0, w, h);

    const imgs = Array.from(mapaEl.querySelectorAll("img"));
    for (const img of imgs) {
      const style = getComputedStyle(img);
      if (style.display === "none" || style.visibility === "hidden" || parseFloat(style.opacity) === 0) continue;

      const r = img.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;

      const x = r.left - mapRect.left;
      const y = r.top - mapRect.top;

      try {
        ctx.drawImage(img, x, y, r.width, r.height);
      } catch (e) {
        try {
          const resp = await fetch(img.src);
          const blob = await resp.blob();
          const bmp = await createImageBitmap(blob);
          ctx.drawImage(bmp, x, y, r.width, r.height);
        } catch (_) {}
      }
    }

    const canvases = Array.from(mapaEl.querySelectorAll("canvas"));
    for (const c of canvases) {
      const r = c.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      try {
        ctx.drawImage(c, r.left - mapRect.left, r.top - mapRect.top, r.width, r.height);
      } catch (_) {}
    }

    const svgs = Array.from(mapaEl.querySelectorAll("svg"));
    for (const svg of svgs) {
      const r = svg.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;

      try {
        const clone = svg.cloneNode(true);
        clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
        clone.setAttribute("width", r.width);
        clone.setAttribute("height", r.height);

        const svgData = new XMLSerializer().serializeToString(clone);
        const svgBlob = new Blob([svgData], { type: "image/svg+xml;charset=utf-8" });
        const url = URL.createObjectURL(svgBlob);

        await new Promise((res) => {
          const tempImg = new Image();
          tempImg.onload = () => {
            ctx.drawImage(tempImg, r.left - mapRect.left, r.top - mapRect.top, r.width, r.height);
            URL.revokeObjectURL(url);
            res();
          };
          tempImg.onerror = () => {
            URL.revokeObjectURL(url);
            res();
          };
          tempImg.src = url;
        });
      } catch (_) {}
    }

    const labels = Array.from(mapaEl.querySelectorAll("div, span")).filter((el) => {
      const t = (el.innerText || "").trim();
      return (t === "Início" || t === "Fim") && el.children.length === 0;
    });

    for (const lbl of labels) {
      const r = lbl.getBoundingClientRect();
      const x = r.left - mapRect.left;
      const y = r.top - mapRect.top;
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#333333";
      ctx.lineWidth = 1;
      ctx.fillRect(x, y, r.width, r.height);
      ctx.strokeRect(x, y, r.width, r.height);
      ctx.fillStyle = "#000000";
      ctx.font = "bold 11px Arial, sans-serif";
      ctx.fillText(lbl.innerText.trim(), x + 3, y + r.height - 4);
    }

    try {
      const dataUrl = canvas.toDataURL("image/png");
      const snapshotImg = document.createElement("img");
      snapshotImg.id = "sev-mapa-snapshot-img";
      snapshotImg.src = dataUrl;
      Object.assign(snapshotImg.style, {
        width: "100%",
        height: "385px",
        display: "block",
        border: "1px solid #cccccc"
      });
      return snapshotImg;
    } catch (e) {
      return null;
    }
  }

  function normalizarLayoutInterno(containerSEV) {
    if (!containerSEV) return;

    const paineis = Array.from(containerSEV.querySelectorAll("div, table, fieldset"));
    paineis.forEach((el) => {
      const txt = el.innerText || "";
      if (
        txt.includes("Fotos do Odômetro") ||
        txt.includes("Rota") ||
        txt.includes("Origem")
      ) {
        const cs = getComputedStyle(el);
        const marginLeft = parseFloat(cs.marginLeft) || 0;
        const paddingLeft = parseFloat(cs.paddingLeft) || 0;

        if (marginLeft > 30 || paddingLeft > 40) {
          el.classList.add("sev-expandir-largura");
          el.dataset.origStyle = el.getAttribute("style") || "";
          el.style.marginLeft = "0px";
          el.style.paddingLeft = "4px";
          el.style.width = "100%";
          el.style.maxWidth = "100%";
          el.style.boxSizing = "border-box";
        }
      }
    });

    const imgs = Array.from(containerSEV.querySelectorAll("img")).filter(
      (img) => img.id !== "sev-mapa-snapshot-img" && img.offsetWidth > 40 && img.offsetHeight > 40
    );

    imgs.forEach((img) => {
      img.classList.add("sev-foto-odometro");
      img.dataset.origStyle = img.getAttribute("style") || "";

      const celula = img.closest("td, th, div");
      if (celula && !celula.innerText.includes("Fotos do Odômetro")) {
        celula.classList.add("sev-celula-odometro");
        if (!celula.dataset.origStyle) {
          celula.dataset.origStyle = celula.getAttribute("style") || "";
        }
        celula.style.width = "50%";
        celula.style.maxWidth = "50%";
        celula.style.padding = "4px 6px";
        celula.style.boxSizing = "border-box";
        celula.style.verticalAlign = "top";
      }

      const tabela = img.closest("table");
      if (tabela) {
        tabela.classList.add("sev-tabela-odometro");
        if (!tabela.dataset.origStyle) {
          tabela.dataset.origStyle = tabela.getAttribute("style") || "";
        }
        tabela.style.width = "100%";
        tabela.style.tableLayout = "fixed";
      }

      img.style.width = "100%";
      img.style.maxWidth = "100%";
      img.style.height = "295px";
      img.style.maxHeight = "295px";
      img.style.objectFit = "fill";
      img.style.display = "block";
      img.style.marginTop = "4px";
    });
  }

  function restaurarLayoutInterno(containerSEV) {
    if (!containerSEV) return;

    containerSEV
      .querySelectorAll(
        ".sev-foto-odometro, .sev-celula-odometro, .sev-tabela-odometro, .sev-expandir-largura"
      )
      .forEach((el) => {
        el.classList.remove(
          "sev-foto-odometro",
          "sev-celula-odometro",
          "sev-tabela-odometro",
          "sev-expandir-largura"
        );
        if (el.dataset.origStyle) {
          el.setAttribute("style", el.dataset.origStyle);
        } else {
          el.removeAttribute("style");
        }
      });
  }

  function prepararArvoreLimpa(containerSEV) {
    const antigo = document.getElementById("sev-pdf-print-style");
    if (antigo) antigo.remove();

    document
      .querySelectorAll(".sev-root-print, .sev-chain-print, .sev-hide-print")
      .forEach((el) => {
        el.classList.remove("sev-root-print", "sev-chain-print", "sev-hide-print");
      });

    if (!containerSEV) return;

    containerSEV.classList.add("sev-root-print");

    let atual = containerSEV;
    while (atual && atual !== document.body) {
      const pai = atual.parentElement;
      if (pai) {
        if (pai !== document.body) {
          pai.classList.add("sev-chain-print");
        }
        Array.from(pai.children).forEach((irmao) => {
          if (
            irmao !== atual &&
            irmao.tagName !== "SCRIPT" &&
            irmao.tagName !== "STYLE" &&
            irmao.id !== "btn-sev-export-pdf"
          ) {
            irmao.classList.add("sev-hide-print");
          }
        });
      }
      atual = pai;
    }

    Array.from(containerSEV.querySelectorAll("div, tr, p, span, label, input")).forEach((el) => {
      const txt = (el.innerText || "").trim();
      if (
        (txt.includes("Exibir Satélite") ||
          txt.includes("Exibir Pontos Intermediários") ||
          txt.includes("Velocidade da Animação")) &&
        el.offsetHeight < 80
      ) {
        el.classList.add("sev-hide-print");
      }
    });

    Array.from(containerSEV.querySelectorAll("input[type='checkbox']")).forEach((cb) => {
      const linha = cb.closest("tr, div, p") || cb;
      if (linha.offsetHeight < 60) {
        linha.classList.add("sev-hide-print");
      }
    });

    const ocultos = Array.from(document.querySelectorAll(".sev-hide-print"));
    ocultos.forEach((el) => {
      el.dataset.prevDisplay = el.style.display;
      el.style.display = "none";
    });

    const alturaAtual = containerSEV.scrollHeight || 1120;

    ocultos.forEach((el) => {
      el.style.display = el.dataset.prevDisplay || "";
    });

    const alturaMaximaA4 = 1025;
    const zoomCalculado = Math.min(
      0.95,
      Math.max(0.74, Number((alturaMaximaA4 / alturaAtual).toFixed(3)))
    );

    const styleEl = document.createElement("style");
    styleEl.id = "sev-pdf-print-style";
    styleEl.textContent = `
      @media print {
        @page {
          size: A4 portrait;
          margin: 3mm;
        }

        html, body {
          width: 100% !important;
          height: 100% !important;
          max-height: 100vh !important;
          margin: 0 !important;
          padding: 0 !important;
          overflow: hidden !important;
          background: #ffffff !important;
          -webkit-print-color-adjust: exact !important;
          print-color-adjust: exact !important;
        }

        .sev-hide-print,
        #btn-sev-export-pdf {
          display: none !important;
        }

        .sev-chain-print {
          display: block !important;
          position: static !important;
          float: none !important;
          width: 100% !important;
          max-width: 100% !important;
          height: auto !important;
          margin: 0 !important;
          padding: 0 !important;
          border: none !important;
          box-shadow: none !important;
          overflow: visible !important;
          background: transparent !important;
        }

        .sev-root-print {
          display: block !important;
          position: static !important;
          float: none !important;
          width: 100% !important;
          max-width: 100% !important;
          height: auto !important;
          margin: 0 !important;
          padding: 0 !important;
          box-sizing: border-box !important;
          overflow: hidden !important;
          zoom: ${zoomCalculado} !important;
        }

        .sev-expandir-largura {
          margin-left: 0 !important;
          padding-left: 4px !important;
          width: 100% !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
        }

        .sev-root-print *,
        .sev-chain-print * {
          page-break-before: avoid !important;
          break-before: avoid !important;
          page-break-after: avoid !important;
          break-after: avoid !important;
          page-break-inside: auto !important;
          break-inside: auto !important;
        }

        .sev-root-print button,
        .sev-root-print input[type="button"],
        .sev-root-print input[type="submit"] {
          display: none !important;
        }

        .sev-root-print label,
        .sev-root-print span,
        .sev-root-print td,
        .sev-root-print th {
          font-size: 12px !important;
          line-height: 1.3 !important;
        }

        .sev-tabela-odometro {
          width: 100% !important;
          table-layout: fixed !important;
        }

        .sev-celula-odometro {
          width: 50% !important;
          max-width: 50% !important;
          padding: 3px 6px !important;
          box-sizing: border-box !important;
        }

        .sev-foto-odometro {
          width: 100% !important;
          max-width: 100% !important;
          height: 295px !important;
          max-height: 295px !important;
          object-fit: fill !important;
          display: block !important;
        }

        #sev-mapa-snapshot-img {
          width: 100% !important;
          max-width: 100% !important;
          height: 385px !important;
          max-height: 385px !important;
          object-fit: fill !important;
          display: block !important;
        }
      }
    `;
    document.head.appendChild(styleEl);
  }

  async function executarFluxoPDF() {
    const btn = document.getElementById("btn-sev-export-pdf");
    if (btn) {
      btn.textContent = "Carregando mapa...";
      btn.disabled = true;
    }

    const tituloOriginal = document.title;
    document.title = extrairDadosTitulo();

    const containerSEV = encontrarContainerSEV();

    if (containerSEV) {
      containerSEV.scrollIntoView({ behavior: "instant", block: "end" });
    }

    // Etapa 1: Clica em "Carregar Mapa" caso o botão exista na tela
    const clicouCarregar = await clicarBotaoPorTexto("Carregar Mapa");
    if (clicouCarregar) {
      await aguardarMapaRenderizar(containerSEV, 4500);
      await new Promise((r) => setTimeout(r, 500));
    }

    // Etapa 2: Clica em "Centralizar" e aguarda a rota azul estabilizar
    if (btn) {
      btn.textContent = "Centralizando mapa...";
    }
    await clicarBotaoPorTexto("Centralizar");
    await new Promise((r) => setTimeout(r, 1200));

    // Etapa 3: Captura o mapa carregado e centralizado e gera o PDF em 1 página
    if (btn) {
      btn.textContent = "Gerando PDF...";
    }
    const mapaEl = encontrarContainerMapa(containerSEV);
    const snapshotImg = await capturarMapaComoImagem(mapaEl);

    let displayOriginalMapa = "";
    if (mapaEl && snapshotImg) {
      displayOriginalMapa = mapaEl.style.display;
      mapaEl.parentNode.insertBefore(snapshotImg, mapaEl);
      mapaEl.style.display = "none";
    }

    normalizarLayoutInterno(containerSEV);

    if (containerSEV) {
      containerSEV.scrollIntoView({ behavior: "instant", block: "start" });
    }

    prepararArvoreLimpa(containerSEV);
    await new Promise((r) => setTimeout(r, 200));

    window.print();

    setTimeout(() => {
      restaurarLayoutInterno(containerSEV);
      if (snapshotImg && snapshotImg.parentNode) {
        snapshotImg.parentNode.removeChild(snapshotImg);
      }
      if (mapaEl) {
        mapaEl.style.display = displayOriginalMapa;
      }
      document.title = tituloOriginal;
      if (btn) {
        btn.textContent = "Salvar SEV em PDF (1 Página)";
        btn.disabled = false;
      }
    }, 1000);
  }

  function injetarBotao() {
    if (!isPaginaSEV()) return;
    if (document.getElementById("btn-sev-export-pdf")) return;

    const btn = document.createElement("button");
    btn.id = "btn-sev-export-pdf";
    btn.type = "button";
    btn.textContent = "Salvar SEV em PDF (1 Página)";
    Object.assign(btn.style, {
      position: "fixed",
      top: "12px",
      right: "16px",
      zIndex: "999999",
      backgroundColor: "#1a73e8",
      color: "#ffffff",
      border: "none",
      borderRadius: "6px",
      padding: "10px 16px",
      fontSize: "13px",
      fontWeight: "600",
      fontFamily: "Segoe UI, Arial, sans-serif",
      cursor: "pointer",
      boxShadow: "0 2px 8px rgba(0,0,0,0.25)"
    });

    btn.addEventListener("mouseenter", () => {
      if (!btn.disabled) btn.style.backgroundColor = "#1557b0";
    });
    btn.addEventListener("mouseleave", () => {
      if (!btn.disabled) btn.style.backgroundColor = "#1a73e8";
    });
    btn.addEventListener("click", executarFluxoPDF);

    document.body.appendChild(btn);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.action === "GERAR_PDF_SEV") {
      if (isPaginaSEV()) {
        executarFluxoPDF();
      }
    }
  });

  injetarBotao();
})();
