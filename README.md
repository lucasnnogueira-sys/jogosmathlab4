# Jogos de matemática

Site de jogos matemáticos educativos, em HTML, CSS e JavaScript puros (sem bibliotecas e sem nada vindo de fora). Funciona no GitHub Pages, inclusive dentro de uma subpasta (`usuario.github.io/repositorio/`), pode ser instalado como aplicativo e abre sem internet depois do primeiro acesso.

Jogos: Quadrado mágico, Quebra-cabeça triangular, Pirâmide de números, Dominó de frações, Sudoku, Kakuro, Trilha da tabuada, Dominó dos gráficos e Pilhas em equilíbrio. Todos têm Desafio do Dia, Modo Professor (link e código), cronômetro, auto-save, recordes, painel Meu Progresso, tema claro/escuro e sons opcionais.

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
  categories.js             categorias do tabuleiro e desenho de cada casa
  home.js, menu.js          tela inicial, tabuleiro de cada categoria e carta do jogo
  drawer.js                 menu das três listras (itens dentro e fora do jogo) e relógio do topo
  teacher.js, progress.js   Modo Professor e Meu Progresso
  router.js                 rotas com # (#/sudoku/9x9/medio…)
js/games/                   um arquivo por jogo (number-grid.js é o motor do Sudoku e do Kakuro;
                            domino-chain.js, o dos dois dominós)
js/main.js                  inicialização
assets/fonts/               fontes Inter e Archivo Black (.woff) e as licenças
assets/icons/               ícones do aplicativo (192, 512, maskable e Apple)
testes/                     testes automáticos (não fazem parte do site; veja "Testes")
```

## Publicar no GitHub Pages

1. Envie todos os arquivos e pastas para o repositório, mantendo a estrutura acima.
2. Em **Settings → Pages**, escolha a branch (por exemplo, `main`) e a pasta raiz.
3. **A cada versão nova**, troque `CACHE_VERSION` no `sw.js` (por exemplo, `'v13'` → `'v14'`). Sem isso, quem já abriu o site continua com a versão guardada no aparelho. Com a troca, quem estiver com o site aberto vê a faixa **Tem uma versão nova dos jogos** e escolhe a hora de atualizar.
   Os caches levam a pasta do site no nome (`jogos-matematicos-<pasta>-<versão>`): no GitHub Pages, jogoslabmath, jogosmathlab4 e jogos-de-matematica dividem o mesmo endereço, e cada service worker só apaga e só lê os caches do próprio site.

## Testes

Os testes abrem o site num Chrome sem janela (Playwright) e jogam de verdade: todas as telas, os nove jogos, celular em pé e deitado, temas claro e escuro, contraste, partida salva, sem internet, atualização de versão e subpasta do GitHub Pages.

```
pip install playwright && playwright install chromium   # uma vez
python3 testes/rodar.py            # todos (uns 7 minutos)
python3 testes/rodar.py s20 s17    # só alguns
python3 testes/rodar.py -v s20     # com a saída inteira
```

O `rodar.py` sobe os servidores sozinho em portas livres, mostra **OK** ou **FALHA** para cada arquivo e termina com o total. Rode antes de cada envio ao GitHub. As fotos que alguns testes tiram ficam em `testes/shots/`, que o Git ignora. A lista do que cada arquivo confere está em `testes/LEIA-ME.md`.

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

- As fontes ficam em `assets/fonts/` e são ligadas no começo do `css/style.css` (`@font-face`): Inter no texto e Archivo Black nos títulos, nas casas do tabuleiro e no botão Jogar (as duas com licença OFL; a Archivo Black foi reduzida aos caracteres do português). Para trocar por outra (por exemplo, Nunito em `.woff2`), coloque os arquivos nessa pasta, ajuste o `@font-face` e a lista `PRECACHE` do `sw.js`. Se o arquivo faltar, o site usa a fonte do sistema.
- Os ícones ficam em `assets/icons/` e são listados no `manifest.json` e no `sw.js`.

## Celular primeiro

A maioria dos alunos joga no celular. O `js/core/util.js` marca o tipo de tela em `<html data-layout="…" data-touch="…">`:

| `data-layout` | Quando | O que muda |
| --- | --- | --- |
| `phone` | celular em pé (ou janela com até 700 px) | bandejas de peças fixas acima da barra de baixo, janelas que sobem da base |
| `phone-land` | celular deitado (tela de toque baixa) | a barra de baixo vira uma coluna à direita e os tabuleiros cabem na altura; nas telas de navegação o título fica à esquerda e o tabuleiro à direita |
| `wide` | computador e tablet | tabuleiro, carta e barra de baixo centralizados (até 560–600 px) |

- Botões marcados com `data-dock` no `index.html` (Virar, Girar, Devolver, ½ Partir) vão para a barra de baixo em qualquer tela (`syncDock` em `js/core/screens.js`).
- Com `data-touch="1"`, o Quadrado mágico e a Pirâmide usam o teclado do jogo (`JM.kit.inputKeypad`) e o teclado do celular não abre (`inputmode="none"`).
- Efeitos de passar o mouse ficam dentro de `@media (hover: hover)` para não "grudarem" no toque.
- Os estilos ficam nas seções 32 e 33 do `css/style.css`.

## Visual "tabuleiro" (sistema de peças)

O site imita um tapete de corte verde com peças de jogo em cima. A tela inicial mostra o título **Jogos de matemática** e as categorias como casas de um tabuleiro de madeira; cada categoria abre o tabuleiro dos seus jogos e cada jogo abre uma **carta** (modo, nível, recorde e o botão **Jogar**).

| Rota | Tela |
| --- | --- |
| `#/` | título, "O que vamos jogar?", categorias e Desafio do dia |
| `#/categoria/<id>` | tabuleiro da categoria (`operacoes`, `logica`, `estatistica`) com o nome completo de cada jogo |
| `#/<jogo>` | carta do jogo; o modo e o nível escolhidos ficam guardados (`jm:modo:<jogo>`, `jm:nivel:<jogo>`) |
| `#/progresso/estatisticas` | Meu Progresso, já nos recordes |

