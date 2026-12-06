# Marco 6: interface

Cliente em HTML, CSS e JavaScript sem framework (`public/`), servido pelo próprio servidor.

## Telas

| Rota | Tela |
| --- | --- |
| `#/` | Início: aluno entra com o código; professor cria a sala (humano ou bot com perfil por papel, PAR opcional, opção de arbitrar crises); jogo solo contra bots; retomar salas deste navegador |
| `#/jogo/CODIGO/PAPEL` | Tabuleiro do papel (trilhas, áreas e indicadores, recursos, conjuntura, programas, diário) e painel "Sua vez" com o formulário da etapa |
| `#/professor/CODIGO` | Código grande para projetar, equipes e quem está decidindo, condução (forçar avanço, veto de crise), trilhas públicas e tabela ano a ano |

Ao fim da partida, jogadores e professor recebem o **Relatório de Mandato** (R-9.4):
- resultado e vencedores, com os motivos quando não há vitória coletiva;
- pontuação por papel;
- **indicador observado contra valor real** ano a ano, o que mostra o gaming e o ruído;
- trilhas finais e o que era oculto: perfis das unidades, declarações a maior, gaming, irregularidades, passivos e confiança cívica;
- crises e respostas, programas (previsto, declarado e realizado) e as explicações dos bots.

O relatório é gerado por `src/engine/relatorio.js` e só existe depois do encerramento.

## Formulários de decisão (`public/js/telas/decisoes.js`)

Há um formulário por etapa e papel, montado a partir do menu de ações legais do motor. Cada um começa numa decisão válida (a opção padrão), então "Enviar" sempre funciona. O jogador pode reenviar até todos decidirem.

| Etapa | Formulário |
| --- | --- |
| Proposta (EXE) | Envelopes com botões −/+ e soma ao vivo |
| Proposta (SOC) | Audiência pública |
| Audiência (EXE) | Atender (de qual envelope e quanto) ou ignorar |
| Deliberação (LEG) | Proposta selada visível ao LEG; aprovar, emendas por envelope ou rejeitar |
| Execução (EXE) | **Mão de cartas** (abaixo), regime de metas por área e favorecimentos |
| Execução (SOC, PAR) | Adesões à coprodução; propostas de preço baixo |
| Declaração (EXE) | Entregas por programa, já preenchidas com o realizado |
| Ações (CTL) | Auditorias, com o aviso do limiar de pressão |
| Ações (SOC) | Nada, pedido ou denúncia, por programa |
| Resposta a pedidos, responsabilização (todos), mobilização na crise, resposta à crise, julgamento | Opções descritas com seus efeitos |
| Sorteio (professor árbitro) | Manter a crise sorteada ou vetá-la por outra (R-8.2) |

**Mão de cartas:**
- Mostra o baralho inteiro: custo, vagas, entregas, valor real, risco, efeitos extras, exigência de coprodução e o alerta de incentivo a gaming.
- Cartas que não cabem ficam desativadas com o motivo escrito. A cada escolha, recalcula o que ainda cabe.
- Cada carta escolhida abre suas opções: publicação, envelope de pagamento (cartas transversais) e contratação emergencial.
- Um resumo fixo mostra saldo, vagas e ações.
- As contas ficam em `public/js/regrasCliente.js` (funções puras, testadas no Node). O servidor e o motor continuam sendo a palavra final.

## Acessibilidade

- **Testes automáticos:**
  - nenhuma violação WCAG 2.1 A/AA no axe-core, no início, no jogo e no relatório, nos modos padrão, daltônico, alto contraste e texto maior;
  - uma página de controle com falhas conhecidas confere que o auditor funciona.
- **Preferências** (no topo, guardadas no navegador): **modo daltônico** (paleta azul e laranja, padrão listrado nos alertas), **alto contraste** (preto e branco, bordas fortes) e **texto maior**.
- **Informação nunca só pela cor:**
  - trilhas com valor escrito ("2 de 10"), marca do limiar 3 e etiqueta "⚠ abaixo de 3";
  - medidores com `role="meter"`;
  - fase atual indicada por `aria-current`.
- **Teclado:** só controles nativos (as cartas são caixas de seleção com rótulo) e foco visível de 3 px. Quando chega a vez do jogador, o foco vai para o título "Sua vez". Há link "Pular para o conteúdo". Teste automático: Tab até o botão de envio e Enter.
- **Leitor de tela:** regiões `aria-live` anunciam "Sua vez", decisões enviadas, erros e o fim da partida. Todo campo tem rótulo, e os grupos usam `fieldset` e `legend`.
- **Movimento:** `prefers-reduced-motion` respeitado.

