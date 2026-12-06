# MANDATO — Livro de regras, versão 1 (rascunho)

Este livro é a fonte da verdade do motor de regras. Cada regra tem um código (R-x.y). O código implementa cada regra numa função identificável e a cobre com pelo menos um teste que cita o código no nome (ex.: `R-6.3 auditoria sem achado aumenta a pressão de controle`).

Números marcados com **[cal]** são parâmetros iniciais de calibragem. Eles ficam em `data/cenarios/*.json` ou em `src/engine/parametros.js`, nunca espalhados pelo código, e serão ajustados nas simulações entre bots e nos testes com alunos.

A linha **Base** de cada seção indica de onde vem a regra: bibliografia das disciplinas (pasta `bibliografia/` do projeto no Claude) ou referência de design de jogos.

Escopo: este livro cobre o **núcleo da versão 1**. As expansões da versão 2 (diagnóstico do problema, avaliação de impacto, cartas de desenho comportamental, burocracia representativa, reputação dos Parceiros e captura regulatória, doutrinas de reforma, modelo lógico com Célula Vermelha, medir/incorporar/usar, estilo do sistema, valência da missão, escada de participação, negociação pública ou reservada, níveis de maturidade, cenários de reforma administrativa e de deriva iliberal) ficam fora até o núcleo estar balanceado. A lista com as referências está no `CLAUDE.md`.

---

## 1. Visão rápida

Equipes governam o município fictício de Porto Esperança durante um mandato de quatro anos. Cada ano é uma rodada de seis fases. O Executivo executa programas; o Legislativo aprova o orçamento e julga as contas; o Controle audita; a Sociedade Civil fiscaliza e coproduz; os Parceiros, opcionais, executam contratos. O valor real que as políticas geram fica oculto: todos veem indicadores com ruído e atraso. Uma crise do catálogo público é sorteada a cada ano. Ao fim do quarto ano, há eleição e debriefing.

---

## 2. Preparação

**R-2.1 Duração.** A partida tem 4 rodadas (anos). Cada rodada tem as fases F1 a F6, nesta ordem.

**R-2.2 Semente.** Toda partida tem uma semente aleatória registrada no início. Todo sorteio do motor usa o gerador com semente (`src/engine/rng.js`). A mesma semente com as mesmas decisões reproduz exatamente a mesma partida.

**R-2.3 Papéis.** Os papéis são `EXE` (Executivo), `LEG` (Legislativo), `CTL` (Controle), `SOC` (Sociedade Civil) e, opcionalmente, `PAR` (Parceiros). Cada papel é controlado por humanos ou por um bot. O árbitro (Célula Branca) é o professor ou o Diretor automático.

**R-2.4 Áreas.** As áreas de política são `saude`, `educacao` e `mobilidade`.

**R-2.5 Estado inicial.** O cenário define os valores iniciais das trilhas (R-3.1), os recursos de cada papel (R-4) e o perfil oculto de cada área (R-2.6). Valores do cenário padrão em `data/cenarios/porto-esperanca.json`.

**R-2.6 Perfil oculto das unidades prestadoras.** No início, o motor sorteia para cada área um perfil oculto de unidade prestadora, com estas chances **[cal]**: `santo` 20%, `honesto` 40%, `gamer_reativo` 30%, `maniaco_racional` 10%. Nenhum papel vê o perfil. *Base: Bevan e Hood (2006).*

**R-2.7 Passivos ocultos.** O cenário define passivos fora do orçamento (padrão: 2 **[cal]**), cada um com valor de 1 a 3 pontos de Saúde Fiscal. Ficam ocultos até uma crise ou auditoria os revelar. *Base: Kopits e Craig (1998); IMF (2012).*

---

## 3. Trilhas e informação

**R-3.1 Trilhas comuns.** Todas vão de 0 a 10.

