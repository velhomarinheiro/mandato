# Marco 2: decisões de implementação e pontos para o autor

Status: implementado em 05/12/2026. As decisões P7 a P10 foram aprovadas e estão no livro (seção 12). As **interpretações** I-1 a I-25 abaixo preenchem silêncios do livro e foram **confirmadas pelo autor em 05/12/2026**.

## 1. Estrutura: fases e etapas

Cada fase tem uma ou mais etapas. Em cada etapa, alguns papéis decidem ao mesmo tempo (decisão selada) e o motor resolve tudo junto. A função central é `resolverEtapa(estado, dados, decisoes)`; `avancarFase` resolve a fase inteira.

| Fase | Etapas (entre colchetes: só quando necessárias) | Quem decide |
| --- | --- | --- |
| F1 | conjuntura | ninguém (renova recursos, aplica pendências, publica o Boletim) |
| F2 | proposta → [audiência] → deliberação | EXE + SOC → EXE → LEG |
| F3 | execução | EXE + SOC + PAR |
| F4 | declaração → ações → [resposta aos pedidos] → [responsabilização] | EXE → CTL + SOC → EXE → EXE + CTL + LEG + SOC |
| F5 | (sorteio ao entrar) sorteio → resposta | árbitro + SOC → papel atingido |
| F6 | (apuração R-9.1 ao entrar) julgamento | LEG |

**Decisões padrão** (papel que não decide, ou prazo esgotado): EXE divide o orçamento igualmente entre as áreas e não joga cartas; ignora a audiência; declara o realizado; recusa pedidos de acesso; perde legitimidade diante de informação clara. LEG aprova orçamento e contas. CTL e SOC não agem. Na crise, vale a pior opção (R-8.4).

## 2. Interpretações (confirmadas)

**Orçamento (R-5)**
- I-1. A proposta tem seis envelopes (`saude`, `educacao`, `mobilidade`, `transparencia`, `medicao`, `reserva`) e deve somar exatamente o orçamento do ano.
- I-2. A proposta é visível ao LEG (que precisa dela para deliberar) e ao EXE; para CTL, SOC e PAR fica selada até a deliberação.
- I-3. A SOC convoca a audiência ao mesmo tempo em que o EXE entrega a proposta, sem vê-la; o EXE decide remanejar ou ignorar numa etapa seguinte.
- I-4. Emendas: o LEG escolhe de quais envelopes corta. Cada emenda de um orçamento aprovado conta como "executada" (R-10).
- I-5. Rejeição: 70% do total, arredondado para baixo, distribuído pelos envelopes pelo método dos maiores restos.
- I-6. A reserva aprovada vai para a reserva fiscal do EXE (que acumula); os demais envelopes não gastos se perdem no fim do ano.

**Execução (R-6)**
- I-7. Carta de área é paga pelo envelope da área; carta transversal, por um envelope de área escolhido pelo EXE; publicação acessível, pelo envelope de transparência.
- I-8. **Risco da carta**: o livro não diz como o risco vira irregularidade. Implementei: na execução, chance de irregularidade oculta = risco × 20% **[cal]** (risco limitado a 0–3). A auditoria pode achá-la. Se ficar oculta até o fim, aparece só no Relatório de Mandato, sem penalidade, porque R-9.4 não a lista.
- I-9. O "detalhe" de um programa (R-3.6) é: custo real, risco, entregas realizadas e preço. A irregularidade em si não aparece no detalhe. Com o detalhe, a SOC consegue comparar entregas declaradas e realizadas.
- I-10. Efeitos extras das cartas (`legitimidade`, `transp_fato`, `risco_integridade`) entram na apuração do próprio ano, e só se a carta for efetiva (coprodução exige adesão).
- I-11. O regime de metas é público, vale até ser mudado e gera seu efeito de valor no ano seguinte, a cada ano em que estiver ativo.
- I-12. A eficácia (R-6.5) usa a capacidade do momento da execução.
- I-13. Programas do ano 4 geram entregas, mas seu efeito de valor nunca entra (cairia no ano 5). É coerente com R-3.5 e talvez seja até didático.
- I-14. A SOC declara a lista de cartas de coprodução às quais adere; paga 1 de mobilização só pelas que o EXE de fato jogou.
- I-15. PAR: cada proposta de preço baixo gasta 1 das 2 propostas do ano; contratos sem proposta saem a preço normal. O PAR pontua por todo contrato executado com o papel em jogo que não for sancionado.

**Controle (R-7)**
- I-16. Auditorias alcançam só programas e riscos do ano corrente. Um achado detecta tudo o que houver no alvo; há um único sorteio por alvo.
- I-17. Denúncia é "comprovada" se houver risco oculto no programa, com a mesma chance da auditoria (R-7.3). Denúncia improcedente não tem efeito além do custo.
- I-18. Saliência por tipo de achado **[cal]**: declaração a maior 0,6; gaming 0,5; irregularidade 0,7; passivo 0,5.
- I-19. Responder a pedido de acesso "custa 1 de capacidade no ano seguinte": interpretei como 1 vaga a menos no limite de programas (mínimo 1), coerente com P9.
- I-20. R-7.7: a expectativa de sanção usada é a do mandato antes das revelações do ano. A mobilização da SOC para ampliar o alcance é decidida na etapa de responsabilização. Se CTL e LEG sancionarem o mesmo achado, a legitimidade cai 1 vez só e os dois pontuam.
- I-21. R-7.8: fora da resignação, revelações não dão mobilização extra à SOC. A devolução de confiança por sanção vale sempre.

