# CLAUDE.md — MANDATO

## O que é este projeto

MANDATO é um jogo educativo digital e multiusuário sobre governança pública, jogado no navegador. Equipes governam o município fictício de Porto Esperança durante um mandato de quatro anos (uma rodada por ano). O jogo serve a disciplinas de Administração Pública do doutorado da FGV EBAPE (Governança para Resultados; Boa Governança e Transparência).

O objetivo pedagógico manda em tudo: cada regra existe para que o aluno viva uma tensão da administração pública e depois a discuta no debriefing. As três tensões centrais:

- medir sem induzir gaming;
- abrir dados sem confundir divulgação com uso;
- controlar sem paralisar a gestão.

Na dúvida entre uma regra mais realista e uma mais clara, prefira a mais clara.

## Documentos de referência

- `docs/regras-v1.md`: livro de regras, a **fonte da verdade** do motor. Regras numeradas (R-x.y).
- `data/`: cenário, cartas de programa e catálogo de crises em JSON.
- `docs/alteracoes-v1.1.md`: propostas da versão 1.1; implementar só o que estiver aprovado e registrado no livro de regras. Análise e decisões em `docs/analise-alteracoes-v1.1.md`.
- Documento de concepção completo (Claude Docs): https://claude.ai/artifact/VQ4MCvWrLbFKkpT2cqVuza

Se o código e o livro de regras divergirem, pare e pergunte ao autor qual deve mudar. Nunca altere uma regra em silêncio.

## Regras de ouro da arquitetura

1. **O motor de regras não conhece rede nem tela.** `src/engine/` é JavaScript puro: recebe estado e decisões, devolve novo estado e eventos. Sem `fetch`, `socket`, `document`, `window`, `fs` ou `Date.now()` dentro do motor.
2. **Determinismo.** Todo sorteio usa `src/engine/rng.js`, com a semente da partida. Nunca use `Math.random()` no motor ou nos bots. Mesma semente + mesmas decisões = mesma partida.
3. **Estado imutável.** Funções do motor não alteram o estado recebido; devolvem uma cópia nova.
4. **Servidor autoritativo.** O cliente só envia intenções; o servidor valida com o motor e decide o que vale.
5. **Neblina por papel.** O servidor envia a cada cliente apenas a visão do seu papel (`visaoDoPapel(estado, papel)`). Nunca mande o estado completo ao navegador.
6. **Parâmetros num só lugar.** Números marcados com [cal] no livro de regras ficam em `src/engine/parametros.js` ou no JSON do cenário.
7. **Log de eventos.** Toda decisão e todo sorteio viram um evento no log. O estado de uma sala deve poder ser reconstruído a partir da semente e do log.
8. **Bots usam o mesmo motor.** Bots recebem só a visão do seu papel e escolhem entre as ações legais que o motor lista. Toda decisão de bot gera uma frase de explicação.

## Pilha

- JavaScript (ES modules), Node.js 22.
- Testes: `node --test` (sem dependências extras no início).
- Servidor (marco 5): Express + Socket.IO. Colyseus só se as salas ficarem complexas.
- Cliente (marco 6): HTML, CSS e JavaScript sem framework no início.
- Banco (marco 5): Postgres para o log de eventos.
- Publicação: GitHub com deploy automático no Render.

## Estrutura de pastas

```
src/engine/      motor de regras puro (estado, fases, regras, rng, parâmetros)
src/dados/       leitura (Node) e validação dos JSON de data/
src/bots/        bots por papel e perfil
src/simulacao/   simulador de partidas entre bots (estatísticas)
src/server/      Express + Socket.IO, salas, persistência do log
public/          cliente web
data/            cenário, cartas e crises em JSON
tools/           simulador em linha de comando, validação de dados
test/            testes espelhando src/ (test/engine/..., test/bots/...)
docs/            livro de regras e notas de design
```

## Comandos

```
npm test                 roda todos os testes
npm run validar-dados    valida os JSON de data/ (marco 3)
npm run simular          roda partidas entre bots (marco 4)
npm start                sobe o servidor (marco 5)
npm run log -- exportar  exporta o log de eventos do Postgres (marco 7)
```

