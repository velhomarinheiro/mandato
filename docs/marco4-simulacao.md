# Marco 4: bots, simulador e achados de balanceamento

## 1. O que foi feito

- **Menu de ações legais (`src/engine/acoes.js`, R-11.1).** `acoesLegais(visao, dados)` recebe só a visão do papel e devolve o que ele pode fazer na etapa atual (cartas que cabem no saldo e nas vagas, alvos de auditoria, opções de deliberação, respostas de crise etc.), ou `null` se o papel não decide agora.
- **Explicações no log (R-11.3).** `resolverEtapa(estado, dados, decisoes, explicacoes)` registra um evento `explicacao_bot` por decisão de bot, visível só ao próprio papel, e guarda as frases em `etapa_resolvida`, de modo que a reconstrução pelo log as refaz.
- **Bots (`src/bots/`, R-11.2 e R-11.4).** Dois perfis por papel. Cada bot recebe a visão do papel (sem log) e o menu, e devolve `{ decisao, explicacao }`.

| Papel | Perfil | Comportamento |
| --- | --- | --- |
| EXE | resultadista | Todo o orçamento nas áreas; cartas com mais entregas; ranking público; contratação emergencial; favorecimento quando falta capital; infla 1 entrega onde ninguém vê o detalhe; responde pedidos só com transparência de direito alta. |
| EXE | prudente | Medição, transparência e reserva; cartas de mais valor e menos risco; programa de integridade uma vez; publicação acessível; metas internas; declaração honesta; atende audiências e pedidos. |
| LEG | fisiologico | Usa todas as emendas, cortando os maiores envelopes; nunca abre CPI; aprova as contas sempre. |
| LEG | fiscalizador | Aprova sem emendas, mas rejeita proposta sem reserva com fiscal ≤ 3; CPI na revelação mais grave; rejeita contas se houve achado. |
| CTL | rigoroso | Usa todas as fichas em auditorias (arrisca a pressão de controle); parecer sancionador em tudo o que encontra. |
| CTL | orientador | Audita 1 ou 2 alvos, sempre abaixo do limiar de pressão; parecer só nos achados graves (saliência ≥ 0,7). |
| SOC | combativa | Audiência com mobilização ≥ 4; adere a no máximo 1 coprodução; pede acesso e denuncia programas opacos de risco; mobiliza em todas as revelações e crises. |
| SOC | colaborativa | Audiência com mobilização ≥ 3; adere a todas as coproduções possíveis; denuncia só fraude visível; mobiliza só nas revelações muito salientes. |
| PAR | oportunista | Preço baixo em todos os contratos que puder. |
| PAR | confiavel | Preço normal. |

- **Simulador (`src/simulacao/simulador.js`) e CLI (`tools/simular.js`).** `npm run simular -- --partidas 1000` joga as partidas em rodízio pelas 32 combinações de perfis (16 com `--sem-par`) e imprime o relatório em Markdown. Opções: `--semente`, `--sem-par`, `--perfis EXE=prudente,LEG=fisiologico,...`, `--json`, `--pasta`, `--cenario`.

## 2. Resultado antes das mudanças (`npm run simular -- --partidas 1000`, semente "sim", com PAR)

| Indicador | Valor |
| --- | ---: |
| Mandato concluído | 90,8% |
| Derrota coletiva | 9,2% |
| Vitória coletiva possível (sobre concluídos) | 43,2% |
| Vitórias EXE / LEG / CTL / SOC / PAR | 23,1% / 16,2% / 0% / 0% / 0% |
| Cartas nunca escolhidas | equipes de Saúde da Família, bônus por desempenho, ônibus em tempo real |

## 3. Mudanças aprovadas pelo autor (P11 e P12) e ajustes nos bots

