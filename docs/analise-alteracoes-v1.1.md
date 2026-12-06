# Análise das alterações v1.1 contra o repositório

Data: 06/12/2026. Compara cada item de `docs/alteracoes-v1.1.md` com o código depois dos marcos 1 a 6. **Nada foi implementado:** cada item espera a aprovação do autor.

## Contexto que muda o plano do pacote

O pacote supõe que A1 a A5 entram antes dos bots (Marco 4). Os marcos 4, 5 e 6 já estão prontos. Por isso, cada regra nova com decisão de jogador mexe em mais lugares do que o pacote prevê:

1. motor (`src/engine/`): regra, estado, visão por papel, menu de ações legais (`acoes.js`);
2. bots (`src/bots/`): os dois perfis do papel precisam saber usar a ação nova e explicá-la;
3. simulador: o balanceamento atual (P11 a P15, referências de pontuação 59/18/12/12/10) precisa ser refeito;
4. interface (`public/js/telas/decisoes.js`, tabuleiro, diário, relatório) e testes de ponta a ponta;
5. catálogo público do servidor e validador de dados.

Partidas já gravadas no banco são refeitas repetindo as decisões guardadas. Uma regra nova muda o resultado dessas partidas ao refazê-las. Como ainda não há partidas reais (Marco 7 não foi publicado), proponho que a v1.1 grave o número da versão das regras no evento `sala_criada`. Assim, uma sala antiga nunca é refeita com regras novas.

## Resumo

| Item | Já existe | Tamanho | Risco | Recomendação |
| --- | --- | --- | --- | --- |
| A8 errata | — | mínimo | nenhum | aprovar já |
| A6 Célula Branca | o livro já diz "Célula Branca" (R-2.3) | mínimo | nenhum | aprovar como ajuste de textos da interface |
| A7 `CLAUDE.md` | — | mínimo | nenhum | aprovar com "Marco 6.5" no lugar de "Marco 3.5" |
| A5 setor do Plano Diretor | — | pequeno | baixo: as 11 cartas já passam nas 3 regras | aprovar; decidir a carta do orçamento participativo |
| A2 atenção pós-crise | — | médio | médio: ±1 de legitimidade por ano mexe na derrota coletiva e na reeleição | aprovar com renumeração e 2 decisões |
| A1 nomeações | favorecimento genérico (R-6.7) | grande | alto: ação nova do EXE, ação nova na F2 (EXE e LEG), auditoria nova | aprovar depois de 5 decisões |
| A3 transparência PTP-FGV | trilha `transp_fato` por deltas | grande | **muito alto**: muda a condição coletiva de vitória, a chance de achado, o alcance das revelações e a pontuação do CTL | discutir antes; há lacunas na tabela de notas |
| A4 avaliar o portal | — | médio | depende de A3; o efeito na legitimidade quase sempre dá zero | só junto com A3, com ajuste da saliência |

Ordem sugerida: A8, A6, A7, A5 (textos e dados), depois A2, A1 e por último A3 com A4. Rodar o simulador depois de cada regra de jogo, como nos P11 a P15.

---

## A1. Nomeações por mérito ou patronagem

**O que já existe.**
- R-6.7 está implementada como um número de favorecimentos, sem alvo (`exe.favorecimentos` em `src/engine/execucao.js`). Cada favorecimento dá +1 de capital político e +1 de `risco_integridade`, e conta como ação (R-4.1).
- O texto "nomeação, contrato ou alocação" só existe no livro.
- Não há cargos no estado.

**O que mudaria.**
- **Livro:** R-6.7 com o texto novo; R-6.10 nova. Também ajustes na R-5.3 (cessão na F2), na R-7.3 (alvo de auditoria "nomeações"), na R-10 (LEG) e na R-4.1 (dizer se nomear conta como ação; proponho que não conte, por ser configuração, como o regime de metas).
- **Motor:**
  - campo `nomeacoes` na decisão do EXE na F3;
  - oferta do bloco operacional na proposta (F2) e aceite na deliberação;
  - multiplicador de eficácia por área;
  - contagem de anos seguidos com mérito;
  - sorteio da revelação (usa `rng.js`);
  - visão por papel (o que CTL e SOC veem);
  - novo alvo de auditoria.
