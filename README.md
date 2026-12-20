# Mercado em Dia

Aplicativo web progressivo (PWA) para gestão de listas de compras, catálogo de mercado, controle do carrinho em tempo real e histórico de gastos — com banco SQLite local (`sql.js`) totalmente off-line no navegador.

## Estrutura do projeto

O projeto é segregado em módulos independentes (sem empacotamento em arquivo HTML único):

- `index.html` — entrada leve da aplicação e metadados PWA/iOS.
- `src/screens/` — telas da aplicação carregadas sob demanda (`React.lazy`), cada uma gerando seu próprio arquivo JS em `dist/assets/screens/`.
- `src/components/` — componentes reutilizáveis (barra de navegação, logotipo, ícones, modais, botão de instalação PWA e aviso off-line).
- `src/context/` — estado global e sincronização com o banco SQLite local.
- `src/db/` — camada de persistência SQLite (`sql.js` em `localStorage`).
- `src/hooks/` — hooks utilitários (`usePWAInstall`, `useOnlineStatus`).
- `src/types/` e `src/utils/` — tipos TypeScript e formatadores.
- `src/index.css` — estilos Tailwind CSS compilados separadamente em `dist/assets/css/`.
- `public/` — ícones PNG/SVG do PWA e arquivo `.nojekyll`.

No build de produção (`dist/`), os arquivos saem separados em:

- `dist/index.html`
- `dist/assets/css/` — folhas de estilo CSS
- `dist/assets/screens/` — um chunk JS por tela
- `dist/assets/js/` — bootstrap da aplicação e pacotes (`vendor-react`, `vendor-icons`, `vendor-sqlite`)
- `dist/manifest.webmanifest`, `dist/sw.js` e ícones — PWA completo com cache automático de todos os módulos

## Publicação no GitHub Pages (`ListaMercado`)

Este projeto está pronto para publicação automática no **GitHub Pages** no endereço:

```
https://<seu-usuario>.github.io/ListaMercado/
```

### Passo a passo

1. Envie o código deste projeto para a branch `main` do repositório **`ListaMercado`** no GitHub.
2. No repositório no GitHub, abra **Settings → Pages**.
3. Em **Build and deployment → Source**, selecione **GitHub Actions**.
4. Aguarde a execução do workflow **Deploy Mercado em Dia to GitHub Pages** (aba **Actions**).
5. Acesse a URL publicada no Chrome (Android/desktop) ou Safari (iPhone/iPad) para instalar o aplicativo (**PWA**) com funcionamento off-line.

## Scripts disponíveis

- `npm run dev` — inicia o servidor de desenvolvimento local na porta 3000.
- `npm run build` — gera o build de produção modular (raiz `/`).
- `npm run build:pages` — gera o build PWA modular configurado para o subcaminho `/ListaMercado/`.
- `npm run lint` — executa a verificação de tipos TypeScript (`tsc --noEmit`).