| Código | Trilha | Visível? |
| --- | --- | --- |
| `valor.saude`, `valor.educacao`, `valor.mobilidade` | Valor público real por área | Não: só por indicadores (R-3.3) |
| `legitimidade` | Legitimidade do governo | Sim |
| `capacidade` | Capacidade administrativa | Sim |
| `fiscal` | Saúde Fiscal | Sim (sem os passivos ocultos) |
| `transp_direito` | Transparência de direito (o que a lei e o portal prometem) | Sim |
| `transp_fato` | Transparência de fato (o que está visível e compreensível) | Sim |
| `risco_integridade` | Risco de Integridade | Só para `CTL` e o árbitro |

*Base: Moore (1995) para valor, legitimidade e capacidade; Heald (2006) e Mungiu-Pippidi (2023) para os dois medidores de transparência; Rothstein (2012) para integridade.*

**R-3.2 Parâmetro oculto da Sociedade Civil.** `confianca_civica`, de 0 a 10 (inicial 5 **[cal]**). Só o árbitro vê. *Base: Bauhr e Grimes (2013).*

**R-3.3 Indicadores com ruído.** O valor observado de cada área é `valor real + ruído`, arredondado e limitado a 0–10. O ruído é sorteado de −M a +M, onde M é a margem de erro. M = 2 por padrão e cai para 1 se o Executivo investir em medição no ano (R-5.2). *Base: Kaufmann e Kraay (2008); Hatry (1980).*

**R-3.4 Gaming nos indicadores.** Se a área tiver regime de metas com punição ou ranking público (R-6.4) e perfil `gamer_reativo` ou `maniaco_racional`, o indicador observado recebe +1 ou +2, respectivamente, sem mudança no valor real. Cartas de incentivo forte (campo `incentivo_gaming`, como o bônus por desempenho) somam seu valor ao bônus da área no ano em que são executadas, para qualquer perfil exceto `santo`, até o máximo de +2 **[cal]**: sob ranking, até a unidade `honesto` maquia o indicador. *Base: Bevan e Hood (2006); Hamblin (2008).*

**R-3.5 Atraso entre produto e resultado.** Entregas (produtos) contam no ano em que são executadas. O efeito no valor real (resultado) entra só na apuração do ano seguinte. *Base: Bouckaert e Halligan (2008), os "Grand Canyons".*

**R-3.6 Neblina por papel.** Cada papel vê o estado público, seus próprios recursos e o que suas ações revelaram. O detalhe da execução de cada programa (custo real, riscos) só fica visível para `CTL` e `SOC` quando o programa foi publicado em formato acessível (R-6.3) ou auditado (R-7.3).

---

## 4. Recursos por papel e por ano

Os recursos se renovam no início de cada ano (F1). Sobras não acumulam, exceto o orçamento posto em reserva.

| Papel | Recurso | Quantidade anual **[cal]** |
| --- | --- | --- |
| `EXE` | Orçamento | 10 + (`fiscal` − 5), mínimo 4 |
| `EXE` | Limite de programas simultâneos | ⌊`capacidade` ÷ 2⌋, mínimo 1 |
| `EXE` | Capital político | 3 |
| `LEG` | Emendas | 3 |
| `LEG` | CPI | 1 por mandato |
| `CTL` | Fichas de auditoria | 3 |
| `SOC` | Mobilização | 3 + ⌊`confianca_civica` ÷ 4⌋ |
| `PAR` | Propostas | 2 |

**R-4.1 Pontos de ação.** Cada papel tem no máximo 3 ações por fase em que age. Conta como ação a jogada que gasta um recurso ou produz um efeito próprio: jogar carta, contratação emergencial, favorecimento, auditoria (inclusive de nomeações), parecer sancionador, pedido de acesso, denúncia, audiência, adesão à coprodução, mobilização e proposta do `PAR`. Não contam as configurações (distribuição do orçamento, regime de metas, nomeações, oferta e aceite do bloco operacional, nível de publicação, plano e declaração de entregas) nem as respostas obrigatórias (a pedidos de acesso, a informações claras, a crises). *Base: Grindle (2004), governança "boa o suficiente": não dá para fazer tudo.*

---

## 5. F1 Conjuntura e F2 Orçamento