- **Dados:** número de cargos no cenário; parâmetros [cal] em `parametros.js`.
- **Bots:**
  - EXE: resultadista tende à patronagem operacional; prudente, ao mérito;
  - LEG: o fisiológico aceita a cessão;
  - CTL: o rigoroso audita nomeações.

  O pacote fala em LEG "programático", mas os perfis do LEG são `fisiologico` e `fiscalizador`; entendo que o programático é o fiscalizador.
- **Interface:** bloco "Nomeações" no formulário da execução; oferta na proposta; aceite na deliberação; diário; relatório (revela as nomeações no fim).
- **Testes:** os 5 sugeridos e mais os de visão (neblina), bot e ponta a ponta.

**Pontos que precisam de decisão.**
1. **O LEG não tem capital político** (R-4: emendas e CPI). Para onde vai o "+2 de capital político" na cessão? Proposta: o LEG não ganha recurso e só pontua como emenda executada (+2, R-10). O EXE abre mão dos +2 de capital político em troca da aprovação.
2. **Em que ano a patronagem corta a eficácia?** O efeito de valor de um programa entra só no ano seguinte (R-3.5). Proposta: o corte vale para os programas jogados no mesmo ano da nomeação, aplicado quando o efeito entrar.
3. **A meia eficácia se acumula com a R-6.5 e arredonda para baixo.** Como os efeitos das cartas valem de 0 a 3, patronagem com capacidade abaixo de 5 zera quase todos os programas da área (por exemplo, 2 × 0,5 × 0,5 = 0,5, que vira 0). Isso pode ser exatamente a lição, mas o simulador vai mostrar se vira uma armadilha sem saída.
4. **O que a auditoria de "nomeações" encontra?** Patronagem não é ilegal em si. Ela vira achado (pontua para o CTL e abre a responsabilização da R-7.6) ou só revela o número de cargos sem achado (e então conta como auditoria sem achado, −1)?
5. **A revelação por transparência (item 6) quase nunca tem efeito.** Pela R-7.7, o impacto é ⌊3 × Alcance × 0,5 × Expectativa⌋. Com `transp_fato` 6, ele só chega a 1 se a SOC mobilizar e já tiver havido sanção no mandato. Com 7 ou mais, basta ter havido sanção. Sem sanção prévia, o impacto é sempre 0. A Saliência 0,5 [cal] precisa subir, ou a revelação fica só no diário. O pacote já pede para conferir o achado de Batista e Michener antes de fixar o parâmetro; não li o artigo.

**Risco:** alto. São três decisões novas em duas fases, que afetam LEG, CTL e SOC. O balanceamento precisa ser refeito.

---

## A2. Atenção pós-crise

**O que já existe.** Crises, sorteio, prevenção e resposta (R-8.1 a R-8.5). Os IDs das 10 crises e das cartas citadas existem nos dados.

**O que mudaria.**
- **Livro:** regra nova. **O número R-8.5 já está em uso** ("Custos em orçamento depois da execução", proposta P10). A nova seria **R-8.6**. Aproveito para pôr a R-8.4 antes da R-8.5 na seção 8; hoje estão fora de ordem.
- **Dados:** campo `foco_atencao` em `data/crises.json`, validado no carregamento: tipos aceitos, cartas e áreas existentes.
- **Motor:** verificação na apuração (R-9.1) e evento no log. A visão de todos mostra o tema em evidência, que já é público porque a crise é pública.
- **Bots:** o EXE precisa considerar o foco; os dois perfis ganham peso para atendê-lo.
- **Interface:** o Boletim Municipal anuncia o tema; o diário e o relatório mostram se foi atendido.
- **Testes:** os 4 sugeridos e mais validação de dados e bots.

**Pontos que precisam de decisão.**
1. **Crise no ano 4.** A crise sai na F5, depois da execução (F3). Avaliar "as decisões já tomadas no ano" significa julgar o EXE por algo que ele decidiu antes de a crise existir. Proposta: crise no ano 4 não gera efeito de atenção (a eleição já pesa). Outra opção é manter, como está no pacote, e dizer no debriefing que a agenda pune quem não se preparou.
2. **O foco é visto antes da decisão?** Proposta: sim, todos veem o tema no Boletim do ano seguinte, sem o valor (+1/−1), como o pacote propõe.

