# Jogos Matemáticos

Site de jogos matemáticos educativos, em HTML, CSS e JavaScript puros (sem bibliotecas e sem nada vindo de fora). Funciona no GitHub Pages, inclusive dentro de uma subpasta (`usuario.github.io/repositorio/`), pode ser instalado como aplicativo e abre sem internet depois do primeiro acesso.

Jogos: Quadrado mágico, Quebra-cabeça triangular, Pirâmide de números, Dominó de frações, Sudoku, Kakuro, Trilha da tabuada, Dominó dos gráficos e Pilhas em equilíbrio. Todos têm Desafio do Dia, Modo Professor (link e código), cronômetro, auto-save, recordes, painel Meu Progresso, tema claro/escuro e sons opcionais.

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
  bncc.js                   habilidades da BNCC de cada jogo, modo e dificuldade
  game-kit.js               peças reutilizadas (arrastar e soltar, dicas, caixas de número)
  screens.js                troca de telas e barra comum dos jogos
  session.js                partida em andamento: cronômetro, auto-save, vitória
  home.js, menu.js          tela inicial e submenu de cada jogo
  teacher.js, progress.js   Modo Professor e Meu Progresso
  router.js                 rotas com # (#/sudoku/9x9/medio…)
js/games/                   um arquivo por jogo (number-grid.js é o motor do Sudoku e do Kakuro;
                            domino-chain.js, o dos dois dominós)
js/main.js                  inicialização
assets/fonts/               fonte Inter (.woff) e a licença
assets/icons/               ícones do aplicativo (192, 512, maskable e Apple)
```

## Publicar no GitHub Pages

1. Envie todos os arquivos e pastas para o repositório, mantendo a estrutura acima.
2. Em **Settings → Pages**, escolha a branch (por exemplo, `main`) e a pasta raiz.
3. **A cada versão nova**, troque `CACHE_VERSION` no `sw.js` (por exemplo, `'v12'` → `'v13'`). Sem isso, quem já abriu o site continua com a versão guardada no aparelho. Com a troca, quem estiver com o site aberto vê a faixa **Tem uma versão nova dos jogos** e escolhe a hora de atualizar.
   Os caches levam a pasta do site no nome (`jogos-matematicos-<pasta>-<versão>`): no GitHub Pages, jogoslabmath, jogosmathlab4 e jogos-de-matematica dividem o mesmo endereço, e cada service worker só apaga e só lê os caches do próprio site.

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
| Dominó dos gráficos | EF04MA27 + Mesmos dados: EF03MA27 · Gráfico e tabela: EF03MA27, EF03MA28 · Para que serve: EF07MA37, EF08MA23 · Médio: EF05MA24 · Difícil: EF05MA24, EF06MA32 |
| Pilhas em equilíbrio | EF08MA25 + Nivele: EF07MA35 |

## Fonte e ícones

- A fonte fica em `assets/fonts/` e é ligada no começo do `css/style.css` (`@font-face`). Para trocar por outra (por exemplo, Nunito em `.woff2`), coloque os arquivos nessa pasta, ajuste o `@font-face` e a lista `PRECACHE` do `sw.js`. Se o arquivo faltar, o site usa a fonte do sistema.
- Os ícones ficam em `assets/icons/` e são listados no `manifest.json` e no `sw.js`.

## Celular primeiro

A maioria dos alunos joga no celular. O `js/core/util.js` marca o tipo de tela em `<html data-layout="…" data-touch="…">`:

| `data-layout` | Quando | O que muda |
| --- | --- | --- |
| `phone` | celular em pé (ou janela com até 700 px) | cabeçalho do jogo numa linha (voltar, nome curto, cronômetro, pausa, ajuda), barra fixa embaixo com Dica, ações do jogo e Recomeçar, bandejas de peças fixas acima dela, janelas que sobem da base |
| `phone-land` | celular deitado (tela de toque baixa) | a barra vira uma coluna à direita e os tabuleiros cabem na altura; teclado e painéis ficam ao lado do tabuleiro |
| `wide` | computador e tablet | nada muda |

- Botões marcados com `data-dock` no `index.html` (Virar, Girar, Devolver, ½ Partir) vão para a barra de baixo no celular e voltam ao lugar no computador (`syncDock` em `js/core/screens.js`).
- Com `data-touch="1"`, o Quadrado mágico e a Pirâmide usam o teclado do jogo (`JM.kit.inputKeypad`) e o teclado do celular não abre (`inputmode="none"`).
- A barra do site (Meu progresso, som, tema) some dentro dos jogos no celular; o recorde e o som ficam na janela de pausa.
- Efeitos de passar o mouse ficam dentro de `@media (hover: hover)` para não "grudarem" no toque.
- Os estilos ficam na seção 32 do `css/style.css`.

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

## Dominó dos gráficos

Peças grandes, em que cada ponta é um gráfico, uma tabela ou uma situação:

| Modo | O que se encosta |
| --- | --- |
| Mesmos dados | dois gráficos diferentes com os mesmos números (colunas, barras, linhas, setores, pictórico) |
| Gráfico e tabela | o gráfico e a tabela com os seus números (tracinhos de contagem no Fácil) |
| Para que serve | o gráfico e a situação em que ele é o mais indicado |

Fácil: 4 peças, 3 categorias e números até 6. Médio: 6 peças, escala de 2 em 2 e setores sem números. Difícil: 8 peças, escala de 5 em 5 e setores com porcentagem (no Para que serve, histograma, dispersão e colunas empilhadas). Os números de cada partida são sorteados para que só uma fila dê certo. Os temas e as situações ficam no começo de `js/games/graph-domino.js`.

## Pilhas em equilíbrio

Média, mediana e moda com material concreto:

| Modo | O que o jogador faz |
| --- | --- |
| Nivele (média) | move blocos até todas as colunas ficarem iguais; o total não muda e a altura final é a média |
| Ordene (mediana) | troca colunas de lugar até ficarem em ordem e toca na do meio; com quantidade par, nivela as duas do meio |
| Agrupe (moda) | empilha cada bolinha no seu número da reta (gráfico de pontos); a pilha mais alta é a moda |

Fácil: poucas colunas e números até 9 (no Nivele, a pergunta "qual é a média?" vem depois de nivelar). Médio: mais colunas e valores repetidos (no Nivele, o jogador prevê a média antes; no Agrupe pode haver duas modas). Difícil: um valor bem diferente dos outros, meio bloco (botão ½ Partir bloco) e a pergunta "média ou mediana: qual fica mais perto da maioria?"; no Agrupe, a mediana lida no gráfico. As estrelas contam os movimentos (comparados com o mínimo) e as respostas erradas. Os temas ficam no começo de `js/games/balance-stacks.js`.