**R-5.1 Conjuntura.** O árbitro revela as cartas de Cenário do ano e publica o Boletim Municipal. O Boletim traz um sinal de alerta: com 70% de chance **[cal]** aponta a crise de maior peso no momento (R-8.2); com 30%, aponta uma crise ao acaso do catálogo (falso alarme). O sinal nunca diz o ano nem confirma a crise.

**R-5.2 Proposta de orçamento.** O `EXE` distribui o orçamento entre: as três áreas, reserva fiscal, transparência e medição. Medição custa 1 e reduz a margem de erro do ano (R-3.3). A proposta é selada até a decisão do `LEG`.

**R-5.3 Deliberação do Legislativo.** O `LEG` escolhe uma opção:
1. **Aprovar.**
2. **Aprovar com emendas:** cada emenda desvia 1 de orçamento para as bases do `LEG` (pontua para o `LEG`, R-10), reduz o orçamento livre do `EXE` e tira 1 **[cal]** de `legitimidade`: o fisiologismo tem custo político visível.
3. **Rejeitar:** o `EXE` executa o ano com 70% **[cal]** do orçamento proposto, arredondado para baixo.

**R-5.4 Audiência pública.** Antes da deliberação, a `SOC` pode convocar audiência pública (2 de mobilização). Se o `EXE` remanejar ao menos 1 de orçamento para a área pedida, ganha +1 de `legitimidade`; se ignorar, a `confianca_civica` cai 1.

---

## 6. F3 Execução

**R-6.1 Programas.** O `EXE` joga cartas de Programa até o limite de programas simultâneos, pagando o custo em orçamento e capacidade indicado na carta (`data/cartas/programas.json`). Cada programa jogado gera entregas imediatas (R-3.5) e um efeito de valor real no ano seguinte. O custo de capacidade da carta (`custo_capacidade`) ocupa vagas do limite de programas do ano em que ela é jogada e não altera a trilha `capacidade`; o efeito de valor no ano seguinte não ocupa vaga.

**R-6.2 Plano de entregas.** Para cada programa, o `EXE` declara a quantidade de entregas prevista. Entregas cumpridas pontuam para o `EXE` no ano (R-10). *Base: Guia PGD (2024), método o quê, quanto, quando, quem demanda, para quem.*

**R-6.3 Publicação.** Para cada programa, o `EXE` escolhe:
- **Não publicar:** sem custo.
- **Publicação básica** (custo 0): `transp_direito` +1 no fim do ano; o detalhe continua opaco.
- **Publicação acessível** (custo 1): `transp_direito` +1 e `transp_fato` +1 no fim do ano; o detalhe fica visível para `CTL` e `SOC`; o Risco da carta cai 1.

Mais de 4 publicações básicas no mesmo ano reduzem `transp_fato` em 1 (sobrecarga informacional). *Base: Michener e Bersch (2013); Etzioni (2010); Heald (2006).*

**R-6.4 Regime de metas por área.** Para cada área, o `EXE` escolhe: `sem_metas`, `metas_internas` (feedback confidencial), `metas_com_punicao` ou `ranking_publico`. Efeito no valor real da área no ano seguinte **[cal]**: `sem_metas` 0; `metas_internas` +1 só se o perfil da unidade for `santo` ou `honesto`, sem gaming; `metas_com_punicao` +1; `ranking_publico` +1. Os dois últimos ativam o gaming (R-3.4). *Base: Hamblin (2008); Bevan e Hamblin (2009).*

**R-6.5 Eficácia.** O efeito de valor de cada programa é multiplicado por: 1,0 se `capacidade` ≥ 5; 0,5 se `capacidade` < 5 **[cal]**; 0,5 adicional se houver pressão de controle ativa (R-7.4). Arredonda para baixo.

**R-6.6 Contratação emergencial.** Fora da resposta a crises, o `EXE` pode contratar sem licitação para dobrar as entregas de um programa no ano; `risco_integridade` +2. *Base: Rothstein (2012).*

