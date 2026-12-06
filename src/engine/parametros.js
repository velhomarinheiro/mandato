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

  // R-8.4: prazo da resposta à crise em partida ao vivo, em minutos [cal]. O motor não mede tempo:
  // o servidor de salas conta o prazo e, esgotado, resolve a etapa com a opção padrão (a pior).
  PRAZO_RESPOSTA_CRISE_MINUTOS: 5,
  // Cronômetro por etapa (servidor de salas): opções oferecidas ao professor e limite, em minutos.
  PRAZO_ETAPA_OPCOES_MINUTOS: Object.freeze([2, 3, 5, 8, 10, 15]),
  PRAZO_MAXIMO_MINUTOS: 60,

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
  LEGITIMIDADE_POR_EMENDA: -1, // R-5.3 (P13): custo político de cada emenda
  BONUS_GAMING_MAX: 2, // R-3.4: teto do bônus, mesmo com incentivo forte de carta
  INCENTIVO_GAMING_MAX: 2,
  REGIMES_COM_GAMING: Object.freeze(['metas_com_punicao', 'ranking_publico']),

  // R-4 [cal]
  FISCAL_REFERENCIA_ORCAMENTO: 5,
  DIVISOR_LIMITE_PROGRAMAS: 2,
  LIMITE_PROGRAMAS_MINIMO: 1,
  DIVISOR_MOBILIZACAO: 4,

  // R-4.1 [cal]
  PONTOS_ACAO_POR_FASE: 3,

  // R-5.1 [cal]
  CHANCE_ALERTA_CORRETO: 0.7,

  // R-5.2: envelopes da proposta de orçamento
  ENVELOPES: Object.freeze(['saude', 'educacao', 'mobilidade', 'transparencia', 'medicao', 'reserva']),
  CUSTO_MEDICAO: 1,

  // R-5.3 [cal]
  FRACAO_ORCAMENTO_REJEITADO: 0.7,

  // R-5.4 [cal]
  CUSTO_AUDIENCIA: 2,

  // R-6.3 [cal]
  PUBLICACOES: Object.freeze(['nao', 'basica', 'acessivel']),
  CUSTO_PUBLICACAO_ACESSIVEL: 1,
  LIMITE_PUBLICACOES_BASICAS: 4,

  // R-6.4 [cal]
  REGIMES: Object.freeze(['sem_metas', 'metas_internas', 'metas_com_punicao', 'ranking_publico']),
  EFEITO_REGIME: Object.freeze({ sem_metas: 0, metas_internas: 1, metas_com_punicao: 1, ranking_publico: 1 }),
  PERFIS_QUE_RESPONDEM_A_METAS_INTERNAS: Object.freeze(['santo', 'honesto']),

  // R-6.5 [cal]
  LIMIAR_CAPACIDADE_EFICAZ: 5,
  EFICACIA_CAPACIDADE_BAIXA: 0.5,
  EFICACIA_PRESSAO_CONTROLE: 0.5,

  // R-6.10 [cal]: nomeações por mérito ou patronagem
  CAPITAL_PATRONAGEM_TECNICO: 1,
  CAPITAL_PATRONAGEM_BLOCO: 2,
  RISCO_PATRONAGEM: 1,
  EFICACIA_PATRONAGEM: 0.5,
  ANOS_MERITO_PARA_CAPACIDADE: 2,
  GANHO_CAPACIDADE_MERITO: 1,
  LIMIAR_TRANSP_REVELA_PATRONAGEM: 6,
  CHANCE_REVELACAO_PATRONAGEM_POR_PONTO: 0.1, // chance = 0,1 × (transp_fato − 5)

  // R-6.6, R-6.7 [cal]
  RISCO_CONTRATACAO_EMERGENCIAL: 2,
  RISCO_FAVORECIMENTO: 1,

  // Risco da carta (dados das cartas): chance de irregularidade oculta por ponto de risco [cal]
  RISCO_CARTA_MAX: 3,
  CHANCE_IRREGULARIDADE_POR_RISCO: 0.2,

  // R-6.8 e R-7.2 [cal]
  CUSTO_ADESAO: 1,
  CUSTO_PEDIDO_ACESSO: 1,
  CUSTO_DENUNCIA: 1,
  CUSTO_MOBILIZAR_REVELACAO: 1,

  // R-7.3 [cal]
  CHANCE_ACHADO_BASE: 0.5,
  CHANCE_ACHADO_POR_TRANSP_FATO: 0.05,
  // Saliência de cada tipo de achado (R-7.7) [cal]
  SALIENCIA_ACHADO: Object.freeze({ declaracao_a_maior: 0.6, gaming: 0.5, irregularidade: 0.7, passivo: 0.5, patronagem: 0.5 }),

  // R-7.4 [cal]
  LIMIAR_PRESSAO_CONTROLE: 3,

  // R-7.5 [cal]
  LIMIAR_LEI_DE_ACESSO: 5,

  // R-7.7 [cal]
  FATOR_REVELACAO: 3,
  BONUS_ALCANCE_MOBILIZACAO: 0.3,
  EXPECTATIVA_SANCAO: Object.freeze({ sancao: 1, branda: 0.5, nunca: 0.2 }),

  // R-7.8 [cal]
  LIMIAR_RESIGNACAO: 3,

  // R-7.9 [cal]
  BONUS_INTERMEDIACAO: 0.3,

  // R-8.6 [cal]: atenção pós-crise
  LEGITIMIDADE_FOCO_ATENDIDO: 1,
  LEGITIMIDADE_FOCO_IGNORADO: -1,
  PUBLICACOES_ACESSIVEIS_FOCO: 2,
  ATENCAO_CRISE_NO_ANO_FINAL: false, // crise do ano 4 não gera efeito de atenção (decisão do autor, A2)

  // R-9.4 e R-9.5 [cal]
  LIMIAR_REELEICAO: 5,
  LIMIAR_TRILHA_VITORIA_COLETIVA: 3,
  DIFERENCA_MAXIMA_EQUILIBRIO: 4,

  // R-10: pontos brutos por evento e referência para normalizar a 0..100 [cal]
  PONTOS: Object.freeze({
    EXE: Object.freeze({ entrega: 1, valor_final: 1, reeleicao: 10 }),
    LEG: Object.freeze({ emenda: 2, julgamento_coerente: 3, julgamento_incoerente: -1, cpi_com_achado: 4 }), // P13
    CTL: Object.freeze({ achado: 2, sancao: 2, ganho_transp_fato: 1, auditoria_sem_achado: -1 }),
    SOC: Object.freeze({ audiencia_atendida: 2, denuncia_comprovada: 2, coproducao: 2 }),
    PAR: Object.freeze({ contrato_sem_sancao: 2, preco_baixo_sem_sancao: 1 }), // P14
  }),
  REFERENCIA_PONTUACAO: Object.freeze({ EXE: 65, LEG: 20, CTL: 12, SOC: 12, PAR: 9 }), // P11/P15/P16: percentil 90 do simulador (P16: depois da v1.1)
});
