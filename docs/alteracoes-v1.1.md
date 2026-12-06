# MANDATO — Alterações propostas para a versão 1.1

Data: 05/12/2026 · Origem: conversa de concepção no Claude (projeto "Jogo Educativo Administração Pública")

> **Situação (06/12/2026):** A1, A2, A5, A6, A7 e A8 aprovadas e implementadas. **A3 e A4 adiadas pelo autor para uma versão futura**: não implementar na v1.1.
>
> **Situação original:** propostas. Implementar só o que estiver aprovado pelo autor e registrado no livro de regras. A análise do Claude Code contra o repositório está em `docs/analise-alteracoes-v1.1.md`.

## Como usar este arquivo no Claude Code

Coloque este arquivo em `docs/alteracoes-v1.1.md` e cole no Claude Code:

> Leia `docs/alteracoes-v1.1.md`. Compare cada alteração com o estado atual do repositório e dos marcos já concluídos. Para cada alteração (A1 a A8), diga: o que já existe, o que mudaria no código, nos dados e nos testes, e o risco de quebrar algo pronto. Não implemente nada antes da minha aprovação, item por item. Depois de aprovado, siga o fluxo do `CLAUDE.md`: atualizar o livro de regras (com histórico de mudanças), escrever os testes e só então implementar.

**Regras deste pacote:**

- São propostas. O autor aprova item por item.
- Nada aqui substitui o que já foi implementado e testado sem uma decisão explícita.
- Números marcados com **[cal]** são parâmetros iniciais de calibragem e vão para `src/engine/parametros.js` ou para os JSON.
- A1 a A5 entram depois de o Marco 2 estar verde e antes dos bots (Marco 4), porque os bots precisam conhecer as novas ações. A5 pode entrar junto com o Marco 3 (validação de dados).

## Resumo

| ID | Alteração | Regras | Arquivos | Base bibliográfica |
| --- | --- | --- | --- | --- |
| A1 | Nomeações por mérito ou patronagem | R-6.7 (revisada), R-6.10 (nova) | `docs/regras-v1.md`, motor, `data/cenarios/*.json` | Dahlström e Lapuente (2017); Brierley; Lewis (2007); Tendler (1998); Batista e Michener; Rothstein (2012) |
| A2 | Atenção pós-crise | R-8.5 (nova) | `docs/regras-v1.md`, motor, `data/crises.json` | Brasil e Jones; Jann e Wegrich (2007) |
| A3 | Transparência de fato calculada pela metodologia PTP-FGV | R-3.1 (visibilidade), R-3.7 (nova), R-6.3 (ajuste) | `docs/regras-v1.md`, motor, `data/transparencia-ptp.json` (novo) | PTP-FGV, Metodologia de Transparência Ativa; Michener (2015); Heald (2006) |
| A4 | Avaliar o portal | R-7.10 (nova) | `docs/regras-v1.md`, motor | PTP-FGV; Mungiu-Pippidi (2023) |
| A5 | Setor do Plano Diretor nas cartas | R-6.11 (nova) | `data/cartas/programas.json`, validador de dados | Brasil (1995), Plano Diretor; Bresser-Pereira (1998) |
| A6 | Renomear "Célula de Controle" para "Célula Branca" (opcional) | Textos | `docs/`, `CLAUDE.md`, textos da interface | Jogos de guerra; Cognitive Terrain |
| A7 | Ajustes no `CLAUDE.md` | — | `CLAUDE.md` | — |
| A8 | Errata de referências cruzadas do v1 | R-3.6, R-9.1 | `docs/regras-v1.md` | — |

As fichas bibliográficas completas estão no projeto do Claude, na pasta `bibliografia/`. Os PDFs das leituras estão na pasta compartilhada do Google Drive (drive.google.com/drive/folders/1ognyQwg0mqXmZlKKh-0BrU03eYktH9Et).

---

## A1 — Nomeações por mérito ou patronagem

**Por quê.** O livro v1 trata o favorecimento como uma ação genérica (R-6.7). A bibliografia de Tópicos Avançados mostra que quem ocupa os cargos é uma decisão central da gestão. Burocracias recrutadas por mérito têm menos corrupção e mais efetividade (Dahlström e Lapuente). Políticos tendem a usar cargos de baixa qualificação para a máquina partidária e a preservar o mérito nos de alta qualificação (Brierley). O caso dos agentes de saúde do Ceará opõe a seleção pública à distribuição de favores (Tendler).

