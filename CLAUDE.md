# Jogos de matemática (jogosmathlab4): guia para o Claude

O README.md explica a estrutura, o visual e como publicar: leia antes de mexer. Aqui fica só o que ele não diz.

## Com quem você fala
O Lucas é o dono e não programa. Ele lê no celular. Responda em português, curto, dizendo o que muda para o aluno ou para o professor, e não quais arquivos mudaram. Só pergunte o que é decisão dele.

## Antes de dizer que está pronto
`python3 testes/rodar.py`, uns 2 minutos: um comando só, que instala o que falta e joga tudo num navegador. É o que o GitHub roda em cada pull request. Defeito consertado ganha um teste que falhava antes. Jogo ou tela nova: veja em 320 px, deitado e no tema escuro.

## O que está no ar
- A `main` é o site dos alunos (GitHub Pages): o que entra nela vai ao ar em minutos. Trabalhe em outra branch e abra um pull request.
- Mudou qualquer arquivo do site? Suba o `CACHE_VERSION` do `sw.js`. Sem isso, quem já abriu o site nunca recebe a mudança. Arquivo novo também entra na lista `PRECACHE`.
- Os dados do aluno só existem no aparelho dele (`jm:…` no localStorage). Mudou o formato? Converta o antigo, nunca apague.

## Parece estranho, mas é de propósito
- A mesma semente tem de dar a mesma partida para sempre: o Desafio do dia e os links do professor dependem disso, e parte da turma pode estar na versão anterior. Mudar a ordem ou a quantidade de sorteios de um gerador troca a partida de todo mundo. No Kakuro, até o limite de passos do resolvedor (150 mil) entra nessa conta.
- Outros sites dele dividem o mesmo endereço e o mesmo armazenamento. Por isso os nomes de cache levam a pasta do site, e uma partida salva pode ter vindo de outro site, com outro formato: o jogo começa uma nova em vez de travar.
- Sem biblioteca, sem etapa de build e sem nada de fora: também abre com duplo clique no `index.html`. Continue assim.
- Celulares fracos são a maioria. Meça com a CPU 6 vezes mais lenta: conta pesada roda na mesma linha da tela e congela o jogo.

## Projeto irmão
`jogos-de-matematica` (estante de livros, salas do professor) nasceu deste código e divide os geradores e quase todo o `js/core`. Consertou algo aqui? Veja se o defeito existe lá.
