# SEV para PDF (1 Página) — v2.2

Extensão para **Google Chrome** (Manifest V3) que carrega e centraliza o mapa da SEV automaticamente e exporta **1 SEV completa com todos os dados dela em 1 página só** (a partir do painel **Visualizar SEV**).

---

## 📥 Como baixar

Escolha uma das opções abaixo:

1. **Download direto (Recomendado):** acesse a página de [Releases](https://github.com/daniellucas2025/sev-para-pdf/releases/latest) e baixe o arquivo **`sev-para-pdf-v2.2.zip`**.
2. **Via repositório:** clique no botão verde **`<> Code`** aqui no GitHub e selecione **`Download ZIP`**.

---

## 🛠️ Como instalar no Google Chrome

Como esta extensão não está publicada na Chrome Web Store, a instalação é feita manualmente pelo **Modo do desenvolvedor**:

1. **Extraia o arquivo `.zip`** baixado em uma pasta fixa no seu computador (por exemplo, `Documentos\sev-para-pdf`).
   > ⚠️ **Importante:** não apague essa pasta depois de instalar, pois o Chrome lê os arquivos diretamente dela.
   > Certifique-se de que dentro da pasta escolhida esteja o arquivo `manifest.json` (se ao extrair criar uma pasta dentro da outra, selecione a pasta que contém o `manifest.json`).

2. Abra o **Google Chrome** e acesse na barra de endereços:
   ```text
   chrome://extensions/
   ```
   *(Você também pode acessar pelo menu `⋮` → **Extensões** → **Gerenciar extensões**.)*

3. No canto superior direito, ative a chave **Modo do desenvolvedor** (*Developer mode*).

4. Clique no botão **Carregar sem compactação** (*Load unpacked*) que aparece no canto superior esquerdo.

5. Selecione a pasta extraída que contém o arquivo `manifest.json` e clique em **Selecionar pasta**.

6. Pronto! A extensão **SEV para PDF (1 Página)** aparecerá instalada e ativa.
   - *(Opcional)* Clique no ícone de quebra-cabeça 🧩 na barra do Chrome e clique no alfinete 📌 ao lado de **SEV para PDF (1 Página)** para fixá-la na barra de ferramentas.

---

## 🚀 Como usar

1. Acesse a página do sistema onde está aberto o painel **Visualizar SEV**.
2. Clique no ícone da extensão **SEV para PDF** na barra do Chrome.
3. A extensão irá carregar/centralizar o mapa automaticamente e abrir a visualização para salvar/exportar o PDF em **1 página**.

---

## 📁 Estrutura do projeto

- `manifest.json` — Configuração da extensão (Manifest V3)
- `background.js` — Service worker da extensão
- `content.js` — Script que identifica o painel da SEV, centraliza o mapa e formata para impressão/PDF
- `icons/` — Ícones da extensão (`16x16`, `32x32`, `48x48`, `128x128`)