**R-6.7 (revisada) Favorecimento em contratos e alocações.** O `EXE` pode favorecer aliados num contrato ou numa alocação de recursos: ganha +1 de capital político, e `risco_integridade` sobe 1. Nomeações deixam de estar nesta regra e passam a R-6.10.

**R-6.10 (nova) Nomeações.** Na fase F3, o `EXE` preenche os cargos do ano. Cada cargo é preenchido por **mérito** ou por **patronagem**, e a decisão é selada até o fim da fase.

1. **Cargos.** Há 1 cargo técnico por área (`saude`, `educacao`, `mobilidade`) e 1 bloco de cargos operacionais **[cal]**.
2. **Cargo técnico por patronagem:** +1 de capital político; `risco_integridade` +1; a eficácia dos programas daquela área no ano é multiplicada por 0,5, cumulativo com R-6.5 **[cal]**.
3. **Bloco operacional por patronagem:** +2 de capital político; `risco_integridade` +1 **[cal]**.
4. **Mérito** não tem efeito imediato. Se os três cargos técnicos ficarem por mérito em dois anos seguidos, `capacidade` +1 no fim do segundo ano **[cal]**.
5. **Cessão à Câmara.** Na F2, o `EXE` pode oferecer o bloco operacional ao `LEG` como moeda de negociação da LOA. Se o `LEG` aceitar, o bloco é preenchido por patronagem, conta como uma emenda atendida para a pontuação do `LEG` (R-10), e o capital político fica com o `LEG`, não com o `EXE`.
6. **Transparência encarece a patronagem.** Se `transp_fato` ≥ 6, cada nomeação por patronagem tem chance de 10% × (`transp_fato` − 5) de virar revelação pública (R-7.7), com Saliência 0,5 **[cal]**. *Base: Batista e Michener, sobre o efeito das leis de acesso na contratação de servidores municipais; conferir o achado do artigo antes de fixar o parâmetro.*

**Estado e visão por papel.** As nomeações do ano entram no estado e no log. A visão do `CTL` e da `SOC` mostra quantos cargos foram por patronagem só depois de auditoria (alvo "nomeações") ou se `transp_fato` ≥ 6.

**Bots.** O perfil fisiológico do `LEG` valoriza a cessão do bloco operacional; o programático a rejeita. O perfil rigoroso do `CTL` prioriza auditar nomeações quando a eficácia de uma área cai.

**Testes sugeridos**

- `R-6.10 patronagem em cargo técnico reduz a eficácia da área pela metade`
- `R-6.10 mérito técnico em dois anos seguidos aumenta a capacidade`
- `R-6.10 cessão do bloco operacional conta como emenda atendida para o LEG`
- `R-6.10 com transparência de fato abaixo de 6 a patronagem nunca vira revelação`
- `R-6.7 favorecimento não se aplica mais a nomeações`

---

## A2 — Atenção pós-crise

**Por quê.** Mudanças de atenção causam mudanças de política (Brasil e Jones). Uma crise põe um tema na agenda: quem responde ganha legitimidade, quem ignora perde. Isso também liga as crises sorteadas às decisões do ano seguinte, reforçando a interdependência.

**R-8.5 (nova) Atenção pós-crise.** Toda crise do catálogo pode ter um **foco de atenção** (campo `foco_atencao` em `data/crises.json`). No ano seguinte ao da crise:

- se o `EXE` atender ao foco, ganha +1 de `legitimidade` na apuração;
- se ignorar, perde 1 de `legitimidade` **[cal]**.

Crises sem `foco_atencao` não geram efeito. Se a crise ocorrer no ano 4, o efeito é aplicado na própria apuração final, considerando as decisões já tomadas no ano.

**Tipos de foco** (valores aceitos no JSON):

| Tipo | Atendido quando |
| --- | --- |
| `{ "area": "<area>" }` | O `EXE` executa ao menos um programa nessa área |
| `{ "carta": "<id>" }` | O `EXE` joga essa carta |
| `{ "acao": "reserva_fiscal" }` | O `EXE` põe ao menos 1 de orçamento em reserva |
| `{ "acao": "medicao" }` | O `EXE` investe em medição (R-5.2) |
| `{ "acao": "publicacao_acessivel" }` | Ao menos 2 programas com publicação acessível (R-6.3) |
| `{ "acao": "audiencia_acolhida" }` | O `EXE` acolhe uma audiência pública (R-5.4) |

Um foco pode listar mais de uma opção (`"foco_atencao": [ ... ]`): basta atender a uma.

**Valores propostos para o catálogo atual**

