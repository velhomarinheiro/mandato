// Nomes e explicações em português para a interface.
export const PAPEIS = {
  EXE: 'Executivo (Prefeitura)',
  LEG: 'Legislativo (Câmara Municipal)',
  CTL: 'Controle (Tribunal de Contas)',
  SOC: 'Sociedade Civil',
  PAR: 'Parceiros (OSs e empresas)',
  ARB: 'Célula Branca (árbitro)',
};
export const PAPEIS_CURTOS = { EXE: 'Executivo', LEG: 'Legislativo', CTL: 'Controle', SOC: 'Sociedade Civil', PAR: 'Parceiros', ARB: 'Célula Branca' };

export const PERFIS_BOT = {
  resultadista: 'resultadista', prudente: 'prudente', fisiologico: 'fisiológico', fiscalizador: 'fiscalizador',
  rigoroso: 'rigoroso', orientador: 'orientador', combativa: 'combativa', colaborativa: 'colaborativa',
  oportunista: 'oportunista', confiavel: 'confiável',
};
export const PERFIS_POR_PAPEL = {
  EXE: ['resultadista', 'prudente'], LEG: ['fisiologico', 'fiscalizador'], CTL: ['rigoroso', 'orientador'],
  SOC: ['combativa', 'colaborativa'], PAR: ['oportunista', 'confiavel'],
};

export const AREAS = { saude: 'Saúde', educacao: 'Educação', mobilidade: 'Mobilidade' };
export const ENVELOPES = {
  saude: 'Saúde', educacao: 'Educação', mobilidade: 'Mobilidade',
  transparencia: 'Transparência', medicao: 'Medição', reserva: 'Reserva fiscal',
};
export const AJUDA_ENVELOPES = {
  transparencia: 'Paga a publicação acessível dos programas (1 por programa).',
  medicao: 'Com 1 ou mais, a margem de erro dos indicadores cai de 2 para 1.',
  reserva: 'Acumula para o ano seguinte, protege de crises e recupera a Saúde Fiscal.',
};

export const TRILHAS = {
  legitimidade: 'Legitimidade',
  capacidade: 'Capacidade estatal',
  fiscal: 'Saúde fiscal',
  transp_direito: 'Transparência de direito',
  transp_fato: 'Transparência de fato',
  risco_integridade: 'Risco de integridade',
  confianca_civica: 'Confiança cívica',
  orcamento: 'Orçamento',
  capital_politico: 'Capital político',
  mobilizacao: 'Mobilização',
  forca_regime_ranking: 'Exigência de ranking',
};
export const AJUDA_TRILHAS = {
  legitimidade: 'Apoio da população ao governo. Se chegar a 0, todos perdem.',
  capacidade: 'Condição da máquina pública de entregar o que promete.',
  fiscal: 'Saúde das contas da prefeitura. Se chegar a 0, todos perdem.',
  transp_direito: 'O que a lei garante de acesso à informação.',
  transp_fato: 'O que de fato se consegue saber e usar.',
  risco_integridade: 'Chance de irregularidades (só o Controle vê).',
};

export const RECURSOS = {
  orcamento: 'Orçamento do ano',
  limite_programas: 'Vagas de programas',
  capital_politico: 'Capital político',
  reserva: 'Reserva fiscal acumulada',
  emendas: 'Emendas disponíveis',
  cpi: 'CPIs no mandato',
  fichas_auditoria: 'Fichas de auditoria',
  mobilizacao: 'Mobilização',
  propostas: 'Propostas de preço',
};

export const FASES = { F1: 'Conjuntura', F2: 'Orçamento', F3: 'Execução', F4: 'Controle', F5: 'Crise', F6: 'Apuração' };

