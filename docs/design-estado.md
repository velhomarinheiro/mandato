# Proposta: objeto de estado da partida (Marco 1)

Status: **aprovado pelo autor em 05/12/2026 (P1 a P6 como propostos)** e implementado no Marco 1.

## 1. Forma do estado

O estado é um objeto JSON puro (serializável, sem funções, sem `Date`), tratado como imutável: toda função do motor devolve uma cópia nova.

```js
{
  versao: 1,
  cenarioId: 'porto-esperanca',
  semente: 'porto-esperanca-01',        // R-2.2, registrada no início
  rng: { estado: 123456789 },           // estado do mulberry32 (src/engine/rng.js)

  papeis: {                             // R-2.3; PAR só aparece se estiver em jogo
    EXE: { controle: 'humano' },
    LEG: { controle: 'bot', perfilBot: null },
    CTL: { controle: 'humano' },
    SOC: { controle: 'humano' },
  },

  ano: 1,                               // 1..4 (R-2.1)
  fase: 'F1',                           // 'F1'..'F6'
  status: 'em_andamento',               // 'em_andamento' | 'derrota_coletiva' | 'encerrada'

  // R-3.1: trilhas comuns, todas inteiras e limitadas a 0..10
  trilhas: {
    valor: { saude: 4, educacao: 4, mobilidade: 3 },   // oculto: só o árbitro
    legitimidade: 5,
    capacidade: 5,
    fiscal: 4,                          // já sem os passivos ocultos
    transp_direito: 3,
    transp_fato: 2,
    risco_integridade: 3,               // só CTL e árbitro
  },

  // Indicadores observados (R-3.3/R-3.4). Valor visível a todos.
  indicadores: { saude: null, educacao: null, mobilidade: null },  // ver pergunta P3

  // Tudo que nenhum papel vê
  oculto: {
    confianca_civica: 5,                // R-3.2
    perfis: { saude: 'honesto', educacao: 'gamer_reativo', mobilidade: 'santo' },  // R-2.6
    passivos: [                         // R-2.7
      { id: 'passivo-1', valor: 2, revelado: false },
      { id: 'passivo-2', valor: 1, revelado: false },
    ],
    riscos: [],                         // declarações a maior, gaming etc. (Marco 2)
  },

  // R-4: recursos do ano corrente, renovados em F1
  recursos: {
    EXE: { orcamento: 9, limite_programas: 2, capital_politico: 3, reserva: 0 },
    LEG: { emendas: 3, cpi: 1 },        // cpi: 1 por mandato, não renova
    CTL: { fichas_auditoria: 3 },
    SOC: { mobilizacao: 4 },
  },

  crisesOcorridas: [],                  // ids (R-8.2, Marco 2)
  resultado: null,                      // preenchido no fim: { motivo, reeleito, ... }

  log: [                                // regra de ouro 7
    { seq: 0, ano: 1, fase: null, tipo: 'partida_criada',
      visivel: ['todos'], dados: { cenarioId, semente, papeis } },
    { seq: 1, ano: 1, fase: null, tipo: 'perfis_sorteados',
      visivel: ['ARB'], dados: { saude: 'honesto', ... } },
    ...
  ],
}
```

Notas:

- **Parâmetros** [cal] não ficam no estado: vêm do cenário (`data/cenarios/*.json`) ou de `src/engine/parametros.js`. O motor recebe o cenário como argumento; o estado guarda só o `cenarioId`.
- **Ordem dos sorteios em `criarPartida`** (fixa, para determinismo): perfis na ordem de `cenario.areas`, depois os valores dos passivos, depois os indicadores iniciais (P3).
- O evento `partida_criada` é visível só para o árbitro, porque contém a semente; os jogadores recebem `mandato_iniciado`.
- **Recursos renovados em F1**, inclusive no ano 1 (o estado recém-criado já nasce com os recursos do ano 1 calculados, e F1 os recalcula a partir das trilhas daquele momento).
- **Log**: cada evento tem `visivel` (`['todos']`, lista de papéis ou `['ARB']`). Serve à neblina e à reconstrução: a partida se refaz a partir da semente + log de decisões.

## 2. API do Marco 1