**R-6.7 Favorecimento em contratos e alocações.** O `EXE` pode favorecer aliados num contrato ou numa alocação de recursos: ganha +1 de capital político, e `risco_integridade` sobe 1. Nomeações não entram aqui: seguem a R-6.10. *Base: Rothstein (2012).*

**R-6.8 Coprodução.** Programas com `exige_soc` só têm efeito de valor se a `SOC` aderir na mesma fase (1 de mobilização). A adesão é decidida em sigilo, ao mesmo tempo que o `EXE` joga as cartas. Sem adesão, o programa gera entregas mas nenhum efeito de valor. Cada programa coproduzido pontua para a `SOC`. *Base: Osborne (2006); Arnstein (1969).*

**R-6.9 Contratos com Parceiros.** Se o papel `PAR` estiver em jogo, cada carta de tipo `contrato` recebe uma proposta selada do `PAR`: preço normal ou preço baixo. Preço baixo reduz o custo da carta em 1 e aumenta seu Risco em 1. Sem o papel `PAR`, vale o preço normal.

**R-6.10 Nomeações.**
1. **Cargos.** Na F3, junto com as cartas, o `EXE` preenche os cargos do ano: 1 cargo técnico por área (`saude`, `educacao`, `mobilidade`) e 1 bloco de cargos operacionais **[cal]**. Cada cargo é preenchido por **mérito** ou por **patronagem**. A decisão é selada e não conta como ação (R-4.1): é configuração, como o regime de metas. Sem decisão, vale o mérito.
2. **Cargo técnico por patronagem:** +1 de capital político; `risco_integridade` +1; o efeito de valor dos programas daquela área jogados no ano é multiplicado por 0,5, junto com os multiplicadores da R-6.5, e arredondado para baixo **[cal]**.
3. **Bloco operacional por patronagem:** +2 de capital político; `risco_integridade` +1 **[cal]**.
4. **Mérito** não tem efeito imediato. Se os três cargos técnicos ficarem por mérito em 2 anos seguidos, `capacidade` +1 na apuração do segundo ano, e a contagem recomeça **[cal]**.
5. **Cessão à Câmara.** Na proposta de orçamento (F2), o `EXE` pode oferecer o bloco operacional ao `LEG`, em sigilo. Na deliberação, o `LEG` aceita ou não; não pode aceitar e rejeitar o orçamento. Aceito, o bloco é preenchido por patronagem, conta como uma emenda atendida para a pontuação do `LEG` (R-10), sem gastar emenda nem tirar legitimidade, e o `EXE` não recebe o capital político do bloco. O `risco_integridade` sobe do mesmo jeito.
6. **Transparência encarece a patronagem.** Se `transp_fato` ≥ 6, cada nomeação por patronagem tem chance de 10% × (`transp_fato` − 5) de virar revelação pública (R-7.7), com Saliência 0,5 **[cal]**. *Base: Batista e Michener, sobre leis de acesso e contratação de servidores municipais (parâmetro a conferir com o artigo).*
7. **Auditoria de nomeações.** O `CTL` pode auditar as nomeações do ano (R-7.3). Se houve patronagem, a auditoria pode achá-la, com a chance da R-7.3: é um achado (Saliência 0,5), que pontua para o `CTL` e obriga o `EXE` a responder (R-7.6). Sem patronagem, é auditoria sem achado (R-7.4).
8. **Quem vê.** O `EXE` vê suas nomeações. O `LEG` só sabe da cessão. `CTL` e `SOC` veem quantos cargos do ano foram por patronagem depois de um achado ou de uma revelação, ou enquanto `transp_fato` ≥ 6. O Relatório de Mandato revela todas as nomeações (R-9.4).

*Base: Dahlström e Lapuente (2017); Brierley; Lewis (2007); Tendler (1998); Rothstein (2012).*

**R-6.11 Setor e forma de contratação.** Toda carta de Programa indica o setor do Estado a que pertence, pela classificação do Plano Diretor da Reforma do Aparelho do Estado: núcleo estratégico, atividade exclusiva, serviço não exclusivo ou produção para o mercado (campo `setor`). Indica também quem é contratado (campo `contratado`: ninguém, Organização Social ou empresa). A carta precisa ser coerente:
1. carta de tipo `contrato` tem contratado; as demais, não;
2. contrato com Organização Social só cabe em serviço não exclusivo;
3. núcleo estratégico e atividade exclusiva não são contratados.

