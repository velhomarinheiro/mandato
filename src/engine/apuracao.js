// F6 Apuração (R-9.1) e julgamento das contas (R-9.2).
import { PARAMETROS } from './parametros.js';
import { registrarNaCopia } from './log.js';
import { calcularIndicadores, bonusGaming, incentivoGamingNaArea } from './indicadores.js';
import { aplicarDeltaSimplesNaCopia } from './efeitos.js';
import { buscarCarta, programasDoAno, pontuarNaCopia } from './comum.js';
import { avaliarAtencaoNaCopia } from './atencao.js';
import { aplicarMeritoNaCopia } from './nomeacoes.js';

/** R-9.1 passo 1: efeitos de valor que vencem neste ano (programas e metas do ano anterior). */
function aplicarEfeitosDeValorNaCopia(copia) {
  const vencidos = copia.oculto.efeitosPendentes.filter((e) => e.anoAplicacao === copia.ano);
  for (const e of vencidos) aplicarDeltaSimplesNaCopia(copia, `valor.${e.area}`, e.delta);
  copia.oculto.efeitosPendentes = copia.oculto.efeitosPendentes.filter((e) => e.anoAplicacao !== copia.ano);
  return vencidos;
}

/** R-9.1 passo 2: transparência do ano (R-6.3) e efeitos extras das cartas efetivas. */
function aplicarEfeitosDoAnoNaCopia(copia, dados) {
  for (const p of programasDoAno(copia)) {
    if (p.publicacao === 'basica' || p.publicacao === 'acessivel') aplicarDeltaSimplesNaCopia(copia, 'transp_direito', 1);
    if (p.publicacao === 'acessivel') aplicarDeltaSimplesNaCopia(copia, 'transp_fato', 1);
    const carta = buscarCarta(dados, p.carta);
    const efetivo = !carta.exige_soc || p.coproduzido;
    if (efetivo) {
      for (const [chave, delta] of Object.entries(carta.efeitos_extras ?? {})) aplicarDeltaSimplesNaCopia(copia, chave, delta);
    }
  }
  if (copia.anoCorrente.publicacoesBasicas > PARAMETROS.LIMITE_PUBLICACOES_BASICAS) {
    aplicarDeltaSimplesNaCopia(copia, 'transp_fato', -1);                          // sobrecarga informacional
  }
}

/**
 * R-9.6: a poupança do ano recupera Saúde Fiscal. Conforme a regra do cenário,
 * contam a reserva depositada no ano e/ou as sobras dos envelopes não gastos.
 */
export function recuperacaoFiscal({ reserva, sobra }, regra) {
  if (!regra) return 0;
  const base = (regra.conta_reserva ? reserva : 0) + (regra.conta_sobra ? sobra : 0);
  return Math.floor(base / regra.divisor);
}

const ENVELOPES_GASTAVEIS = ['saude', 'educacao', 'mobilidade', 'transparencia'];

function aplicarRecuperacaoFiscalNaCopia(copia, dados) {
  const orc = copia.anoCorrente.orcamento;
  if (!orc.aprovado) return;
  const reserva = orc.aprovado.reserva;
  const sobra = ENVELOPES_GASTAVEIS.reduce((s, e) => s + (orc.saldo?.[e] ?? 0), 0);
  const ganho = recuperacaoFiscal({ reserva, sobra }, dados.cenario.recuperacao_fiscal);
  if (ganho > 0) aplicarDeltaSimplesNaCopia(copia, 'fiscal', ganho);
  registrarNaCopia(copia, 'recuperacao_fiscal', { reserva, sobra, ganho });
}

/** R-9.1 passo 3: indicadores com ruído (R-3.3) e gaming não detectado do ano (R-3.4). */
function recalcularIndicadoresNaCopia(copia, dados) {
  const bonusPorArea = {};
  for (const area of dados.cenario.areas) {
    const gamingAtivo = copia.oculto.riscos.some((r) => r.tipo === 'gaming' && r.area === area && r.ano === copia.ano && !r.detectado);
    bonusPorArea[area] = gamingAtivo
      ? bonusGaming(copia.oculto.perfis[area], copia.metas[area], incentivoGamingNaArea(copia.programas, dados.cartas, area, copia.ano))
      : 0;
  }
  const r = calcularIndicadores(copia.rng, copia.trilhas.valor, dados.cenario.areas, { margem: copia.anoCorrente.margem, bonusPorArea });
  copia.rng = r.rng;
  copia.indicadores = r.indicadores;
}

/** R-9.1 passos 1 a 4, executados ao entrar na F6. */
export function apurarAnoNaCopia(copia, dados) {
  const vencidos = aplicarEfeitosDeValorNaCopia(copia);
  aplicarEfeitosDoAnoNaCopia(copia, dados);
  avaliarAtencaoNaCopia(copia, dados); // R-8.6
  aplicarMeritoNaCopia(copia, dados); // R-6.10.4
  aplicarRecuperacaoFiscalNaCopia(copia, dados);
  recalcularIndicadoresNaCopia(copia, dados);

  // Passo 4: Relatório Anual por papel, respeitando a neblina (R-3.6)
  const publico = Object.fromEntries(PARAMETROS.TRILHAS_VISIVEIS.map((t) => [t, copia.trilhas[t]]));
  registrarNaCopia(copia, 'relatorio_anual', { trilhas: publico, indicadores: copia.indicadores, margem: copia.anoCorrente.margem });
  registrarNaCopia(copia, 'relatorio_anual_controle', { risco_integridade: copia.trilhas.risco_integridade }, ['CTL']);
  registrarNaCopia(copia, 'relatorio_anual_arbitro', { valor: copia.trilhas.valor, efeitosAplicados: vencidos, confianca_civica: copia.oculto.confianca_civica }, ['ARB']);
}

/** R-9.2: o julgamento é coerente se rejeitar com achado sancionado ou aprovar sem achado. */
export function julgamentoCoerente(decisao, revelacoesDoAno) {
  const houveAchado = revelacoesDoAno.length > 0;
  const houveAchadoSancionado = revelacoesDoAno.some((r) => r.sancionadaPor.length > 0);
  if (decisao === 'rejeitar') return houveAchadoSancionado;
  return !houveAchado;
}

/** Etapa F6/julgamento: o LEG aprova ou rejeita as contas (R-9.2). */
export function resolverJulgamento(copia, dados, decisoes) {
  const contas = decisoes.LEG?.contas ?? 'aprovar';
  if (!['aprovar', 'rejeitar'].includes(contas)) throw new RangeError(`julgamento inválido: ${contas}`);
  if (contas === 'rejeitar') aplicarDeltaSimplesNaCopia(copia, 'legitimidade', -1);
  const coerente = julgamentoCoerente(contas, copia.anoCorrente.controle.revelacoes);
  pontuarNaCopia(copia, 'LEG', coerente ? 'julgamentos_coerentes' : 'julgamentos_incoerentes');
  copia.anoCorrente.julgamento = { contas, coerente };
  registrarNaCopia(copia, 'contas_julgadas', { contas });
  registrarNaCopia(copia, 'julgamento_avaliado', { coerente }, ['LEG']);
}