```js
criarPartida(cenario, semente, papeis) -> estado          // R-2.1 a R-2.7
avancarFase(estado, cenario) -> { estado, eventos }       // F1→…→F6→F1 do ano seguinte
verificarDerrotaColetiva(estado) -> estado                // R-9.3, chamada após cada fase
encerrarMandato(estado, cenario) -> estado                // R-9.4 sem a pontuação
visaoDoPapel(estado, papel) -> visão                      // R-3.6; papel 'ARB' vê tudo
```

Arquivos: `src/engine/{estado.js, fases.js, fimDeJogo.js, visao.js, parametros.js, trilhas.js}`, com testes espelhados em `test/engine/`.

## 3. Visão por papel (R-3.6)

| Campo | EXE | LEG | CTL | SOC | PAR | ARB |
| --- | --- | --- | --- | --- | --- | --- |
| ano, fase, status, papéis em jogo | sim | sim | sim | sim | sim | sim |
| trilhas visíveis (legitimidade, capacidade, fiscal, transp_*) | sim | sim | sim | sim | sim | sim |
| indicadores observados | sim | sim | sim | sim | sim | sim |
| `risco_integridade` | não | não | **sim** | não | não | sim |
| `trilhas.valor` (real) | não | não | não | não | não | sim |
| `oculto.*` (perfis, passivos, confiança cívica, riscos) | não | não | não | não | não | sim |
| recursos | só os seus | só os seus | só os seus | só os seus | só os seus | todos |
| passivos já revelados | sim | sim | sim | sim | sim | sim |
| log | eventos com `todos` ou o próprio papel | … | … | … | … | todos |
| semente e estado do rng | não | não | não | não | não | sim |

## 4. Perguntas ao autor (ambiguidades encontradas no livro)

**Bloqueiam o Marco 1:**

- **P1. R-2.7 valor dos passivos.** Sorteio inteiro uniforme entre 1 e 3? (Proposta: sim, usando `valor_min`/`valor_max` do cenário.)
- **P2. R-9.3 x R-9.4.** Se a revelação dos riscos ocultos no fim do ano 4 levar `legitimidade` ou `fiscal` a 0, é derrota coletiva (todos perdem) ou só perda da eleição? (Proposta: derrota coletiva, pois R-9.3 diz "em qualquer momento".)
- **P3. Indicadores no início.** Os jogadores veem indicadores observados já no ano 1, antes da primeira apuração? (Proposta: sim, calculados em `criarPartida` com M = 2 e sem gaming, para o Executivo não começar às cegas.)
- **P4. Árbitro.** Posso tratar o árbitro como um pseudo-papel `ARB` em `visaoDoPapel`, que vê tudo?
- **P5. Mobilização revela confiança cívica.** A SOC vê sua mobilização (3 + ⌊confiança ÷ 4⌋), o que vaza um pouco de `confianca_civica` (R-3.2). Aceitável? (Proposta: sim, o vazamento é grosseiro e até didático.)
- **P6. Reserva fiscal.** R-4 diz que o orçamento posto em reserva acumula. Proposta: `recursos.EXE.reserva` persiste entre anos; o resto zera em F1.

**Não bloqueiam agora, mas afetam o Marco 2 (registro para não esquecer):**

- **P7. R-7.4 pressão de controle.** "3 ou mais auditorias no ano" conta todas as auditorias ou só as sem achado? Como o CTL tem exatamente 3 fichas, usar todas sempre ativaria a pressão. E o parecer sancionador (R-7.6) também gasta ficha: conta como auditoria?
- **P8. R-4.1 três ações por fase.** O que conta como ação do EXE em F3: cada carta jogada, cada escolha de publicação, cada regime de metas? Com até 3 áreas de metas + programas + publicações, o limite de 3 parece apertado demais.
- **P9. R-6.1 x dados.** O livro diz que o programa custa "orçamento e capacidade"; o JSON define `custo_capacidade` como vagas do limite de programas. Confirma que `custo_capacidade` consome vagas do limite, e não a trilha `capacidade`?
- **P10. Crise "Enchente": "Alocar 3 de orçamento".** F5 vem depois da execução; de onde sai esse orçamento (sobra do ano, reserva, ou débito no ano seguinte)?