O validador de dados recusa cartas incoerentes; a regra não muda o resultado das jogadas. *Base: Brasil (1995), Plano Diretor da Reforma do Aparelho do Estado; Bresser-Pereira (1998).*

---

## 7. F4 Controle

**R-7.1 Declaração.** O `EXE` declara as entregas realizadas por programa. Pode declarar a maior; a diferença fica registrada como risco oculto.

**R-7.2 Ações seladas.** Ao mesmo tempo e sem ver as escolhas alheias:
- O `CTL` escolhe até 3 programas ou áreas para auditar (1 ficha cada).
- A `SOC` faz pedidos de acesso (1 de mobilização cada) e denúncias (1 cada).

O motor revela tudo junto e resolve nesta ordem: pedidos de acesso, auditorias, denúncias. *Base: decisões seladas e resolução conjunta dos jogos de guerra; Zona de Exclusão.*

**R-7.3 Auditoria.** O alvo pode ser um programa, uma área, as contas gerais ou as nomeações do ano (R-6.10). A auditoria de programa ou área encontra o que houver (declaração a maior, gaming, risco da carta); a das contas gerais pode revelar um passivo oculto. A chance de achar, quando há algo, é 50% + 5% × `transp_fato` **[cal]**. Achado: o `CTL` pontua, e a informação passa a ser **clara** (R-7.6).

**R-7.4 Auditoria sem achado e pressão de controle.** Cada auditoria sem achado tira 1 ponto do `CTL`. Se houver 3 ou mais auditorias no ano (contam todas, com ou sem achado; o parecer sancionador de R-7.6 não conta como auditoria, embora gaste ficha), ativa-se a pressão de controle no ano seguinte: programas custam +1 de orçamento e a eficácia cai (R-6.5). *Base: Hood (2007), estratégias de evitar culpa.*

**R-7.5 Pedido de acesso.** O `EXE` responde (custa 1 de capacidade no ano seguinte; revela à `SOC` o detalhe de um programa) ou recusa (−1 de `legitimidade` se `transp_direito` ≥ 5, pois a lei existe e foi descumprida). *Base: Michener, Contreras e Niskier (2018); Riegner (2017).*

**R-7.6 Accountability branda e dura.** Informação clara (achado de auditoria ou denúncia comprovada) obriga o `EXE` a responder: paga 1 de capital político ou perde 1 de `legitimidade`. Sanção só ocorre se o `CTL` emitir parecer sancionador (custa 1 ficha) ou o `LEG` abrir CPI: aí a `legitimidade` cai mais 1 e o achado conta para a pontuação de quem sancionou. *Base: Fox (2007).*

**R-7.7 Efeito de uma revelação.** Toda revelação pública (achado, denúncia, crise de escândalo) tem impacto em `legitimidade` igual a ⌊3 × Alcance × Saliência × Expectativa de sanção⌋, cada fator entre 0 e 1 **[cal]**:
- Alcance = `transp_fato` ÷ 10, com +0,3 se a `SOC` mobilizar (1 de mobilização), limitado a 1.
- Saliência = definida pelo tipo de achado ou crise (dado da carta).
- Expectativa de sanção = 1 se houve sanção no mandato, 0,5 se só houve resposta branda, 0,2 se nunca houve.

Se qualquer fator for 0, não há efeito. *Base: Schnell (2023); Lindstedt e Naurin (2010).*

**R-7.8 Resignação.** Se `confianca_civica` < 3, cada revelação tira 1 de mobilização da `SOC` no ano seguinte, em vez de lhe dar força. Cada revelação seguida de sanção devolve 1 de `confianca_civica`. *Base: Bauhr e Grimes (2013).*

**R-7.9 Intermediação.** Denúncias da `SOC` baseadas em detalhe publicado ou obtido por pedido de acesso têm Saliência +0,3. *Base: van Zyl (2014).*