| Crise | `foco_atencao` |
| --- | --- |
| `crise-fiscal` | `[{ "acao": "reserva_fiscal" }]` |
| `escandalo-contrato` | `[{ "carta": "transversal-programa-integridade" }, { "acao": "publicacao_acessivel" }]` |
| `gaming-revelado` | `[{ "acao": "medicao" }]` |
| `pedido-acesso-revela-desperdicio` | `[{ "acao": "publicacao_acessivel" }]` |
| `retrocesso-lei-acesso` | `[{ "acao": "publicacao_acessivel" }]` |
| `financiador-condiciona-ranking` | sem foco |
| `falha-algoritmica` | `[{ "acao": "medicao" }]` |
| `cinismo-greve` | sem foco |
| `tokenismo-descoberto` | `[{ "acao": "audiencia_acolhida" }]` |
| `enchente-zona-norte` | `[{ "area": "mobilidade" }, { "carta": "transversal-plano-contingencia" }]` |

**Interface.** O Boletim Municipal do ano seguinte anuncia o tema em evidência, sem dizer a recompensa exata.

**Testes sugeridos**

- `R-8.5 atender ao foco no ano seguinte dá +1 de legitimidade`
- `R-8.5 ignorar o foco tira 1 de legitimidade`
- `R-8.5 crise sem foco não altera a legitimidade`
- `R-8.5 crise no ano 4 é avaliada na apuração final`

---

## A3 — Transparência de fato calculada pela metodologia PTP-FGV

**Por quê.** No v1, `transp_fato` é uma trilha que sobe e desce por deltas. A Metodologia de Transparência Ativa do Programa de Transparência Pública da FGV (2014-2024, aplicada a mais de 500 entes) dá uma forma real de calculá-la. Ela avalia cinco itens do art. 8º da LAI (Estrutura Organizacional, Programas e Ações, Despesas, Licitações e Contratos, Transferências) segundo princípios como completude, processabilidade, tempestividade, acessibilidade, não discriminação e licença livre, e produz um Índice Geral de 0 a 100. Calcular `transp_fato` a partir dessas escolhas ensina na prática a diferença entre publicar e publicar bem.

**R-3.7 (nova) Índice de transparência ativa.** `transp_fato` passa a ser derivada, não mais somada por deltas: `transp_fato = arredondar(IG ÷ 10)`. O IG é uma versão simplificada da metodologia PTP-FGV, calculada na apuração (R-9.1, passo 2).

1. **Notas por item.** Cada item recebe Completude (C) de 10, 50 ou 100. Os itens financeiros (Despesas, Licitações e Contratos, Transferências) recebem também Processabilidade (P) e Tempestividade (T), de 10, 50 ou 100.
2. **Avaliação do Website (AW).** Vale de 0 a 50 e é definida pelo cenário (padrão 30 **[cal]**). Uma carta futura de "portal acessível" pode elevá-la.
3. **Fórmulas**, iguais às da metodologia:
   - Estrutura Organizacional e Programas e Ações: `C × AW`
   - Despesas, Licitações e Contratos, Transferências: `C × (AW + 0,25 × P + 0,25 × T)`
   - `IG = soma dos cinco itens ÷ 400`, resultado de 0 a 100

**Como as decisões do jogo definem as notas** **[cal]**

| Item | C = 100 | C = 50 | C = 10 |
| --- | --- | --- | --- |
| Estrutura Organizacional | Valor do cenário (padrão 50) | — | — |
| Programas e Ações | Metade ou mais dos programas do ano com publicação acessível | Metade ou mais com publicação básica ou acessível | Menos da metade publicada |
| Despesas | 2 ou mais de orçamento em transparência (R-5.2) | 1 de orçamento em transparência | Nada investido |
| Licitações e Contratos | Todas as cartas de tipo `contrato` com publicação acessível | Todas publicadas, alguma só básica | Alguma não publicada |
| Transferências | Emendas do ano (R-5.3) publicadas pelo `LEG` com publicação acessível (1 de emenda cada) | Valor do cenário (padrão 50) | Emendas executadas sem publicação |

- **Processabilidade** dos itens financeiros: 100 se houver publicação acessível no item no ano (formato aberto); 10 se só básica (PDF); 10 sem publicação.
- **Tempestividade**: 100 se o item foi publicado no ano corrente; 50 se a última publicação foi no ano anterior; 10 se antes disso.

