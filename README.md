# Jogos de matemática

Site de jogos matemáticos educativos, em HTML, CSS e JavaScript puros (sem bibliotecas e sem nada vindo de fora). Funciona no GitHub Pages, inclusive dentro de uma subpasta (`usuario.github.io/repositorio/`), pode ser instalado como aplicativo e abre sem internet depois do primeiro acesso.

Jogos: Quadrado mágico, Quebra-cabeça triangular, Pirâmide de números, Dominó de frações, Sudoku, Kakuro, Trilha da tabuada, Dominó dos gráficos e Quebra-cabeça estatístico. Todos têm Desafio do Dia, Modo Professor (link e código), cronômetro, auto-save, recordes, painel Meu Progresso, tema claro/escuro e sons opcionais.

## Estrutura

```
index.html                  todas as telas e janelas
manifest.json               aplicativo instalável (PWA)
sw.js                       Service Worker: funciona sem internet (cache-first)
css/style.css               visual (tokens na seção 2, sistema de peças na seção 33)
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
  bncc.js                   habilidades da BNCC de cada jogo, modo e dificuldade
  game-kit.js               peças reutilizadas (arrastar e soltar, dicas, caixas de número)
  screens.js                troca de telas e barra comum dos jogos
  session.js                partida em andamento: cronômetro, auto-save, vitória
  icons.js                  cor e desenho de cada jogo (pedaço do próprio tabuleiro)
  home.js, menu.js          tela inicial (carrossel e Desafio do dia) e carta do jogo
  drawer.js                 menu (marcador de página e folha de caderno; itens dentro e fora do jogo)
  teacher.js, progress.js   Modo Professor e Meu Progresso
  router.js                 rotas com # (#/sudoku/9x9/medio…)
js/games/                   um arquivo por jogo (number-grid.js é o motor do Sudoku e do Kakuro;
                            domino-chain.js, o dos dois dominós; stat-puzzle.js, o
                            Quebra-cabeça estatístico)
js/main.js                  inicialização
assets/fonts/               fonte Inter (500 a 900, .woff2) e a licença
assets/icons/               ícones do aplicativo (192, 512, maskable e Apple)
testes/                     testes automáticos (não fazem parte do site; veja "Testes")
```

## Publicar no GitHub Pages

1. Envie todos os arquivos e pastas para o repositório, mantendo a estrutura acima.
2. Em **Settings → Pages**, escolha a branch (por exemplo, `main`) e a pasta raiz.
3. **A cada versão nova**, troque `CACHE_VERSION` no `sw.js` (por exemplo, `'v16'` → `'v17'`). Sem isso, quem já abriu o site continua com a versão guardada no aparelho. Com a troca, quem estiver com o site aberto vê a faixa **Tem uma versão nova dos jogos** e escolhe a hora de atualizar.
   Os caches levam a pasta do site no nome (`jogos-matematicos-<pasta>-<versão>`): no GitHub Pages, jogoslabmath, jogosmathlab4 e jogos-de-matematica dividem o mesmo endereço, e cada service worker só apaga e só lê os caches do próprio site.

## Testes

Os testes abrem o site num Chrome sem janela (Playwright) e jogam de verdade: todas as telas, os nove jogos, celular em pé e deitado, temas claro e escuro, contraste, partida salva, sem internet, atualização de versão e subpasta do GitHub Pages.

```
python3 testes/rodar.py            # todos (uns 2 minutos)
python3 testes/rodar.py s20 s17    # só alguns
python3 testes/rodar.py -v s20     # com a saída inteira
```

O `rodar.py` sobe os servidores sozinho em portas livres, mostra **OK** ou **FALHA** para cada arquivo e termina com o total. Na primeira vez, ele também instala o que falta. Rode antes de cada envio ao GitHub, que repete os testes em cada pull request. As fotos que alguns testes tiram ficam em `testes/shots/`, que o Git ignora. A lista do que cada arquivo confere está em `testes/LEIA-ME.md`.

## Habilidades da BNCC

O menu de cada jogo tem um bloco recolhido, **Para professores: habilidades da BNCC**, e o Modo Professor mostra as habilidades da partida escolhida (o código curto também leva a linha `BNCC: …` ao ser compartilhado). Todo o alinhamento fica em `js/core/bncc.js`:

| Jogo | Habilidades |
| --- | --- |
| Quadrado mágico | EF03MA05, EF03MA11, EF04MA15 |
| Quebra-cabeça triangular | Soma: EF03MA03, EF03MA05 · Subtração: EF03MA05, EF04MA04 · Multiplicação e Divisão: EF03MA03, EF04MA04 · Misto: as três |
| Pirâmide de números | EF04MA04, EF04MA15 + Soma: EF03MA05 · Multiplicação: EF03MA03 |
| Dominó de frações | Equivalentes: EF05MA04, EF06MA07 · Decimais: EF06MA08 · Porcentagens: EF05MA06 · Figuras: EF05MA03 |
| Sudoku | Competência específica de Matemática 2 (raciocínio lógico; o jogo não usa contas) |
| Kakuro | EF03MA03, EF03MA11, EF04MA15 |
| Trilha da tabuada | EF03MA03 + Médio e Difícil: EF04MA04, EF04MA15 |
| Dominó dos gráficos | EF04MA27 + Gráfico e Gráfico: EF03MA27 · Gráfico e Tabela: EF03MA27, EF03MA28 · Gráfico e Situação: EF07MA37, EF08MA23 · Médio: EF05MA24 · Difícil: EF05MA24, EF06MA32 |
| Quebra-cabeça estatístico | EF07MA35, EF08MA25 (no Fácil dá para começar antes do 7º ano) |

## Fonte e ícones

- A fonte fica em `assets/fonts/` e é ligada no começo do `css/style.css` (`@font-face`): só **Inter** (licença OFL), em `.woff2` com os caracteres do português, nos pesos 500, 600, 700, 800 e 900 (títulos em 900). Os arquivos foram gerados da Inter oficial com o `fontTools` (subconjunto + woff2). Nada vem de servidor externo e os cinco arquivos estão no `PRECACHE` do `sw.js`. Se um arquivo faltar, o site usa a fonte do sistema.
- Os ícones ficam em `assets/icons/` e são listados no `manifest.json` e no `sw.js`.

## Celular primeiro

A maioria dos alunos joga no celular. O `js/core/util.js` marca o tipo de tela em `<html data-layout="…" data-touch="…">`:

| `data-layout` | Quando | O que muda |
| --- | --- | --- |
| `phone` | celular em pé (ou janela com até 700 px) | bandejas de peças fixas acima da barra de baixo, janelas que sobem da base |
| `phone-land` | celular deitado (tela de toque baixa) | o dock vira uma coluna à direita, abaixo do marcador; no Triângulo e nos Dominós, tabuleiro à esquerda e peças à direita; na tela inicial, o carrossel à esquerda e o título à direita |
| `wide` | computador e tablet | tela inicial, carta e dock centralizados (até 560 px); os jogos usam até 1000 px (tabuleiro e bandeja lado a lado) |

- Botões marcados com `data-dock` no `index.html` (Virar, Girar, Devolver, ½ Partir) vão para a barra de baixo em qualquer tela (`syncDock` em `js/core/screens.js`).
- Com `data-touch="1"`, o Quadrado mágico e a Pirâmide usam o teclado do jogo (`JM.kit.inputKeypad`) e o teclado do celular não abre (`inputmode="none"`).
- Efeitos de passar o mouse ficam dentro de `@media (hover: hover)` para não "grudarem" no toque.
- Os estilos ficam nas seções 32 e 33 do `css/style.css`.

## Visual "Caderno refinado" (sistema de design)

Papel quadriculado branco (grade de 24 px, linhas `#e6edf7`), tinta preta e só a fonte Inter. Tudo é preto e branco; as cores aparecem só nos jogos. Os estilos ficam na seção 33 do `css/style.css` e os tokens na seção 2.

| Rota | Tela |
| --- | --- |
| `#/` | carrossel dos 9 jogos ("1 de 9", título, peça do jogo, descrição, Jogar) e o cartão do Desafio do dia |
| `#/<jogo>` | carta do jogo: peça colorida, nome completo, opções, recorde e Jogar fixo embaixo (`jm:modo:<jogo>`, `jm:nivel:<jogo>`) |
| `#/progresso` e `#/progresso/estatisticas` | Meu progresso (sequência, bolinhas por nível, recordes) e Estatísticas (números, semana, partidas por jogo, 28 dias, exportar) |
| `#/categoria/<id>` | rota antiga: volta para `#/` sem erro |