- **P11 (R-10):** referências de normalização passam a 62/29/11/12/10 (EXE/LEG/CTL/SOC/PAR), o percentil 90 dos pontos brutos observados.
- **P12 (R-3.4 e cartas):** novo campo de carta `incentivo_gaming`, que soma ao bônus de gaming da área (exceto perfil santo, teto +2). Bônus por desempenho: 3 entregas e `incentivo_gaming` 1. Equipes de Saúde da Família: 1 vaga.
  - O ônibus em tempo real já dava +1 de transparência de fato; a proposta de dar-lhe esse efeito partia de um diagnóstico errado. A carta não foi alterada: quem a ignorava era o bot, que não pesava `efeitos_extras`.
- **Bots:** o menu da execução passou a informar `efeitosExtras` e `incentivoGaming`.
  - O EXE prudente valoriza transparência de fato e evita incentivo forte; o resultadista é atraído por ele.
  - Entre cartas a até 1,5 ponto da melhor, o EXE sorteia uma com um gerador semeado só pela visão do papel (`rngDaVisao`). Sem isso, o desempate pela ordem do catálogo decidia sozinho quais cartas existiam no jogo.

## 4. Resultado depois das mudanças (mesma configuração)

| Indicador | Valor |
| --- | ---: |
| Mandato concluído | 90,2% |
| Derrota coletiva | 9,8% (legitimidade 7,1%; fiscal 2,7%; 6,3% no ano 4) |
| Reeleição (sobre concluídos) | 58,4% |
| Vitória coletiva possível (sobre concluídos) | 51,1% |
| Sem vitória por desequilíbrio (R-9.5) | 42,0% dos concluídos |
| Sem vitória por transparência de fato < 3 | 16,7% dos concluídos |

| Papel | Vitórias | Pontuação média | Melhor perfil |
| --- | ---: | ---: | --- |
| EXE | 11,7% | 74 | resultadista 15,8% (prudente 7,6%) |
| LEG | 13,5% | 55 | fisiológico 27,0% (fiscalizador 0%) |
| CTL | 10,8% | 54 | rigoroso 15,2% (orientador 6,4%) |
| SOC | 11,8% | 54 | colaborativa 15,5% (combativa 8,1%) |
| PAR | 0,4% | 22 | confiável 0,8% (oportunista 0%) |

Todas as onze cartas são jogadas. A mais frequente é o plano de contingência, com 1,22 por partida; a menos frequente são as equipes de Saúde da Família, com 0,10. Todas as dez crises ocorrem; a crise fiscal é a mais comum (16,5%).

## 5. Achados pendentes (novas propostas, não aplicadas)

**A5. O LEG fiscalizador nunca vence; o fisiológico vence 27%.** As emendas valem 2 pontos cada e são garantidas; os pontos do fiscalizador dependem de achados alheios (CPI com achado, julgamento coerente). A tensão "controlar sem paralisar" pede que o fiscalizador também tenha chance. *Proposta P13:* julgamento coerente passa a valer 3 e CPI com achado 4; ou a emenda cobra 1 de legitimidade do LEG por ano (custo político visível).

**A6. O PAR quase nunca vence (0,4%).** Contrato sem sanção vale 2. Com no máximo 1 ou 2 contratos por ano, a referência de 10 limita a pontuação ao teto de 100 só em mandatos com 5 contratos limpos. *Proposta P14:* baixar a referência do PAR para 8, ou pontuar +1 por contrato executado com preço baixo e não sancionado (o risco do oportunista passa a compensar).

**A7. O resultadista vence o dobro do prudente.** Com a nova referência, os 87 pontos médios do resultadista superam com folga os 60 do prudente, quando há vitória possível. Mesmo assim, ele derruba a vitória coletiva com mais frequência. Pode ser uma boa discussão para o debriefing ("o gestor que maquia vence quando ninguém olha"), ou sinal de que a declaração a maior precisa custar mais. Sem proposta por ora.

**A8. A sobrecarga de publicação (R-6.3, mais de 4 publicações) continua inalcançável:** os bots executam no máximo 3 programas por ano.
