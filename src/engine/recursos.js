// Recursos por papel e por ano (R-4).
import { PARAMETROS } from './parametros.js';

/** R-4: orçamento do EXE = base + (fiscal − 5), com mínimo do cenário. */
export function orcamentoAnual(fiscal, cenario) {
  const { orcamento_base, orcamento_minimo } = cenario.recursos_anuais.EXE;
  return Math.max(orcamento_minimo, orcamento_base + (fiscal - PARAMETROS.FISCAL_REFERENCIA_ORCAMENTO));
}

/** R-4: limite de programas simultâneos = ⌊capacidade ÷ 2⌋, mínimo 1. */
export function limiteProgramas(capacidade) {
  return Math.max(
    PARAMETROS.LIMITE_PROGRAMAS_MINIMO,
    Math.floor(capacidade / PARAMETROS.DIVISOR_LIMITE_PROGRAMAS),
  );
}

/** R-4: mobilização da SOC = base + ⌊confiança cívica ÷ 4⌋. */
export function mobilizacaoAnual(confiancaCivica, cenario) {
  return cenario.recursos_anuais.SOC.mobilizacao_base + Math.floor(confiancaCivica / PARAMETROS.DIVISOR_MOBILIZACAO);
}

/**
 * R-4: recursos do ano, calculados a partir das trilhas e do parâmetro oculto.
 * Sobras não acumulam, exceto a reserva do EXE; a CPI vale uma por mandato.
 * `anteriores` é null na criação da partida.
 */
export function calcularRecursos(estado, cenario, anteriores = null) {
  const r = cenario.recursos_anuais;
  const recursos = {
    EXE: {
      orcamento: orcamentoAnual(estado.trilhas.fiscal, cenario),
      limite_programas: limiteProgramas(estado.trilhas.capacidade),
      capital_politico: r.EXE.capital_politico,
      reserva: anteriores?.EXE.reserva ?? 0,
    },
    LEG: { emendas: r.LEG.emendas, cpi: anteriores?.LEG.cpi ?? r.LEG.cpi_por_mandato },
    CTL: { fichas_auditoria: r.CTL.fichas_auditoria },
    SOC: { mobilizacao: mobilizacaoAnual(estado.oculto.confianca_civica, cenario) },
  };
  if (estado.papeis.PAR) recursos.PAR = { propostas: r.PAR.propostas };
  return recursos;
}

/** R-4: renova os recursos no início do ano (F1). Devolve novo estado. */
export function renovarRecursos(estado, cenario) {
  const novo = structuredClone(estado);
  novo.recursos = calcularRecursos(novo, cenario, novo.recursos);
  return novo;
}