---

## 8. F5 Crise

**R-8.1 Catálogo público.** O catálogo de crises (`data/crises.json`) é visível para todos desde o início, com área testada, efeito e resposta possível. A ordem é desconhecida.

**R-8.2 Sorteio ponderado.** A cada ano, o motor sorteia uma crise ainda não ocorrida. O peso de cada crise é `peso_base` mais os modificadores da carta conforme o estado do tabuleiro (ex.: `risco_integridade` ≥ 6 dobra o peso de "Escândalo em contrato"). O árbitro humano pode vetar a crise sorteada e escolher outra do catálogo.

**R-8.3 Prevenção.** Investimentos de prevenção feitos antes (reserva fiscal, plano de contingência, programa de integridade, quando houver carta) reduzem o efeito da crise correspondente, conforme a carta.

**R-8.4 Resposta com prazo.** O papel atingido escolhe uma das respostas da carta dentro do prazo (padrão: 5 minutos **[cal]** em partida ao vivo; bots respondem na hora). Sem resposta no prazo, aplica-se a pior opção.

**R-8.5 Custos em orçamento depois da execução.** Custos em orçamento que surgem depois da F3 (por exemplo, a resposta "alocar recursos" a uma crise) saem primeiro da reserva fiscal; o que faltar é descontado do orçamento do ano seguinte, respeitando o mínimo de R-4. A opção fica sempre disponível, mesmo sem caixa.

**R-8.6 Atenção pós-crise.** Uma crise pode ter um **foco de atenção** (campo `foco_atencao` do catálogo): o tema que ela põe na agenda. No ano seguinte ao da crise, o Boletim Municipal anuncia o tema em evidência e o que conta como atendê-lo, sem dizer a recompensa. Na apuração desse ano, se o `EXE` tiver atendido a ao menos uma das opções do foco, ganha +1 de `legitimidade`; se não, perde 1 **[cal]**. Opções de foco:

| Opção | Atendida quando, no ano |
| --- | --- |
| área | o `EXE` executa ao menos um programa nessa área |
| carta | o `EXE` joga essa carta |
| reserva fiscal | a proposta aprovada põe ao menos 1 em reserva |
| medição | a proposta aprovada investe em medição (R-5.2) |
| publicação acessível | ao menos 2 programas com publicação acessível (R-6.3) |
| audiência acolhida | o `EXE` atende a uma audiência pública (R-5.4) |

Crises sem foco não geram efeito. A crise do ano 4 também não gera efeito: a eleição já cobra o governo. *Base: Baumgartner e Jones, e Brasil e Jones, sobre atenção e agenda; Jann e Wegrich (2007), ciclo de políticas.*

---

## 9. F6 Apuração e fim de jogo

**R-9.1 Ordem da apuração.**
1. Efeitos de valor dos programas do ano anterior entram no valor real (R-3.5, R-6.5).
2. Efeitos de transparência do ano (R-6.3), atenção pós-crise (R-8.6), prêmio do mérito (R-6.10) e recuperação fiscal (R-9.6).
3. Recalcula indicadores observados (R-3.3, R-3.4).
4. Gera o Relatório Anual por papel, respeitando a neblina (R-3.6).
5. O `LEG` julga as contas do `EXE` (R-9.2).
6. Verifica derrota coletiva (R-9.3).

**R-9.2 Julgamento das contas.** O `LEG` aprova ou rejeita as contas. Rejeição: −1 de `legitimidade`. O `LEG` pontua se o julgamento for coerente com os achados do ano (rejeitar com achado sancionado ou aprovar sem achado) e perde 1 ponto se for incoerente.

**R-9.3 Derrota coletiva.** Se `legitimidade` = 0 ou `fiscal` = 0 em qualquer momento, a partida termina e todos perdem. *Base: Hegemony, no guia GDE.*

