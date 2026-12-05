// Parâmetros do motor que não dependem do cenário.
// Números marcados [cal] no livro de regras (docs/regras-v1.md) ficam aqui
// ou no JSON do cenário, nunca espalhados pelo código.

export const PARAMETROS = Object.freeze({
  // R-2.1
  FASES: Object.freeze(['F1', 'F2', 'F3', 'F4', 'F5', 'F6']),
  NOMES_FASES: Object.freeze({
    F1: 'Conjuntura',
    F2: 'Orçamento',
    F3: 'Execução',
    F4: 'Controle',
    F5: 'Crise',
    F6: 'Apuração',
  }),

  // R-2.3
  PAPEIS_OBRIGATORIOS: Object.freeze(['EXE', 'LEG', 'CTL', 'SOC']),
  PAPEIS_OPCIONAIS: Object.freeze(['PAR']),
  PAPEL_ARBITRO: 'ARB',
  CONTROLES: Object.freeze(['humano', 'bot']),

  // R-2.6
  PERFIS_UNIDADE: Object.freeze(['santo', 'honesto', 'gamer_reativo', 'maniaco_racional']),

  // R-3.1
  TRILHA_MIN: 0,
  TRILHA_MAX: 10,
  TRILHAS_SIMPLES: Object.freeze([
    'legitimidade',
    'capacidade',
    'fiscal',
    'transp_direito',
    'transp_fato',
    'risco_integridade',
  ]),
  TRILHAS_VISIVEIS: Object.freeze(['legitimidade', 'capacidade', 'fiscal', 'transp_direito', 'transp_fato']),

  // R-3.3 [cal]
  MARGEM_ERRO_PADRAO: 2,
  MARGEM_ERRO_COM_MEDICAO: 1,

  // R-3.4 [cal]
  BONUS_GAMING: Object.freeze({ santo: 0, honesto: 0, gamer_reativo: 1, maniaco_racional: 2 }),
  REGIMES_COM_GAMING: Object.freeze(['metas_com_punicao', 'ranking_publico']),

  // R-4 [cal]
  FISCAL_REFERENCIA_ORCAMENTO: 5,
  DIVISOR_LIMITE_PROGRAMAS: 2,
  LIMITE_PROGRAMAS_MINIMO: 1,
  DIVISOR_MOBILIZACAO: 4,

  // R-4.1 [cal] (usado a partir do Marco 2)
  PONTOS_ACAO_POR_FASE: 3,

  // R-9.4 e R-9.5 [cal]
  LIMIAR_REELEICAO: 5,
  LIMIAR_TRILHA_VITORIA_COLETIVA: 3,
  DIFERENCA_MAXIMA_EQUILIBRIO: 4,
});
