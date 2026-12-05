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

## 2. Resultado de referência (`npm run simular -- --partidas 1000`, semente "sim", com PAR)

| Indicador | Valor |
| --- | ---: |
| Mandato concluído | 90,8% |
| Derrota coletiva | 9,2% (legitimidade 6,0%; fiscal 3,2%; 5,2% no ano 4) |
| Reeleição (sobre concluídos) | 63,5% |
| Vitória coletiva possível (sobre concluídos) | 43,2% |
| Sem vitória por desequilíbrio (R-9.5) | 43,4% dos concluídos |
| Sem vitória por transparência de fato < 3 | 26,4% dos concluídos |

| Papel | Vitórias | Pontuação média | Pontos brutos: média / p90 |
| --- | ---: | ---: | ---: |
| EXE | 23,1% | 76 | 47 / 62 |
| LEG | 16,2% | 53 | 17 / 29 |
| CTL | 0% | 20 | 6 / 11 |
| SOC | 0% | 24 | 8 / 12 |
| PAR | 0% | 25 | 4 / 10 |

Cartas: 6,4 programas por partida. Três cartas nunca são escolhidas: Ampliação das equipes de Saúde da Família, Bônus por desempenho das escolas e Informação de ônibus em tempo real. Crises: a crise fiscal é a mais frequente (17%); todas as dez ocorrem.

A calibração fiscal do Marco 2 se confirma com bots: 9% de derrota coletiva, contra 12% com o roteiro.

## 3. Achados e propostas para o autor (não aplicadas)

**A1. Só EXE e LEG vencem.** As referências de normalização (R-10, `REFERENCIA_PONTUACAO` = 60/30/30/30/16) são altas demais para CTL, SOC e PAR: a pontuação bruta desses papéis raramente passa de um terço da referência. O LEG fisiológico vence em 32% das partidas só com emendas.
- *Proposta P11:* referência no percentil 90 observado: EXE 62, LEG 29, CTL 11, SOC 12, PAR 10. Teste fora do repositório, nas 392 partidas com vitória possível: EXE 71, LEG 108, CTL 104, SOC 130, PAR 12 (empates contam para todos). As vitórias ficam distribuídas, e o PAR continua raro.
- *Alternativa:* subir os pontos por ação de CTL e SOC em vez de mexer nas referências.

**A2. O resultadista pontua mais e vence menos.** O EXE resultadista faz 91 pontos em média, contra 61 do prudente, mas vence em 11% das partidas, contra 35%. A diferença vem do desequilíbrio e da transparência de fato baixa que ele provoca, que impedem a vitória coletiva (R-9.5). É a tensão "medir sem induzir gaming" funcionando. Não há proposta: o achado serve de exemplo para o debriefing.

**A3. Cartas dominadas.**
- Equipes de Saúde da Família custa 3 de orçamento e 2 vagas para 2 entregas; o contrato com OS dá 3 entregas com 1 vaga.
- Bônus por desempenho e ônibus em tempo real perdem para o reforço escolar e o orçamento participativo, que custam o mesmo e entregam igual ou mais.
- *Proposta P12:* reduzir para 1 vaga o custo das equipes de Saúde da Família, ou dar-lhes +1 de capacidade. Dar ao bônus por desempenho 3 entregas, mais risco de gaming sob ranking, para que vire uma tentação real. Dar ao ônibus em tempo real +1 de transparência de fato.

**A4. Ainda inalcançáveis.** A sobrecarga de publicação (R-6.3, mais de 4 publicações) continua sem ocorrer; os bots executam no máximo 3 programas por ano.

## 4. Pendências

- Decidir P11 e P12; aprovados, registrar na seção 12 do livro e rodar de novo o simulador.
- Os bots são heurísticas simples. Se a calibração depender deles, vale acrescentar um terceiro perfil "aleatório legal" para medir a robustez (fica para depois do balanceamento).
