// Pontuação por papel (R-10), normalizada de 0 a 100 dentro do próprio papel.
import { PARAMETROS } from './parametros.js';

/** R-6.2 e R-10: entregas cumpridas de um programa = min(previstas, declaradas aceitas). */
export function entregasCumpridas(programa, riscos) {
  const realizadas = programa.detalhe.entregasRealizadas;
  const declaradas = programa.entregasDeclaradas ?? realizadas;
  const fraudeDetectada = riscos.some((r) => r.tipo === 'declaracao_a_maior' && r.programa === programa.id && r.detectado);
  const aceitas = fraudeDetectada ? Math.min(declaradas, realizadas) : declaradas;
  return Math.min(programa.entregasPrevistas, aceitas);
}

/** R-10: pontos brutos de cada papel, com o detalhamento usado no debriefing. */
export function pontosBrutos(estado, { reeleito = false } = {}) {
  const P = PARAMETROS.PONTOS;
  const pl = estado.placar;
  const entregas = estado.programas.reduce((s, p) => s + entregasCumpridas(p, estado.oculto.riscos), 0);
  const valorFinal = Object.values(estado.trilhas.valor).reduce((s, v) => s + v, 0);
  const ganhoTransp = Math.max(0, estado.trilhas.transp_fato - estado.mandato.transpFatoInicial);

  const detalhes = {
    EXE: { entregas, valorFinal, reeleito },
    LEG: { ...pl.LEG },
    CTL: { ...pl.CTL, ganhoTranspFato: ganhoTransp },
    SOC: { ...pl.SOC },
  };
  const brutos = {
    EXE: entregas * P.EXE.entrega + valorFinal * P.EXE.valor_final + (reeleito ? P.EXE.reeleicao : 0),
    LEG: pl.LEG.emendas * P.LEG.emenda + pl.LEG.julgamentos_coerentes * P.LEG.julgamento_coerente
      + pl.LEG.julgamentos_incoerentes * P.LEG.julgamento_incoerente + pl.LEG.cpi_com_achado * P.LEG.cpi_com_achado,
    CTL: pl.CTL.achados * P.CTL.achado + pl.CTL.sancoes * P.CTL.sancao + ganhoTransp * P.CTL.ganho_transp_fato
      + pl.CTL.auditorias_sem_achado * P.CTL.auditoria_sem_achado,
    SOC: pl.SOC.audiencias_atendidas * P.SOC.audiencia_atendida + pl.SOC.denuncias_comprovadas * P.SOC.denuncia_comprovada
      + pl.SOC.coproducoes * P.SOC.coproducao,
  };
  if (estado.papeis.PAR) {
    const limpos = estado.programas.filter((p) => p.contratoPAR && !p.sancionado);
    const precoBaixo = limpos.filter((p) => p.detalhe?.preco === 'baixo').length;
    detalhes.PAR = { contratosSemSancao: limpos.length, precoBaixoSemSancao: precoBaixo };
    brutos.PAR = limpos.length * P.PAR.contrato_sem_sancao + precoBaixo * P.PAR.preco_baixo_sem_sancao;
  }
  return { brutos, detalhes };
}

/** R-10: normaliza para 0..100 com a referência do papel. */
export function normalizar(papel, bruto) {
  const ref = PARAMETROS.REFERENCIA_PONTUACAO[papel];
  return Math.max(0, Math.min(100, Math.round((100 * bruto) / ref)));
}

/** R-10: pontuação final de todos os papéis em jogo. */
export function calcularPontuacao(estado, opcoes = {}) {
  const { brutos, detalhes } = pontosBrutos(estado, opcoes);
  return Object.fromEntries(Object.keys(brutos).map((papel) => [
    papel,
    { bruto: brutos[papel], normalizado: normalizar(papel, brutos[papel]), detalhes: detalhes[papel] },
  ]));
}

/** Papéis com a maior pontuação normalizada; nenhum se a condição coletiva falhar (R-9.5). */
export function vencedores(pontuacao, vitoriaColetivaPossivel) {
  if (!vitoriaColetivaPossivel) return [];
  const max = Math.max(...Object.values(pontuacao).map((p) => p.normalizado));
  return Object.keys(pontuacao).filter((papel) => pontuacao[papel].normalizado === max);
}