**Risco:** médio. São ±3 de legitimidade no mandato: a derrota coletiva acontece com legitimidade 0 e a reeleição exige 5. O simulador vai dizer se as referências de pontuação e a taxa de derrota (hoje 7%) continuam boas.

---

## A3. Transparência de fato pela metodologia PTP-FGV

**O que já existe.**
- `transp_fato` é uma trilha visível (`TRILHAS_VISIVEIS`), inicial 2, alterada por deltas:
  - publicação acessível +1 e sobrecarga −1, em `apuracao.js`;
  - carta `mobilidade-onibus-tempo-real` +1;
  - resposta "publicar-tudo" da crise de pedido de acesso +1.
- Ela pesa em:
  - chance de achado da auditoria (R-7.3, `controle.js`);
  - alcance das revelações (R-7.7, `revelacao.js`);
  - pesos de duas crises (`escandalo-contrato`, `pedido-acesso-revela-desperdicio`);
  - condição coletiva de vitória (R-9.5: trilha visível abaixo de 3);
  - pontuação do CTL (ganho no mandato);
  - bots do EXE e da SOC;
  - interface (barra e alerta "abaixo de 3").
- Sete arquivos de teste citam `transp_fato`.

**O que mudaria.**
- **Livro:** R-3.1, R-3.7 nova, R-6.3, R-9.1, R-9.5 (ver abaixo), R-10 e os efeitos de carta e crise sobre `transp_fato`.
- **Dados:** `data/transparencia-ptp.json` novo, validado; AW e Estrutura Organizacional no cenário.
- **Motor:**
  - cálculo anual das notas por item;
  - histórico de publicação por item, para a tempestividade;
  - estimativa ±2 na visão (sorteada com `rng.js` e registrada no log, para manter o determinismo);
  - `transp_fato` fora de `TRILHAS_VISIVEIS`.
- **Bots:** passam a raciocinar com a estimativa.
- **Interface:** a barra vira "estimativa entre X e Y"; o relatório final mostra as notas por item.
- **Testes:** os 5 sugeridos. Os testes atuais que contam com deltas de `transp_fato` serão reescritos.

**Lacunas na tabela de notas.**
1. **Itens sem objeto.** Num ano sem contrato, "todas as cartas de tipo contrato com publicação acessível" é verdade ou não? Num ano sem programas, vale o mesmo para "metade ou mais". Isso decide o valor inicial (abaixo).
2. **Processabilidade e tempestividade de Despesas e Transferências.** "Publicação acessível no item" está definida para programas e contratos. O que é publicar Despesas? Proposta: Despesas fica "publicada" quando há orçamento em transparência, e "acessível" com 2 ou mais. Transferências fica publicada quando o LEG publica as emendas.
3. **Publicar emendas é uma ação nova do LEG** (1 de emenda cada), com formulário e bot. E se não houver emenda no ano, vale o "valor do cenário (50)"?
4. **A resposta "publicar-tudo" da crise** (hoje +1 em `transp_fato`) não tem equivalente no IG. Proposta: conta como publicação acessível em Despesas no ano.
5. **"Acessibilidade do AW −5"** (sobrecarga): o AW é um número único do cenário. Proposta: AW do ano = AW do cenário − 5.

**Valor inicial: confirmei a conta do pacote.**
- Com os padrões (AW 30, Estrutura 50, Transferências 50, demais itens em 10), o IG é 10,6 e `transp_fato` dá 1, não 2.
- Contando "sem contrato" como Licitações 100, o IG sobe para 18,5 e `transp_fato` dá 2, sem mexer no cenário. A lacuna 1 decide isso.
- Pelo caminho que o pacote sugere (ajustar o cenário): AW 44 com Estrutura 50, ou AW 32 com Estrutura 100, dão `transp_fato` 2.