export const ETAPAS = {
  conjuntura: 'Conjuntura do ano',
  proposta: 'Proposta de orçamento',
  audiencia: 'Audiência pública',
  deliberacao: 'Deliberação da Câmara',
  execucao: 'Execução dos programas',
  declaracao: 'Declaração de entregas',
  acoes: 'Ações de controle',
  resposta_pedidos: 'Resposta aos pedidos de acesso',
  responsabilizacao: 'Responsabilização',
  sorteio: 'Sorteio da crise',
  resposta: 'Resposta à crise',
  julgamento: 'Julgamento das contas',
};

export const REGIMES = {
  sem_metas: 'Sem metas',
  metas_internas: 'Metas internas (feedback confidencial)',
  metas_com_punicao: 'Metas com punição',
  ranking_publico: 'Ranking público',
};
export const PUBLICACOES = { nao: 'Não publicar', basica: 'Publicação básica', acessivel: 'Publicação acessível (1 de transparência)' };
export const TIPOS_CARTA = { direto: 'Execução direta', contrato: 'Contrato', coproducao: 'Coprodução' };
// R-6.11: setores do Plano Diretor (1995) e quem é contratado
export const SETORES = {
  nucleo_estrategico: 'Núcleo estratégico',
  atividade_exclusiva: 'Atividade exclusiva do Estado',
  servico_nao_exclusivo: 'Serviço não exclusivo',
  producao_mercado: 'Produção para o mercado',
};
export const CONTRATADOS = { OS: 'Organização Social', empresa: 'Empresa' };
export const TIPOS_RISCO = { declaracao_a_maior: 'declaração a maior', gaming: 'gaming no indicador', irregularidade: 'irregularidade', passivo: 'passivo oculto', patronagem: 'patronagem nas nomeações' };
export const CARGOS = { saude: 'Cargo técnico da Saúde', educacao: 'Cargo técnico da Educação', mobilidade: 'Cargo técnico da Mobilidade', operacional: 'Bloco de cargos operacionais' };
export const FORMAS_NOMEACAO = { merito: 'Mérito', patronagem: 'Patronagem (aliados)' };
export const ORIGENS = { auditoria: 'auditoria', denuncia: 'denúncia', crise: 'crise', patronagem: 'nomeação por patronagem exposta pela transparência' };
export const MOTIVOS = { fim_do_mandato: 'Fim do mandato', derrota_coletiva: 'Derrota coletiva' };
export const STATUS = { em_andamento: 'Em andamento', encerrada: 'Mandato encerrado', derrota_coletiva: 'Derrota coletiva' };

/** "+2 Saúde fiscal, −1 Capacidade estatal". */
export function descreverEfeito(efeito = {}) {
  const partes = [];
  for (const [k, v] of Object.entries(efeito)) {
    if (typeof v === 'number' && v !== 0) partes.push(`${v > 0 ? '+' : '−'}${Math.abs(v)} ${TRILHAS[k] ?? k}`);
    else if (v === true) partes.push(k.replace(/_/g, ' '));
  }
  return partes.length ? partes.join(', ') : 'sem efeito nas trilhas';
}

export const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// R-8.6: o que conta como atender ao tema em evidência
const ACOES_FOCO = {
  reserva_fiscal: 'pôr ao menos 1 em reserva fiscal',
  medicao: 'investir em medição',
  publicacao_acessivel: 'publicar ao menos 2 programas em formato acessível',
  audiencia_acolhida: 'atender a uma audiência pública',
};
/** "executar um programa de mobilidade ou jogar Plano de contingência". */
export function descreverFoco(foco, catalogo) {
  const partes = (foco ?? []).map((o) => {
    if (o.area) return `executar um programa de ${AREAS[o.area] ?? o.area}`;
    if (o.carta) return `jogar "${catalogo.cartas.find((c) => c.id === o.carta)?.nome ?? o.carta}"`;
    return ACOES_FOCO[o.acao] ?? o.acao;
  });
  return partes.length <= 1 ? partes.join('') : `${partes.slice(0, -1).join(', ')} ou ${partes.at(-1)}`;
}