## Segurança e privacidade

- Todo texto entra no DOM como nó de texto (`public/js/dom.js`): sem `innerHTML` com dados.
- O navegador guarda só as credenciais das salas em que entrou.
- Nenhum nome de aluno é pedido; o identificador continua anônimo.

## Testes

- `test/e2e/interface.test.js`, com Playwright e o Chromium do ambiente; fica pulado se o Playwright não existir:
  - partida solo completa pela interface como EXE, LEG, CTL e SOC, até o relatório;
  - mão de cartas;
  - axe nos quatro modos;
  - navegação por teclado;
  - painel do professor com veto de crise;
  - cronômetro e presença: prazo visível, mais 2 minutos, aviso do último minuto, equipe conectada e desconectada, axe com o cronômetro à vista.
- `test/server/cronometro.test.js`, com relógio falso: prazo por etapa, R-8.4 (resposta padrão ao esgotar), ajustes do professor, prazo depois de reinício.
- `test/cliente/tempo.test.js`: contas do cronômetro e situação de conexão.
- `test/cliente/regrasCliente.test.js`: contas da proposta e da mão de cartas.
- `test/engine/relatorio.test.js` e novos casos em `test/server/servico.test.js`: relatório, veto do árbitro, catálogo.

## Decisões tomadas neste marco (para validação do autor)

1. **Relatório revela o oculto.** Ao fim da partida, o relatório mostra a todos o que era oculto: perfis, riscos, passivos, valor real, confiança cívica e as explicações dos bots. A neblina vale durante o jogo; o debriefing precisa do que estava escondido. R-9.4 já prevê revelar riscos e passivos; estendi aos perfis, ao valor real e à confiança cívica.
2. **Veto de crise opcional.** Fica ligado só quando o professor marca "Eu arbitro as crises" ao criar a sala. Sem isso, o sorteio segue sem esperar ninguém.
3. **Cronômetro por etapa** (pedido do autor depois do Marco 6; ver a seção abaixo).

## Cronômetro e presença

**Cronômetro.**
- Ao criar a sala, o professor escolhe o prazo de cada etapa (sem cronômetro, 2, 3, 5, 8, 10 ou 15 minutos) e o prazo da resposta à crise. A resposta à crise vem com 5 minutos, que é o padrão da R-8.4; também pode ficar sem prazo.
- O jogo solo usa o padrão: etapas sem prazo, crise com 5 minutos.
- O prazo só corre quando alguma equipe de alunos precisa decidir. O professor que arbitra a crise não tem prazo.
- Esgotado o prazo, a etapa avança sozinha, como no "Forçar avanço". Quem decidiu fica com a decisão enviada; quem não decidiu fica com a opção padrão do motor. Na crise, a opção padrão é a pior, como manda a R-8.4.
- No painel, o professor pode dar **mais 2 minutos** ou **tirar o prazo da etapa**.
- O servidor conta o tempo, nunca o navegador. Cada evento leva o instante do servidor, e o prazo é refeito do log depois de um reinício. Se o prazo venceu com o servidor fora do ar (hibernação do Render), a etapa avança no primeiro acesso à sala.
- O motor continua sem relógio (regra de ouro 1).

**Acessibilidade do cronômetro:**
- O tempo aparece escrito ("Tempo da etapa: 2:58"), num elemento `role="timer"`, fixo no topo.
- No último minuto, a moldura muda e o texto passa a "⚠ Último minuto da etapa". No modo daltônico e no alto contraste, o aviso ganha também listras e borda dupla.
- O leitor de tela é avisado uma vez no último minuto e uma vez quando o prazo acaba; não há anúncio a cada segundo. Nada pisca.
- WCAG 2.2.1 (tempo ajustável): o aluno não estende o prazo sozinho, mas o professor pode estender ou desligar, e a sala pode ser criada sem cronômetro. Num jogo em sala de aula, o prazo é parte da atividade (exceção de tempo real). A decisão fica registrada aqui para revisão.

**Presença.**
- O jogador vê, abaixo do cabeçalho, quais equipes estão conectadas. O professor vê a mesma informação na coluna "Conexão" da tabela de equipes.
- Os estados são "● conectada", "○ desconectada", "– ainda não entrou" e "⚙ bot": sempre ícone e texto, nunca só cor.
- Duas abas do mesmo papel contam uma vez.
- A presença só fica em memória (não é dado do jogo nem vai para o log) e é recalculada quando os navegadores reconectam.

## Identidade visual e página de apresentação (dezembro de 2026)

Pedido do autor: um visual menos formal, no tom de **jogo de tabuleiro**, e uma página de apresentação antes do lobby.

**Rotas.**