**Crises, apuração e pontuação**
- I-22. Prevenção por carta vale se a carta foi jogada em qualquer ano até o atual; a prevenção por reserva não consome a reserva.
- I-23. A SOC pode mobilizar (1) para ampliar o alcance de uma crise com revelação.
- I-24. R-9.2: aprovar com achado (sancionado ou não) e rejeitar com achado não sancionado são incoerentes.
- I-25. R-10: pontos brutos por evento e referência de normalização estão em `parametros.js` **[cal]**. Vence o papel de maior pontuação normalizada, se R-9.5 permitir. Em derrota coletiva, a pontuação é calculada só para o debriefing.

## 3. Achados de balanceamento (para o Marco 4)

Sondagem com 1.000 partidas (`scratchpad`, não versionada):

| Política | Fim do mandato | Derrota coletiva | Derrota por fiscal | Derrota no ano 1 |
| --- | --- | --- | --- | --- |
| Decisões padrão | 24% | 76% | 64% | 13% |
| Roteiro de teste | 25% | 75% | 75% | 27% |

- **A Saúde Fiscal só cai.** Nenhuma regra do núcleo a faz subir, salvo algumas respostas a crises. Ela começa em 4, e os dois passivos ocultos somam em média 4. Basta revelar os passivos (crise fiscal, auditoria das contas ou fim do mandato, R-9.4) para chegar a 0.
- A crise fiscal no ano 1 encerra a partida em cerca de 2/3 dos casos em que é sorteada.
- **R-6.3:** a sobrecarga de mais de 4 publicações básicas por ano é inalcançável, porque o EXE joga no máximo 3 cartas (R-4.1).
- **R-7.7:** com a transparência inicial (2) e a expectativa 0,2, quase toda revelação tem impacto 0. O efeito só aparece com transparência alta e histórico de sanção.

## 4. Calibragem fiscal adotada

O autor escolheu duas soluções: Saúde Fiscal inicial maior e recuperação fiscal pela reserva ou pelo orçamento não gasto (nova R-9.6). O experimento `node tools/experimento-fiscal.js 1000` comparou 4 valores iniciais × 5 variantes de recuperação × 2 políticas (1.000 partidas por linha). Extrato com o roteiro fixo dos testes, a política que joga cartas, audita e poupa um pouco:

| Fiscal inicial | Recuperação | Fim do mandato | Derrota (fiscal) | Derrota no ano 1 | Reeleição | Vitória coletiva possível | Fiscal final médio |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 4 | nenhuma (Marco 2) | 23% | 76% | 29% | 8% | 12% | 2,9 |
| 4 | reserva + sobras, ÷2 | 62% | 36% | 29% | 21% | 53% | 8,9 |
| 5 | reserva + sobras, ÷2 | 75% | 25% | 9% | 43% | 68% | 8,3 |
| 6 | nenhuma | 71% | 29% | 3% | 49% | 49% | 3,5 |
| 6 | só sobras, ÷2 | 88% | 12% | 3% | 61% | 83% | 8,2 |
| **6** | **reserva + sobras, ÷3** | **88%** | **12%** | **3%** | **61%** | **83%** | **7,4** |
| 6 | reserva + sobras, ÷2 | 96% | 4% | 3% | 67% | 92% | 9,4 |
| 7 | reserva + sobras, ÷2 | 100% | 0% | 0% | 72% | 96% | 9,7 |

**Adotado: fiscal inicial 6, recuperação por reserva e sobras, +1 a cada 3.** Motivos:
- A derrota coletiva continua possível (12%, toda por fiscal) sem dominar o jogo. A morte súbita no ano 1 cai de 29% para 3%.
- A Saúde Fiscal final média (7,4) não satura. Com ÷2 ela vai a 9,4–9,7, e a trilha deixa de criar tensão.
- Com as decisões padrão (o EXE não joga cartas e poupa tudo), a partida chega ao fim em 74% dos casos, mas a vitória coletiva é impossível em 100%: o valor real fica parado (3,7 de média) e R-9.5 barra a vitória. **Governar passivamente nunca vence**, o que preserva a tensão entre gastar e poupar.

Observações:
- "Só reserva" (÷2) não teve efeito nas duas políticas: o roteiro deposita 1 por ano, e as decisões padrão não depositam nada. Com bots que poupem mais, o efeito vai aparecer. Por isso a regra adotada soma reserva e sobras.
- O roteiro não é um bot. A calibragem deve ser refeita com os bots do Marco 4 (`npm run simular`).
- Os testes de regra que navegam até uma etapa fixam fiscal 4 (`FISCAL_TESTE` em `test/helpers/fixtures.js`), para que recalibrar o cenário não quebre testes que não tratam de calibragem.