## Convenções

- Interface, textos do jogo e mensagens dos bots em **português do Brasil**. Nomes de variáveis e funções em português, sem acentos (`legitimidade`, `aplicarAuditoria`).
- Papéis: `EXE`, `LEG`, `CTL`, `SOC`, `PAR`. Áreas: `saude`, `educacao`, `mobilidade`.
- Uma regra do livro = uma função nomeada + pelo menos um teste com o código da regra no nome do teste, por exemplo `test('R-7.4 três auditorias ativam pressão de controle', ...)`.
- Funções pequenas; nada de classes gigantes de "Jogo".
- Commits pequenos e descritivos, um marco ou uma regra por vez.

## Fluxo de trabalho

1. Antes de implementar, leia a seção correspondente de `docs/regras-v1.md`.
2. Escreva o teste da regra, depois a implementação.
3. Rode `npm test` e só avance com tudo verde.
4. Se precisar mudar uma regra (bug de design, ambiguidade), proponha a mudança ao autor; aprovada, registre-a no histórico de mudanças do livro (seção 12) no mesmo commit do código.
5. Ao final de cada marco, resuma o que foi feito e o que ficou pendente.

## Marcos

| Marco | Entrega | Critério de pronto |
| --- | --- | --- |
| 1 | Motor: estado inicial, trilhas, recursos, fases F1–F6 em sequência, fim de jogo | Uma partida completa roda em teste com decisões fixas; testes R-2, R-3, R-4, R-9 verdes |
| 2 | Motor: regras de orçamento, execução, controle, crises e pontuação | Testes de R-5 a R-8 e R-10 verdes; mesma semente reproduz a partida |
| 3 | Dados: carregar e validar `data/*.json` | `npm run validar-dados` aponta campos faltando ou inválidos |
| 4 | Bots (dois perfis por papel) e simulador | `npm run simular -- --partidas 1000` gera estatísticas: vitórias por papel, derrotas coletivas, frequência de cada carta e crise |
| 5 | Servidor de salas | Criar sala, entrar por código de 6 letras, jogar solo com bots; estado reconstruído do log após reinício |
| 6 | Interface | Tabuleiro, mão de cartas, painel do professor, Relatório de Mandato; acessível (contraste, teclado, modo daltônico) |
| 6.5 | Versão 1.1 | Alterações aprovadas de `docs/alteracoes-v1.1.md` no livro, no motor, nos dados, nos bots e na interface; simulador rebalanceado; testes verdes |
| 7 | Publicação | Deploy no Render a partir da branch `main` |

## Cuidados com o Render

- No plano gratuito, o serviço hiberna após 15 minutos sem tráfego e o sistema de arquivos é efêmero. Por isso o estado da partida vive no banco (log de eventos), nunca só em memória ou em arquivo local.
- O Postgres gratuito do Render expira 30 dias após a criação; no semestre letivo, usar plano pago ou exportar os dados.

## Dados pessoais

Logs usam identificador anônimo por padrão. Nome de aluno só com consentimento, quando a partida for usada em pesquisa.

## O que não fazer

- Não use `Math.random()`, datas do sistema ou E/S dentro de `src/engine/`.
- Não exponha ao cliente informação que o papel não deveria ver (perfis ocultos, riscos, passivos, `confianca_civica`).
- Não implemente as expansões da versão 2 listadas abaixo antes de o núcleo estar balanceado pelo simulador: diagnóstico do problema (Goldstein); avaliação de impacto (Gertler et al.); cartas de desenho comportamental (Datta e Mullainathan); burocracia representativa (Cabral, Peci e Van Ryzin); reputação dos Parceiros e captura regulatória (Menezes e Peci; Majone; Peci e Santos); doutrinas de reforma; modelo lógico com Célula Vermelha; medir, incorporar, usar; estilo do sistema de desempenho; valência da missão; escada de participação; negociação pública ou reservada; níveis de maturidade; cenários de reforma administrativa (PEC 32) e de deriva iliberal (Bauer, 2025).
- Não use IA generativa para decidir resultados; se um dia for usada, só para texto narrativo.