| Rota | Tela |
| --- | --- |
| `#/` | Apresentação |
| `#/como-jogar` | A mesma apresentação, aberta na seção das fases |
| `#/lobby` | Entrar, criar sala, jogar solo, retomar |
| `#/professores` e `#/sobre` | Páginas de texto |
| `#/jogo/...` e `#/professor/...` | Sem mudança |

O cabeçalho tem navegação, com `aria-current="page"` na página atual.

**Arquivos.**
- `public/js/conteudo.js`: textos da apresentação e das páginas. Só dados, testados contra `textos.js`, os parâmetros e o livro em `test/cliente/conteudo.test.js`.
- `public/js/telas/apresentacao.js`, `professores.js` e `sobre.js`.
- `public/img/icones.svg`: sprite de ícones originais. Ele é usado pelo helper `icone()` de `dom.js`, que cria o SVG sem `innerHTML` e com `aria-hidden`.
- `public/img/porto-esperanca.svg`: ilustração original e decorativa. É escondida no alto contraste.
- `public/fontes/`: as fontes livres (OFL), servidas pelo próprio site, com as licenças. Atkinson Hyperlegible no corpo, desenhada para baixa visão; Bitter nos títulos.

**Paleta "Porto Esperança".**
- Areia, creme, azul-mar e terracota.
- Uma cor por área e por papel, aplicada por `data-area` e `data-papel`.
- Todo par de texto tem contraste ≥ 4,5:1, conferido com script.
- O modo daltônico remapeia áreas e papéis para a paleta Okabe-Ito. O alto contraste continua preto e branco.
- Área e papel aparecem sempre com ícone e nome.

**Catálogo.** `catalogo().cenario` passa a trazer `descricao` e as trilhas iniciais que todos veem, sem valor real, risco de integridade, confiança cívica ou passivos. Um teste em `servico.test.js` garante isso.

**Testes.**
- O axe audita a apresentação, Professores, Sobre, o lobby, o jogo e o relatório nos quatro modos.
- Um e2e novo percorre a apresentação, o botão "Jogar agora" (só com teclado), a navegação e "Como jogar".

## Leituras de referência (dezembro de 2026)

Cada decisão, ação, carta e crise mostra um botão com o ícone de uma estante de livros. O objetivo é ligar a prática do jogo às leituras das disciplinas.

- **Passar o mouse:** mostra os créditos curtos, por exemplo "Bevan e Hood (2006); Hamblin (2008)".
- **Clicar, ou Enter/Espaço:** abre um painel com:
  - as citações completas (ABNT);
  - a regra de onde cada obra vem;
  - a marca "citação a conferir", quando for o caso;
  - um link para a página **Leituras** (`#/leituras` ou `#/leituras/ID-DA-OBRA`).

  O painel fecha com Esc, com "Fechar" ou com um clique fora, e o foco volta ao botão (WCAG 1.4.13).

**Dados:** ficam em `data/referencias.json`.
- `obras`: id, crédito curto, citação, tensão e `a_conferir`.
- `regras`: transcrição das linhas *Base* do livro de regras, que continua sendo a fonte da verdade. O teste `test/dados/referencias.test.js` confere que o mapa segue o livro.
- Cartas e crises têm o campo `referencias`.
- O validador (`npm run validar-dados`) recusa ids inexistentes e tensões inválidas.
- O catálogo público do servidor expõe as leituras. Não há neblina: é a bibliografia impressa no manual.

**Onde o botão aparece:**
- **Formulários:** a linha "Leituras de referência para esta decisão", em toda etapa, com as regras daquela escolha (mapa `LEITURAS_DAS_ETAPAS` em `decisoes.js`).
- **Cartas:** as obras próprias, mais as da R-6.11 (setor e forma de contratação) e, na coprodução, as da R-6.8.
- **Escolhas do Executivo:** publicação (R-6.3), contratação emergencial (R-6.6), regime de metas (R-6.4 e R-3.4), nomeações (R-6.10) e favorecimento (R-6.7).
- **Crises:** as obras da crise, mais as da R-8.6.
- **Tabuleiro:** trilhas (R-3.1, R-9.5, R-9.3) e áreas (R-3.3, R-3.4, R-3.5, R-6.4).
- **Apresentação:** as três tensões.

**Página Leituras:** agrupa as obras pelas três tensões e por "Governança, valor público e desenho do jogo". Cada obra mostra em quais regras, cartas e crises aparece.

**Pendência do autor:** conferir as citações marcadas `a_conferir: true`, sobretudo as quatro sem título conhecido: Batista e Michener, McIntosh (2016), Michener e Gaetani (2022), Brasil e Jones.