**Teto prático.** Com AW 30 e Estrutura 50, o máximo possível é IG 71 (`transp_fato` 7). Um ano de esforço alto, com metade dos programas acessíveis, 2 em transparência e contratos acessíveis, dá 6. Um esforço médio dá cerca de 3.

**Isso cria o maior risco do pacote:** a R-9.5 exige toda trilha visível em 3 ou mais.
- Como o índice é recalculado todo ano e a tempestividade cai, `transp_fato` só fica em 3 ou mais se o EXE investir em transparência **todo ano**, inclusive no último. Hoje o ganho acumula.
- Se a trilha passar a ser oculta (R-3.1 nova), ela sai da condição "trilha visível" da R-9.5. Ou ela continua contando, e os jogadores perdem por uma trilha que não veem.

**Decisão necessária:**
- (a) tirar `transp_fato` da R-9.5;
- (b) manter, com a estimativa visível como guia;
- (c) usar `transp_direito` no lugar.

Qualquer opção muda a taxa de vitória coletiva (hoje 48,4%) e pede uma nova rodada de calibragem.

**Outros efeitos de cadeia:**
- Com `transp_fato` menor em média, cai a chance de achado (50% + 5% × `transp_fato`) e cai o alcance das revelações. O CTL e a SOC perdem força, e eles foram justamente os papéis rebalanceados em P11 a P15.
- A pontuação do CTL por "ganho de `transp_fato`" passa a premiar algo que o CTL não vê e que pode cair sozinho.

**Neblina:** `transp_fato` exato entraria na lista de informação que nunca vai ao navegador, como já está no `CLAUDE.md` para perfis, riscos, passivos e `confianca_civica`. Seria revelada no Relatório de Mandato.

**Risco:** muito alto. É a mudança mais didática do pacote ("publicar não é publicar bem"), mas mexe nas três tensões ao mesmo tempo. Sugiro aprová-la em duas etapas:
1. **A3a:** calcular o IG e mostrá-lo no relatório e na avaliação do portal, mantendo a trilha atual. Isso não muda o balanceamento.
2. **A3b:** só depois, trocar a trilha pelo IG, com as decisões acima e uma rodada no simulador.

---

## A4. Avaliar o portal

**O que já existe.** Nada; depende do IG de A3 (pelo menos da A3a).

**O que mudaria.**
- **Livro:** R-7.10 nova. A R-4.1 deve dizer se avaliar conta como ação (proponho que sim).
- **Motor:** novo alvo nas ações seladas da F4, para CTL e SOC; visão do avaliador com o IG.
- **Bots, interface e testes:** os 3 sugeridos, mais bots e ponta a ponta.

**Pontos que precisam de decisão.**
1. **A ficha gasta conta como auditoria para a pressão de controle (R-7.4)?** Proposta: não, como o parecer sancionador. Senão, avaliar o portal vira um atalho para paralisar a gestão.
2. **"Pontua como num achado":** para o CTL, achado vale 2 (R-10). A SOC não tem pontuação por achado. Proposta: para a SOC, conta como denúncia comprovada.
3. **O efeito na legitimidade quase sempre dá zero.** A revelação só ocorre se `transp_fato` for no máximo 7 (hiato de 3). Com Saliência 0,4, a fórmula da R-7.7 só chega a 1 com `transp_fato` 6 ou 7, a SOC mobilizando e sanção prévia no mandato. Proposta: Saliência 0,7, igual à de irregularidade. Outra opção é aceitar que o ganho é só informação e pontos.
4. Se CTL e SOC avaliarem no mesmo ano, quem é "o primeiro"? As ações são seladas e simultâneas. Proposta: os dois veem o resultado, só o CTL pontua e a SOC recebe o recurso de volta.

**Risco:** médio, e só junto com A3.

---

## A5. Setor do Plano Diretor nas cartas

**O que já existe.** As cartas têm `tipo` (`contrato`, `direto` ou `coproducao`). Não há `setor` nem `contratado`.

**Conferi as 11 cartas contra as 3 regras propostas com os valores da tabela:** todas passam.
- Os três contratos são OS em serviço não exclusivo, empresa em serviço não exclusivo e empresa em produção para o mercado.
- Nenhuma carta de núcleo estratégico ou de atividade exclusiva é contrato.
- Nenhuma carta que não é contrato tem contratado.

