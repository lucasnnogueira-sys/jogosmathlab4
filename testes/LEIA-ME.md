# Testes automáticos

Rode da raiz do repositório:

```
python3 testes/rodar.py            # todos (uns 2 minutos)
python3 testes/rodar.py s20 s4     # só alguns (s4 roda s4a a s4d)
python3 testes/rodar.py -v s20     # com a saída inteira
python3 testes/rodar.py -j1        # um de cada vez (computador fraco)
```

Precisa só de Python 3. Na primeira vez, o próprio `rodar.py` instala o Playwright em `testes/.venv` (o Git ignora). O GitHub roda o mesmo comando em cada pull request (`.github/workflows/testes.yml`). Se existir um Google Chrome em `/usr/bin/google-chrome`, ele é usado; para outro caminho, defina `JM_CHROME`.

O `rodar.py` sobe servidores em portas livres:

- o site;
- o site dentro de uma subpasta, como no GitHub Pages;
- uma cópia temporária para cada teste que altera os arquivos do site (`NEED_SIM`).

Depois ele roda até quatro arquivos ao mesmo tempo (cada um com o seu navegador) e termina com código 1 se algum falhar. Um arquivo passa quando termina sem erro e a última linha diz `FALHAS: nenhuma` (ou `PROBLEMAS: nenhum`, `MIGRAÇÃO OK []`, `sem erros`).

| Arquivo | O que confere |
|---|---|
| `s1_fumaca` | Todas as rotas abrem, sem erros no console |
| `s3_geradores` | Geradores e regras de todos os jogos (pela lógica, sem a tela) |
| `s4a_sessao` | Tema, som, pausa, ajuda, aba escondida, salvar sozinho, continuar ou começar nova, recomeçar |
| `s4b_jogos` | Cada jogo: jogada, salvar, recarregar, continuar igual, resolver, vitória e recorde |
| `s4c_desafios` | Desafio do dia, Modo professor (link e código) e Meu progresso |
| `s4d_mecanicas` | Regras próprias de Sudoku, Kakuro, Pirâmide e outros |
| `s5_layout` | Sem rolagem para o lado em 320, 390, 768 e 1366 px, temas claro e escuro |
| `s6_sementes` | A mesma semente dá a mesma partida de sempre (Desafio do dia e links do professor), em todos os jogos; compara com `sementes.json` |
| `s7_offline` | O site abre sem internet, inclusive pelo link do professor, e se recupera quando o navegador apaga o cache |
| `s8_caminhos` | Site numa subpasta do GitHub Pages e aberto com duplo clique no `index.html` |
| `s10_migracao` | Dados salvos de versões antigas são convertidos |
| `s11_bncc` | Habilidades da BNCC na carta de cada jogo e no Modo professor |
| `s12_atualizacao` | Faixa "Tem uma versão nova" quando o `CACHE_VERSION` muda |
| `s13_diario_unico` | Desafio do dia: uma tentativa por dia |
| `s14_piramide_andares` | Pirâmide: andares separados do nível |
| `s15_graficos` | Dominó dos gráficos completo |
| `s17_celular` | Barra de baixo, toque (44 px), arrastar com o dedo, celular deitado e computador |
| `s18_sw_vizinhos` | O service worker não apaga nem lê caches dos outros sites do mesmo domínio |
| `s19_salvos` | Partida salva estragada não trava o jogo |
| `s20_caderno` | Visual Caderno refinado: carrossel (setas, teclado, deslizar, árvore de acessibilidade), marcador e os dois menus, cartas e nomes novos dos modos, Triângulo (5 operações, 16 encaixes), Dominó dos gráficos (3 modos), rotas antigas de categoria, contraste medido, 320 a 412 px, deitado, 1280 px, tema escuro, offline com a fonte nova e partida salva |
| `s21_jogo_retirado` | Jogo retirado do site: dados, links e códigos antigos não dão erro |
| `s22_estatistico` | Quebra-cabeça estatístico: gerador (as regras em 300+ sementes por nível), partidas por toque, arraste e teclado, conjunto errado e troca, as 3 dicas, rascunho, salvar e retomar, partida estragada, professor, BNCC, layout sem rolagem (320 a 1280 px, deitado), alvos de 44 px e contraste |

**Ao criar um teste novo:** chame o arquivo de `sNN_assunto.py`, importe de `base` (`BASE`, `new_page`, `launch`, `ready`), termine imprimindo `FALHAS: nenhuma` quando tudo passar e acrescente o prefixo à lista `ORDER` do `rodar.py`.

**Observação:** no `s8_caminhos`, ao abrir pelo arquivo (`file://`), o Chrome recusa as duas pré-cargas de fonte (`<link rel="preload">`, Inter 900 e 800 em woff2) por segurança. As fontes carregam normalmente pelo CSS, e o teste confere isso.