**R-6.3 (ajuste).** A publicação básica e a acessível continuam a subir `transp_direito` como no v1. Os deltas de `transp_fato` da R-6.3 e o efeito da carta `mobilidade-onibus-tempo-real` passam a valer via R-3.7: a carta conta como publicação acessível no item Programas e Ações. A regra de sobrecarga informacional (mais de 4 publicações básicas) passa a reduzir a Acessibilidade do AW em 5 pontos no ano **[cal]**.

**R-3.1 (visibilidade).** `transp_fato` deixa de ser pública. Todos veem uma estimativa com margem de ±2. O valor exato e as notas por item só aparecem via R-7.10 ou para o árbitro.

**Estado inicial.** O cenário define `transp_fato` inicial = 2. Antes de implementar, calcule o IG produzido pelos valores padrão acima (sem publicações anteriores, tempestividade 10) e confira se ele dá `transp_fato` = 2. Se não der, ajuste a Estrutura Organizacional ou o AW padrão do cenário, não a fórmula. Com os padrões atuais, a conta preliminar dá cerca de 1.

**Dados.** Criar `data/transparencia-ptp.json` com os cinco itens, níveis, pesos e o AW padrão, citando a metodologia como fonte.

**Testes sugeridos**

- `R-3.7 IG máximo é 100 com todas as notas em 100 e AW 50`
- `R-3.7 publicação básica rende processabilidade 10`
- `R-3.7 item não publicado há dois anos tem tempestividade 10`
- `R-3.7 transp_fato é o IG dividido por 10 e arredondado`
- `R-3.1 visão dos papéis mostra só a estimativa de transp_fato`

---

## A4 — Avaliar o portal

**Por quê.** A avaliação de transparência de fato observa o que está no portal, não o que a lei promete (Mungiu-Pippidi; PTP-FGV). Com A3, essa avaliação vira uma ação de jogo.

**R-7.10 (nova) Avaliar o portal.** Na F4, o `CTL` (1 ficha de auditoria) ou a `SOC` (1 de mobilização) pode avaliar o portal. A ação é selada como as demais da fase (R-7.2).

1. O avaliador vê o IG do ano, a nota de cada item e `transp_fato` exato.
2. Se `transp_direito` − `transp_fato` ≥ 3 **[cal]**, a avaliação gera uma revelação pública de "ilusão de transparência" (R-7.7), com Saliência 0,4, contra o `EXE`. O avaliador pontua como num achado. *Base: Heald (2006), transparência nominal × efetiva.*
3. Se `CTL` e `SOC` avaliarem no mesmo ano, a segunda avaliação não gasta recurso e só a primeira pontua.

**Testes sugeridos**

- `R-7.10 avaliação revela o IG e as notas por item ao avaliador`
- `R-7.10 hiato de 3 ou mais entre direito e fato gera revelação`
- `R-7.10 hiato menor que 3 não gera revelação`

---

## A5 — Setor do Plano Diretor nas cartas

**Por quê.** O Plano Diretor da Reforma do Aparelho do Estado (1995) separa o Estado em núcleo estratégico, atividades exclusivas, serviços não exclusivos e produção de bens e serviços para o mercado, cada setor com sua forma de gestão. A distinção ensina por que contratos com Organizações Sociais cabem em saúde e educação, mas não em fiscalização.

**R-6.11 (nova) Setor e forma de contratação.** Toda carta de Programa tem os campos:

- `setor`: `nucleo_estrategico` | `atividade_exclusiva` | `servico_nao_exclusivo` | `producao_mercado`
- `contratado`: `null` | `"OS"` | `"empresa"`

Regras de validação, a aplicar no validador de dados (Marco 3) e no motor:

1. `tipo = "contrato"` exige `contratado` diferente de `null`.
2. `contratado = "OS"` só é permitido com `setor = "servico_nao_exclusivo"`.
3. Cartas com `setor` `nucleo_estrategico` ou `atividade_exclusiva` não podem ter `tipo = "contrato"`.

**Valores propostos para as cartas atuais** (classificação a conferir com o texto do Plano Diretor):

| Carta | `setor` | `contratado` |
| --- | --- | --- |
| `saude-contrato-gestao-os` | `servico_nao_exclusivo` | `"OS"` |
| `saude-equipes-familia` | `servico_nao_exclusivo` | `null` |
| `saude-busca-ativa-comunitaria` | `servico_nao_exclusivo` | `null` |
| `educacao-reforco-escolar` | `servico_nao_exclusivo` | `null` |
| `educacao-bonus-escolas` | `servico_nao_exclusivo` | `null` |
| `educacao-transporte-terceirizado` | `servico_nao_exclusivo` | `"empresa"` |
| `mobilidade-corredor-onibus` | `producao_mercado` | `"empresa"` |
| `mobilidade-orcamento-participativo` | `nucleo_estrategico` | `null` |
| `mobilidade-onibus-tempo-real` | `producao_mercado` | `null` |
| `transversal-programa-integridade` | `atividade_exclusiva` | `null` |
| `transversal-plano-contingencia` | `atividade_exclusiva` | `null` |