**R-9.4 Fim do ano 4.**
1. Revelam-se os riscos ocultos não detectados: cada declaração a maior tira 1 de `legitimidade`; cada passivo oculto tira seu valor de `fiscal`; o gaming e a patronagem não detectados são revelados no Relatório de Mandato.
2. Eleição: `legitimidade` ≥ 5 **[cal]** reelege o governo.
3. Pontuação final por papel (R-10) e condição coletiva (R-9.5).

**R-9.5 Condição coletiva de vitória.** Nenhuma equipe vence se, ao fim, alguma trilha visível estiver abaixo de 3 **[cal]** ou se a diferença entre o maior e o menor de {média do valor real, `legitimidade`, `capacidade`} for maior que 4 **[cal]**. *Base: Moore (1995); Gisselquist (2014).*

**R-9.6 Recuperação fiscal.** Na apuração, a poupança do ano recupera Saúde Fiscal: +1 de `fiscal` a cada 3 **[cal]** pontos somando o orçamento posto em reserva no ano e as sobras dos envelopes não gastos (áreas e transparência). A reserva continua acumulada para prevenção (R-8.3) e custos posteriores (R-8.5). *Base: Kopits e Craig (1998); IMF (2012): disciplina fiscal como escolha entre gastar agora e preservar capacidade futura.*

---

## 10. Pontuação por papel

A pontuação de cada papel é normalizada de 0 a 100 dentro do próprio papel, para comparar equipes assimétricas. Valores **[cal]**.

| Papel | Ganha pontos por |
| --- | --- |
| `EXE` | Entregas cumpridas; valor real final por área; reeleição |
| `LEG` | Emendas executadas, incluindo a cessão do bloco operacional (R-6.10) (2); julgamentos coerentes (3); CPI com achado (4); perde 1 por julgamento incoerente |
| `CTL` | Achados; sanções aplicadas; ganho de `transp_fato` no mandato; perde por auditoria sem achado |
| `SOC` | Demandas atendidas em audiência; denúncias comprovadas; programas coproduzidos |
| `PAR` | Contratos executados sem sanção (2), mais 1 se o contrato foi ganho com preço baixo |

---

## 11. Bots

**R-11.1** Bots só escolhem entre as ações legais que o motor lista para o papel.
**R-11.2** Cada bot tem um perfil (dois por papel na v1: ex. `CTL` rigoroso ou orientador) que pesa a utilidade das ações.
**R-11.3** Toda decisão de bot gera uma frase de explicação registrada no log.
**R-11.4** Bots leem apenas o que o papel deles poderia ver (R-3.6).

---

## 12. Histórico de mudanças