**Tokens** (claro → escuro): tinta `--ink` `#000` → `#f2f4f8`; texto suave `--soft` `#4a5160` → `#b9c0cc`; linha de decoração `--line` `#c8d0d8`; contorno de controles `--edge` `#7a8594` (3,7:1; a linha não passa de 3:1); papel `--paper` `#fff` → `#14161c`; cartão `--card` `#fff` → `#1e212a`; caneta `--pen` `#2347d9` → `#9db0ff`; marca-texto `--mark` `#ffe14d`; ok `--ok` `#18a148`; contorno padrão `--bw` 2,5 px. Os nomes antigos (`--text`, `--surface`, `--accent`…) apontam para esses.

**Cor de cada jogo** (`js/core/icons.js`, com o texto por cima, todos acima de 4,5:1): Quadrado mágico `#ff3a3a`, Quebra-cabeça triangular `#2f6fe4`, Pirâmide `#f2b807`, Dominó de frações `#0f9f8f`, Trilha da tabuada `#e0457b`, Sudoku `#6f4bd8`, Kakuro `#f2782a`, Dominó dos gráficos `#2f9e44`, Quebra-cabeça estatístico `#12a4c6`.

**Componentes**
- **Botão em pílula:** principal preto com texto branco (`.btn-primary`, `.btn-play`); secundário branco com contorno preto (`.btn`).
- **Controle segmentado** (`.chips--seg`): a opção ativa fica preta. **Lista** e **grade 2 x 2** (`.chips--list`, `.chips--grid`): bolinha de rádio; a escolhida ganha contorno duplo (anel branco + anel preto). A carta escolhe o tipo por `modesKind` / `groupsKind` no `registerGame`.
- **Peça do jogo** (`.game-tile`): fundo `--g`, contorno preto de 3 px, desenho de `JM.icons.art(def, pequeno)`. O desenho é um pedaço do próprio tabuleiro (peças brancas, números pretos); `pequeno` tira os números para 40 a 90 px.
- **Cartão** (`.card`, `.daily`, `.stat-card`): branco, contorno preto, raio 20 a 26.
- **Marcador** (`#marcador`, `.bookmark`): o botão do menu, uma fita azul pendurada no topo (46 x 78 px, a 18 px da direita), que cresce com `env(safe-area-inset-top)` para os riscos ficarem abaixo do recorte da tela. Aberto, fica amarelo com um X.
- **Folha do menu** (`<dialog class="drawer">`): folha de caderno com espiral que entra pela direita; foco preso e Esc fecha. Dentro de uma partida: Dica, Como jogar, Som, Tema escuro, Recomeçar, Pausar e Voltar ao início. Fora: Estatísticas, Meu progresso, Modo professor, Tenho um código, Som, Tema escuro e Ajuda (e Instalar aplicativo, quando o navegador permite). Estatísticas, Meu progresso e Modo professor nunca aparecem no jogo; Dica, Recomeçar e Pausar nunca aparecem fora dele.
- **Cabeçalho da partida:** voltar, nome em até 2 linhas, modo · nível e cronômetro em pílula, com 78 px livres à direita para o marcador. Embaixo, as ferramentas do jogo (Girar, Virar, Devolver, ½ Partir) e o dock com **Dica** (amarelo, contador) e **Recomeçar**.
- **Carrossel:** circular, com botões Anterior e Próximo sobre as peças vizinhas (alvo grande, nome com o jogo), setas do teclado e deslizar com o dedo; `role="group"` com `aria-roledescription="carrossel"` e "1 de 8" anunciado com `aria-live="polite"`. Os pontinhos são só decoração.
- **Movimento:** até 250 ms, só para abrir o menu, passar o carrossel e pressionar botões; nada se move com `prefers-reduced-motion`. Efeitos de passar o mouse só em `@media (hover: hover)`.
- **Tema escuro:** o mesmo sistema em papel quadriculado escuro, contornos claros e as mesmas peças coloridas.

## Contrato dos jogos

Cada arquivo de `js/games/` chama `JM.registerGame({...})` com as informações do jogo e estes métodos, chamados por `js/core/session.js`:

| Método | O que faz |
| --- | --- |
| `init(config, host)` | monta a partida a partir de `{ mode, difficulty, seed, challengeType }` |
| `getState()` / `restoreState(state)` | salvam e retomam a partida em andamento |
| `useHint()` | dá uma dica (a sessão conta as dicas) |
| `restart()` | recomeça a mesma partida (mesma semente) |
| `destroy()` | remove ouvintes, timers e animações ao sair |