A classificação de `mobilidade-orcamento-participativo` é discutível: o orçamento participativo é um processo decisório, não um serviço. Confirmar com o autor.

Acrescentar ao quadro `na_vida_real` das cartas de saúde com OS a referência aos casos brasileiros estudados em Tópicos Avançados: hospitais de alta complexidade em São Paulo (Tonelotto et al.) e a Estratégia de Saúde da Família no Rio de Janeiro (Costa et al., 2021).

**Testes sugeridos**

- `R-6.11 validador rejeita contrato com OS fora de serviço não exclusivo`
- `R-6.11 validador rejeita contrato em atividade exclusiva`
- `R-6.11 todas as cartas do catálogo atual passam na validação`

---

## A6 — Renomear "Célula de Controle" para "Célula Branca" (opcional)

**Por quê.** O árbitro se chama "Célula de Controle", e uma das equipes se chama "Controle". "Célula Branca" é o nome usado nos jogos de guerra e no Cognitive Terrain e elimina a ambiguidade.

**Mudança.** Só textos: livro de regras, `CLAUDE.md` e interface. No código, o papel do árbitro continua identificado como `arbitro`.

---

## A7 — Ajustes no `CLAUDE.md`

1. Em "Documentos de referência", acrescentar `docs/alteracoes-v1.1.md`, com a nota: "propostas; implementar só o que estiver aprovado e registrado no livro de regras".
2. Em "Marcos", inserir entre os marcos 3 e 4: "**Marco 3.5 — Versão 1.1:** alterações aprovadas de `docs/alteracoes-v1.1.md`, com testes verdes antes de iniciar os bots".
3. Em "O que não fazer", acrescentar: "Não implemente as expansões da versão 2 listadas abaixo antes de o núcleo estar balanceado."

---

## A8 — Correções de referência no livro v1 (errata)

Encontradas ao preparar este pacote. São correções de digitação, sem mudança de regra:

- **R-3.6:** "publicado em formato acessível (R-5.3)" deve ser **(R-6.3)**; "ou auditado (R-7.2)" deve ser **(R-7.3)**.
- Com A3, a **R-9.1, passo 2** ("Efeitos de transparência do ano (R-6.3)") passa a citar **R-3.7**.
- Com A3, a menção a "ganho de `transp_fato` no mandato" na pontuação do `CTL` (R-10) continua válida, porque a escala de `transp_fato` segue de 0 a 10.

---

## Fora deste pacote: expansões da versão 2

Registradas aqui só para o Claude Code não implementá-las por engano:

- Diagnóstico do problema (Goldstein)
- Avaliação de impacto (Gertler et al.)
- Cartas de desenho comportamental (Datta e Mullainathan)
- Burocracia representativa (Cabral, Peci e Van Ryzin)
- Reputação dos Parceiros e captura regulatória (Menezes e Peci; Majone; Peci e Santos)
- Doutrinas de reforma
- Modelo lógico com Célula Vermelha
- Medir, incorporar, usar
- Estilo do sistema de desempenho
- Valência da missão
- Escada de participação
- Negociação pública ou reservada
- Níveis de maturidade
- Cenários de reforma administrativa (PEC 32) e de deriva iliberal (Bauer, 2025)

## Entradas para o histórico de mudanças do livro (seção 12)

Usar no mesmo commit de cada alteração aprovada:

| Data | Regra | Mudança | Motivo |
| --- | --- | --- | --- |
| [data] | R-6.7, R-6.10 | Favorecimento restrito a contratos e alocações; nova regra de nomeações | A1 — Tópicos Avançados: mérito × patronagem |
| [data] | R-8.5 | Nova regra de atenção pós-crise; campo `foco_atencao` nas crises | A2 — agenda e atenção |
| [data] | R-3.1, R-3.7, R-6.3 | `transp_fato` calculada pela metodologia PTP-FGV e oculta (estimativa ±2) | A3 — transparência de fato medida |
| [data] | R-7.10 | Nova ação de avaliar o portal | A4 — transparência nominal × efetiva |
| [data] | R-6.11 | Setor do Plano Diretor e forma de contratação nas cartas | A5 — reforma gerencial de 1995 |