- **Categorias:** cada jogo diz a sua em `category` (no `registerGame`), e a cor da casa em `tone`. As categorias e os desenhos das casas ficam em `js/core/categories.js`. Uma categoria sem jogos (hoje, Geometria) aparece como casa vazia, "em breve", e não é clicável.
- **Duas formas de peça, sem contorno tracejado:** em **relevo** (borda de baixo grossa, brilho no topo, sombra) para o que se toca, como botões, casas e a opção escolhida; **afundada** (sombra interna) para o que ainda não foi escolhido e para casas vazias.
- **Cores com contraste:** cada cor de peça é um par `--c-<cor>` (fundo) e `--on-<cor>` (texto) na seção 2 do CSS. Coral e uva levam texto branco e são um tom mais fechados; laranja, sol, lima, menta, turquesa, céu e rosa levam texto azul-marinho. Todos passam no WCAG AA (4,5:1 no texto pequeno, 3:1 no grande). A palavra "MATEMÁTICA" do título é branca com contorno azul-marinho.
- **Menu das três listras** (`js/core/drawer.js`, um `<dialog>` com o foco preso e Esc para fechar):
  - dentro de uma partida: Dica, Recomeçar, Pausar, Som, Tema, Ajuda e Voltar à categoria;
  - fora dela: Estatísticas, Meu progresso, Modo professor, Tenho um código, Som, Tema, Ajuda (e Instalar aplicativo, quando o navegador permite).
  Estatísticas, Meu progresso e Modo professor nunca aparecem dentro do jogo. Dica e Recomeçar do menu apertam os botões da barra de baixo, então seguem as mesmas regras.
- **Tema escuro:** o mesmo sistema, com o tapete verde bem escuro e a madeira mais fechada (tokens em `[data-theme="dark"]`).
- Os estilos novos ficam na seção 33 do `css/style.css`.

## Contrato dos jogos

Cada arquivo de `js/games/` chama `JM.registerGame({...})` com as informações do jogo e estes métodos, chamados por `js/core/session.js`:

| Método | O que faz |
| --- | --- |
| `init(config, host)` | monta a partida a partir de `{ mode, difficulty, seed, challengeType }` |
| `getState()` / `restoreState(state)` | salvam e retomam a partida em andamento |
| `useHint()` | dá uma dica (a sessão conta as dicas) |
| `restart()` | recomeça a mesma partida (mesma semente) |
| `destroy()` | remove ouvintes, timers e animações ao sair |

Para criar um jogo novo: um arquivo em `js/games/` (com `category`, `tone` e `blurb`), o desenho da casa em `js/core/categories.js`, uma `<section class="screen screen-game">` no `index.html`, o `<script>` na lista do `index.html` e o arquivo na lista `PRECACHE` do `sw.js`.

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