**O que mudaria.**
- **Dados:** dois campos nas 11 cartas.
- **Validador:** `src/dados/validar.js` com as 3 regras e o teste "catálogo atual passa".
- **Catálogo público:** o servidor passa a enviar os dois campos.
- **Interface:** a carta mostra "Setor: serviço não exclusivo · Contratado: OS".
- **Motor:** nenhuma regra de jogo muda. As 3 regras são de integridade dos dados; o motor só confia no validador.

**Pontos que precisam de decisão.**
1. A classificação de `mobilidade-orcamento-participativo` como `nucleo_estrategico` (o pacote já sinaliza).
2. Os textos do `na_vida_real` com Tonelotto et al. e Costa et al. (2021): preciso da redação, ou ao menos das referências completas. Não vou escrever resumo de artigo que não li.

**Risco:** baixo. Não muda resultado de partida nem balanceamento.

---

## A6. Célula Branca

**O que já existe.**
- O livro já chama o árbitro de **Célula Branca** (R-2.3). "Célula de Controle" não aparece em nenhum arquivo do repositório.
- No código, o árbitro é `ARB` (`PARAMETROS.PAPEL_ARBITRO`), não `arbitro`.
- A interface diz "Árbitro" e "você (árbitro)".

**O que mudaria.** Só textos da interface: "Célula Branca (árbitro)" no painel do professor e no diário. Manter o identificador `ARB` evita mexer em eventos já gravados.

**Risco:** nenhum.

---

## A7. Ajustes no `CLAUDE.md`

1. Referência a `docs/alteracoes-v1.1.md`, com a nota de que são propostas: de acordo.
2. "Marco 3.5" não faz mais sentido, porque os bots já existem. Proposta: "**Marco 6.5 — Versão 1.1:** alterações aprovadas, com bots, simulador e interface atualizados e testes verdes". A ordem em relação ao Marco 7 (publicação) é escolha do autor.
3. Lista das expansões da versão 2 em "O que não fazer": de acordo. A lista do livro (escopo, linha 9) também deve ser atualizada, porque o pacote tem itens que o livro não cita, como Goldstein, Gertler e PEC 32.

Se A3b for aprovada, acrescentar `transp_fato` exato à lista do que nunca vai ao navegador.

**Risco:** nenhum.

---

## A8. Errata

- **R-3.6:** conferido. "(R-5.3)" deveria ser **(R-6.3)**, que é a regra da publicação; "(R-7.2)" deveria ser **(R-7.3)**, que é a da auditoria.
- **R-9.1, passo 2:** só muda com A3b.
- **R-10:** a observação do pacote vale para a escala, mas veja a ressalva na A3 sobre o CTL pontuar algo que não vê.
- **Achado meu:** a seção 8 lista a R-8.5 antes da R-8.4. Corrigir a ordem junto com a errata.

**Risco:** nenhum. O motor já segue o sentido correto.

---

## Implementação (06/12/2026)

Aprovadas pelo autor: A8, A6, A7, A5, A2 e A1, implementadas nessa ordem, um commit por item. A3 e A4 foram adiadas pelo autor para uma versão futura (decisão de 06/12/2026).

### Escolhas feitas nos pontos em aberto

Segui as propostas desta análise. Cada escolha fica registrada no histórico do livro (seção 12) e pode ser revista:

- **A5:** os textos de `na_vida_real` que citam Tonelotto e Costa ainda dependem do texto do autor. Os campos `setor` e `contratado` estão nos dados, no validador (R-6.11) e na carta.
- **A2 (R-8.6):** crise no ano 4 não gera efeito de atenção (`ATENCAO_CRISE_NO_ANO_FINAL: false`). O foco `audiencia_acolhida` só pode ser atendido se a SOC convocar audiência. O Boletim anuncia o tema, mas não diz a recompensa.
- **A1 (R-6.10):**
  - A cessão do bloco dá ao `LEG` só o ponto de emenda, sem capital ou outro recurso. O `EXE` não ganha o capital do bloco cedido.
  - O corte de eficácia (×0,5) vale para os programas da área jogados no mesmo ano, multiplicado com a R-6.5.
  - Patronagem achada em auditoria é um achado comum (Saliência 0,5). Auditoria sem patronagem conta como auditoria sem achado.
  - Depois do prêmio do mérito, a contagem recomeça.
  - Nomear e oferecer ou aceitar o bloco não contam como ação (R-4.1).
  - A Saliência 0,5 foi mantida, com impacto quase nulo pela R-7.7, como a análise já apontava.
  - A numeração dos itens da R-6.10 segue a do motor: 1 cargos, 2 técnico, 3 bloco, 4 mérito, 5 cessão, 6 transparência, 7 auditoria, 8 quem vê.

### Simulação depois de A2 e A1 (1000 partidas, semente "sim")

| Indicador | Antes da v1.1 | Depois de A2 | Depois de A2 e A1 |
| --- | ---: | ---: | ---: |
| Derrota coletiva | 7,0% | 5,4% | 6,1% |
| Reeleição (concluídos) | 33,9% | 57,2% | 58,6% |
| Vitória coletiva possível | 48,4% | 50,7% | 60,2% |
| Vitórias EXE / LEG / CTL / SOC / PAR | 62 / 203 / 76 / 205 / 14 | 126 / 234 / 94 / 125 / 15 | 129 / 257 / 76 / 208 / 15 |
| Pontuação média do `LEG` | 58,2 | — | 68,4 |

Como a A1 aparece nas partidas:

- **Patronagem:**
  - O resultadista nomeia por patronagem em média 2,3 cargos por ano; o prudente, nenhum.
  - O prudente ganha o prêmio do mérito 976 vezes em 1000 partidas, perto de uma vez por mandato.
- **Cessão:** o fisiológico aceita o bloco 406 vezes. A pontuação do `LEG` sobe por isso.
- **Detecção:** só 4% das patronagens são descobertas no jogo (81 de 1967 anos com patronagem). As causas:
  - O resultadista põe pouco em transparência, e a revelação pela R-6.10.6 só acontece 16 vezes.
  - O sinal que o CTL rigoroso usa (indicador de área ≤ 3) cai quase sempre sobre o prudente, que não maquia indicadores: 429 auditorias de nomeações contra o prudente e 59 contra o resultadista.

  É um bom tema de debriefing: o gaming esconde a patronagem. Mas a patronagem sai quase de graça.

### Proposta P16 (item 1 aplicado)

**Decisão do autor (06/12/2026):** decidir a P16 só depois da A3 e da A4. Até lá, ficam as referências 59/18/12/12/10 e os bots atuais. Quando a A3 e a A4 forem implementadas, rodar de novo o simulador e reapresentar os itens 1 e 2 abaixo com os números novos.

**Atualização (06/12/2026):** o autor adiou a A3 e a A4 para uma versão futura. A P16 fica pendente junto com elas, e a v1.1 segue com as referências 59/18/12/12/10.

**Decisão final (06/12/2026):** o autor aprovou o item 1 da P16. As referências passam a 65/20/12/12/9, registradas no livro (seção 12). O item 2 (bot do CTL) não foi pedido e não foi aplicado.

1. **Referências de pontuação (R-10).**
   - Reaplicar o método de P11 e P15, que toma o percentil 90 dos pontos brutos dos mandatos concluídos. As referências passam de 59/18/12/12/10 para **65/20/12/12/9** (EXE/LEG/CTL/SOC/PAR).
   - Nas 565 partidas com vitória possível, as vitórias passam de 129/257/76/208/15 para **103/180/88/264/30**. A distribuição fica um pouco mais equilibrada: o desvio entre papéis cai. Mas a SOC passa a liderar, e o EXE prudente quase não vence (9).
2. **Bot do CTL rigoroso (não é regra).** Auditar as nomeações também quando o `risco_integridade` estiver alto. Esse sinal é público e aponta para o resultadista.
3. **Alternativa a esperar:** decidir P16 só depois de A3 e A4, que mexem na transparência de fato e, portanto, na detecção.
