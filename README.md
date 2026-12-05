# Jogos Matemáticos

Site de jogos matemáticos educativos, em HTML, CSS e JavaScript puros (sem bibliotecas e sem nada vindo de fora). Funciona no GitHub Pages, inclusive dentro de uma subpasta (`usuario.github.io/repositorio/`), pode ser instalado como aplicativo e abre sem internet depois do primeiro acesso.

Jogos: Quadrado mágico, Quebra-cabeça triangular, Pirâmide de números, Dominó de frações, Sudoku, Kakuro e Trilha da tabuada. Todos têm Desafio do Dia, Modo Professor (link e código), cronômetro, auto-save, recordes, painel Meu Progresso, tema claro/escuro e sons opcionais.

## Estrutura

```
index.html                  todas as telas e janelas
manifest.json               aplicativo instalável (PWA)
sw.js                       Service Worker: funciona sem internet (cache-first)
css/style.css               visual (variáveis --bg, --surface, --text, --border, --accent…)
js/core/                    sistemas compartilhados por todos os jogos
  util.js                   cria window.JM (único global) e utilitários
  rng.js                    sorteio com semente (Mulberry32)
  storage.js                recordes, estatísticas, sequência, auto-save, exportar/importar
  sound.js                  sons (Web Audio) e vibração, botão de mudo
  theme.js                  modo claro e escuro
  pwa.js                    botão "Instalar aplicativo" e registro do sw.js
  dialogs.js                janelas, pausa e confirmações
  registry.js               catálogo dos jogos e contrato de ciclo de vida
  challenges.js             Desafio do Dia e Modo Professor (link + código curto)
  game-kit.js               peças reutilizadas (arrastar e soltar, dicas, caixas de número)
  screens.js                troca de telas e barra comum dos jogos
  session.js                partida em andamento: cronômetro, auto-save, vitória
  home.js, menu.js          tela inicial e submenu de cada jogo
  teacher.js, progress.js   Modo Professor e Meu Progresso
  router.js                 rotas com # (#/sudoku/9x9/medio…)
js/games/                   um arquivo por jogo (number-grid.js é o motor do Sudoku e do Kakuro)
js/main.js                  inicialização
assets/fonts/               fonte Inter (.woff) e a licença
assets/icons/               ícones do aplicativo (192, 512, maskable e Apple)
```

## Publicar no GitHub Pages

1. Envie todos os arquivos e pastas para o repositório, mantendo a estrutura acima.
2. Em **Settings → Pages**, escolha a branch (por exemplo, `main`) e a pasta raiz.
3. **A cada versão nova**, troque `CACHE_VERSION` no `sw.js` (por exemplo, `'v1'` → `'v2'`). Sem isso, quem já abriu o site continua com a versão guardada no aparelho.

## Fonte e ícones

- A fonte fica em `assets/fonts/` e é ligada no começo do `css/style.css` (`@font-face`). Para trocar por outra (por exemplo, Nunito em `.woff2`), coloque os arquivos nessa pasta, ajuste o `@font-face` e a lista `PRECACHE` do `sw.js`. Se o arquivo faltar, o site usa a fonte do sistema.
- Os ícones ficam em `assets/icons/` e são listados no `manifest.json` e no `sw.js`.

## Contrato dos jogos

Cada arquivo de `js/games/` chama `JM.registerGame({...})` com as informações do jogo e estes métodos, chamados por `js/core/session.js`:

| Método | O que faz |
| --- | --- |
| `init(config, host)` | monta a partida a partir de `{ mode, difficulty, seed, challengeType }` |
| `getState()` / `restoreState(state)` | salvam e retomam a partida em andamento |
| `useHint()` | dá uma dica (a sessão conta as dicas) |
| `restart()` | recomeça a mesma partida (mesma semente) |
| `destroy()` | remove ouvintes, timers e animações ao sair |

Para criar um jogo novo: um arquivo em `js/games/`, uma `<section class="screen screen-game">` no `index.html`, o `<script>` na lista do `index.html` e o arquivo na lista `PRECACHE` do `sw.js`.