Para criar um jogo novo: um arquivo em `js/games/` (com `blurb`, `modesTitle` e `modesKind`), a cor e o desenho em `js/core/icons.js`, uma `<section class="screen screen-game">` no `index.html`, o `<script>` na lista do `index.html` e o arquivo na lista `PRECACHE` do `sw.js`.

## Quebra-cabeça triangular

Tabuleiro com 4 fileiras: 16 encaixes e 12 números na borda. A moldura tem a cor da operação (Soma `#f2b807`, Subtração `#2f6fe4`, Multiplicação `#8a4de0`, Divisão `#f2782a`, Misto `#4b5568`; o Desafio do dia usa a cor da operação do dia), sem contorno escuro, com sombra difusa e um filete branco no meio da faixa. Os números da borda ficam sobre o filete, todos à mesma distância dos encaixes (empurrados na perpendicular da própria aresta). O fundo e os encaixes vazios usam tons claros da mesma cor; as peças são sempre brancas.

Cada peça traz uma conta em cada lado. Dois lados que se encostam dão o mesmo resultado: em geral, duas contas diferentes (`20+5` ao lado de `7+18`); em um quarto dos lados, uma das peças mostra só o número. Na borda, a conta encosta no número impresso na moldura. O desenho fica em `drawBoardBase` (`js/games/triangle.js`).

## Dominó dos gráficos

Peças grandes, em que cada ponta é um gráfico, uma tabela ou uma situação:

| Modo | O que se encosta |
| --- | --- |
| Gráfico e Gráfico | dois gráficos diferentes com os mesmos números (colunas, barras, linhas, setores, pictórico) |
| Gráfico e Tabela | o gráfico e a tabela com os seus números (tracinhos de contagem no Fácil) |
| Gráfico e Situação | o gráfico e a situação em que ele é o mais indicado |

Fácil: 4 peças, 3 categorias e números até 6. Médio: 6 peças, escala de 2 em 2 e setores sem números. Difícil: 8 peças, escala de 5 em 5 e setores com porcentagem (no Gráfico e Situação, histograma, dispersão e colunas empilhadas). Os números de cada partida são sorteados para que só uma fila dê certo. Na tela, a fila é um painel verde-claro que rola na vertical, com o encaixe da vez tracejado em preto; as cores das categorias continuam as da paleta pensada para daltônicos (Okabe-Ito). Os temas e as situações ficam no começo de `js/games/graph-domino.js`.

## Quebra-cabeça estatístico

Medidas de tendência central (anos finais). Cada **conjunto de dados** é uma peça larga com três encaixes embaixo: **Moda** (pino para a direita), **Média** (furos dos dois lados) e **Mediana** (pino para a esquerda). As peças da mão ficam numa linha por tipo e têm a forma do encaixe do seu tipo; só os espaços do mesmo tipo aceitam a peça.

| Nível | Conjuntos | Dados | Números | Resultados |
| --- | --- | --- | --- | --- |
| Fácil | 3 | 5 a 7 | até 9 | inteiros |
| Médio | 4 | 6 a 8 | até 30 | média e mediana podem ter meio (14,5) |
| Difícil | 4 | 8 a 10 | até 60 | média e mediana com meio |

Todos os conjuntos são sorteados pelo jogo (semente fixa → mesma partida) e cumprem: moda única, que aparece pelo menos 2 vezes; moda, média e mediana diferentes no mesmo conjunto; modas, médias e medianas diferentes entre os conjuntos (a peça certa é única); no Médio e no Difícil, pelo menos uma média e uma mediana com ,5. Os valores saem das contas sobre os dados. Com os três encaixes cheios, o conjunto confere sozinho: certo fica verde e trava; errado fica vermelho, sem dizer qual peça está errada. Tocar na peça de dados abre o **rascunho** (os dados em fichas e a lembrança de cada medida). Dicas, por conjunto: a 1ª ordena os dados e marca o meio, a 2ª mostra a conta da média sem o resultado e a 3ª faz a peça certa e o seu espaço piscarem. O desenho das peças fica em `JM.icons.shapes` (`js/core/icons.js`) e o jogo em `js/games/stat-puzzle.js`.

Inspirado no quebra-cabeça MMM da Profa. Ma. Rafaela Fabro (material impresso).