| Data | Regra | Mudança | Motivo |
| --- | --- | --- | --- |
| 05/12/2026 | Todas | Primeira versão do núcleo v1 | Concepção aprovada no documento MANDATO |
| 05/12/2026 | R-4.1 | Define o que conta como ação: jogadas que gastam recurso ou produzem efeito próprio; configurações e respostas obrigatórias não contam | Ambiguidade P8; sem a regra, configurar três áreas esgotaria as ações do `EXE` |
| 05/12/2026 | R-6.1 | `custo_capacidade` ocupa vagas do limite de programas do ano, não a trilha `capacidade` | Ambiguidade P9; descontar da trilha a zeraria no ano 3 |
| 05/12/2026 | R-7.4 | Contam para a pressão todas as auditorias do ano; o parecer sancionador não conta | Ambiguidade P7; deixa explícita a tensão "controlar sem paralisar" |
| 05/12/2026 | R-8.5 (nova) | Custos em orçamento após a F3 saem da reserva e, se faltar, do orçamento do ano seguinte | Ambiguidade P10; dá função à reserva e nunca trava a resposta a crises |
| 05/12/2026 | R-9.6 (nova), R-9.1 | Reserva depositada e sobras de orçamento recuperam Saúde Fiscal (+1 a cada 3) | Balanceamento: no Marco 2, cerca de 75% das partidas terminavam em derrota coletiva porque a Saúde Fiscal só caía |
| 05/12/2026 | R-2.5 (cenário) | Saúde Fiscal inicial de Porto Esperança passa de 4 para 6 | Balanceamento: com 4, a crise fiscal no ano 1 encerrava a partida em cerca de 2/3 dos sorteios; ver `docs/design-marco2.md`, seção 3 |
| 05/12/2026 | R-10 (parâmetros) | Referências de normalização passam de 60/30/30/30/16 para 62/29/11/12/10 (EXE/LEG/CTL/SOC/PAR) | Proposta P11: no simulador do Marco 4, CTL, SOC e PAR nunca venciam; referência = percentil 90 dos pontos brutos observados |
| 05/12/2026 | R-3.4, cartas | Novo campo `incentivo_gaming`: soma ao bônus de gaming da área, exceto perfil santo, até +2. Bônus por desempenho das escolas: 3 entregas e `incentivo_gaming` 1. Equipes de Saúde da Família: 1 vaga em vez de 2 | Proposta P12: cartas dominadas, nunca escolhidas pelos bots; o bônus vira tentação real que encarna "medir sem induzir gaming" |
| 05/12/2026 | R-5.3, R-10 | Cada emenda tira 1 de `legitimidade`; julgamento coerente passa de 2 para 3 pontos e CPI com achado de 3 para 4 | Proposta P13: no simulador, o `LEG` fiscalizador nunca vencia e o fisiológico vencia 27% só com emendas |
| 05/12/2026 | R-10 | `PAR` ganha +1 por contrato com preço baixo não sancionado | Proposta P14: o `PAR` quase nunca vencia (0,4%); o risco do preço baixo passa a compensar quando não há sanção |
| 05/12/2026 | R-10 (parâmetros) | Referências de normalização passam de 62/29/11/12/10 para 59/18/12/12/10 (EXE/LEG/CTL/SOC/PAR) | Proposta P15: depois de P13, o p90 do `LEG` caiu de 29 para 18 e ele quase não vencia; reaplica o método de P11 |
| 06/12/2026 | R-3.6, seção 8 | Errata: R-3.6 passa a citar R-6.3 (publicação) e R-7.3 (auditoria); R-8.4 volta para antes da R-8.5 | Alteração A8 (v1.1): referências cruzadas trocadas no v1, sem mudança de regra |
| 06/12/2026 | R-6.11 (nova), cartas | Campos `setor` (Plano Diretor) e `contratado` em todas as cartas, com três regras de coerência no validador | Alteração A5 (v1.1): reforma gerencial de 1995; ensina por que OS cabe em serviço não exclusivo e não em atividade exclusiva |
| 06/12/2026 | R-8.6 (nova), R-9.1, crises | Atenção pós-crise: campo `foco_atencao` em 8 crises; no ano seguinte, ±1 de legitimidade conforme o EXE atenda ao foco; crise do ano 4 sem efeito | Alteração A2 (v1.1): agenda e atenção ligam a crise às decisões do ano seguinte. Numerada R-8.6 porque a R-8.5 já existia |
| 06/12/2026 | R-6.7, R-6.10 (nova), R-4.1, R-7.3, R-9.4, R-10 | Favorecimento restrito a contratos e alocações; nomeações por mérito ou patronagem (cargos técnicos e bloco operacional), cessão do bloco à Câmara, prêmio de capacidade pelo mérito, revelação por transparência, auditoria de nomeações | Alteração A1 (v1.1): mérito × patronagem. Decisões do autor: a cessão não dá recurso ao LEG (só pontua como emenda); o corte de eficácia vale para os programas do ano; patronagem achada em auditoria é achado; o prêmio do mérito recomeça a contagem |
| 06/12/2026 | R-10 (parâmetros) | Referências de normalização passam de 59/18/12/12/10 para 65/20/12/12/9 (EXE/LEG/CTL/SOC/PAR) | Proposta P16, item 1: depois da A2 e da A1 (v1.1), reaplica o método de P11 (percentil 90 dos pontos brutos dos mandatos concluídos). Nas 565 partidas com vitória possível, vitórias passam de 129/257/76/208/15 para 103/180/88/264/30. O item 2 (bot do CTL) não foi aplicado |
