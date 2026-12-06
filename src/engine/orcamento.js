// F1 Conjuntura e F2 Orçamento (R-5).
import { PARAMETROS } from './parametros.js';
import { calcularRecursos } from './recursos.js';
import { publicarBoletimNaCopia } from './crises.js';
import { anunciarTemaNaCopia } from './atencao.js';
import { resolverCessaoNaCopia } from './nomeacoes.js';
import { registrarNaCopia } from './log.js';
import { aplicarDeltaSimplesNaCopia } from './efeitos.js';
import {
  novoAnoCorrente,
  pendentesVazios,
  exigirInteiroNaoNegativo,
  verificarLimiteDeAcoes,
  registrarAcoesNaCopia,
  gastarRecursoNaCopia,
  pontuarNaCopia,
} from './comum.js';

// ---------------------------------------------------------------- F1

/**
 * Etapa F1/conjuntura: renova os recursos (R-4), aplica o que ficou pendente do ano
 * anterior (pressão de controle, vagas, dívida, mobilização perdida, ranking forçado)
 * e publica o Boletim Municipal (R-5.1).
 */
export function resolverConjuntura(copia, dados) {
  const { cenario } = dados;
  const pend = copia.pendentes;
  const recursos = calcularRecursos(copia, cenario, copia.recursos);
  const minimo = cenario.recursos_anuais.EXE.orcamento_minimo;
  recursos.EXE.orcamento = Math.max(minimo, recursos.EXE.orcamento - pend.dividaOrcamento);        // R-8.5
  recursos.EXE.limite_programas = Math.max(PARAMETROS.LIMITE_PROGRAMAS_MINIMO, recursos.EXE.limite_programas - pend.vagasPerdidas); // R-7.5
  recursos.SOC.mobilizacao = Math.max(0, recursos.SOC.mobilizacao - copia.oculto.mobilizacaoPerdida); // R-7.8
  copia.recursos = recursos;

  copia.anoCorrente = novoAnoCorrente({ pressaoControle: pend.pressaoControle, forcaRanking: pend.forcaRanking });
  copia.pendentes = pendentesVazios();
  copia.oculto.mobilizacaoPerdida = 0;

  registrarNaCopia(copia, 'recursos_renovados', { recursos }, ['ARB']);
  for (const papel of Object.keys(copia.papeis)) {
    registrarNaCopia(copia, 'recursos_do_ano', { recursos: recursos[papel] }, [papel]);
  }
  if (pend.pressaoControle) registrarNaCopia(copia, 'pressao_de_controle_ativa', {});
  publicarBoletimNaCopia(copia, dados);
  anunciarTemaNaCopia(copia); // R-8.6
}

// ---------------------------------------------------------------- F2

/** R-5.2: valida a proposta (envelopes inteiros não negativos que somam o orçamento do ano). */
export function validarProposta(proposta, total) {
  if (!proposta || typeof proposta !== 'object') throw new RangeError('proposta de orçamento ausente');
  for (const chave of Object.keys(proposta)) {
    if (!PARAMETROS.ENVELOPES.includes(chave)) throw new RangeError(`envelope desconhecido: ${chave}`);
  }
  const completa = Object.fromEntries(PARAMETROS.ENVELOPES.map((e) => [e, proposta[e] ?? 0]));
  for (const [e, v] of Object.entries(completa)) exigirInteiroNaoNegativo(v, `envelope ${e}`);
  const soma = Object.values(completa).reduce((s, v) => s + v, 0);
  if (soma !== total) throw new RangeError(`a proposta deve somar ${total}, soma ${soma} (R-5.2)`);
  return completa;
}

/** Proposta usada quando o EXE não decide: orçamento dividido igualmente entre as áreas. */
export function propostaPadrao(total, areas) {
  const proposta = Object.fromEntries(PARAMETROS.ENVELOPES.map((e) => [e, 0]));
  areas.forEach((a, i) => {
    proposta[a] = Math.floor(total / areas.length) + (i < total % areas.length ? 1 : 0);
  });
  return proposta;
}

/** R-5.3: corta a proposta para a fração dada do total, arredondado para baixo (maiores restos). */
export function cortarProporcional(proposta, fracao) {
  const total = Object.values(proposta).reduce((s, v) => s + v, 0);
  const alvo = Math.floor(total * fracao);
  const partes = PARAMETROS.ENVELOPES.map((e, i) => {
    const exato = (proposta[e] ?? 0) * fracao;
    return { e, i, base: Math.floor(exato), resto: exato - Math.floor(exato) };
  });
  let falta = alvo - partes.reduce((s, p) => s + p.base, 0);
  const ordem = [...partes].sort((a, b) => b.resto - a.resto || a.i - b.i);
  for (const p of ordem) {
    if (falta <= 0) break;
    if (p.resto > 0) { p.base += 1; falta -= 1; }
  }
  return Object.fromEntries(partes.map((p) => [p.e, p.base]));
}

/** Etapa F2/proposta: o EXE entrega a proposta selada; a SOC pode convocar audiência (R-5.2, R-5.4). */
export function resolverProposta(copia, dados, decisoes) {
  const total = copia.recursos.EXE.orcamento;
  const proposta = decisoes.EXE?.proposta === undefined
    ? propostaPadrao(total, dados.cenario.areas)
    : validarProposta(decisoes.EXE.proposta, total);
  copia.anoCorrente.orcamento.proposta = proposta;
  copia.anoCorrente.orcamento.blocoOferecido = Boolean(decisoes.EXE?.cederBloco); // R-6.10.5
  registrarNaCopia(copia, 'proposta_orcamento', { proposta, blocoOferecido: copia.anoCorrente.orcamento.blocoOferecido }, ['EXE', 'LEG']);

  const area = decisoes.SOC?.audiencia;
  if (area !== undefined && area !== null) {
    if (!dados.cenario.areas.includes(area)) throw new RangeError(`área inválida para audiência: ${area}`);
    verificarLimiteDeAcoes(copia, 'SOC', 1);
    gastarRecursoNaCopia(copia, 'SOC', 'mobilizacao', PARAMETROS.CUSTO_AUDIENCIA);
    registrarAcoesNaCopia(copia, 'SOC', 1);
    copia.anoCorrente.audiencia = { area, atendida: null };
    registrarNaCopia(copia, 'audiencia_convocada', { area });
  }
}

/** Etapa F2/audiência: o EXE remaneja ao menos 1 para a área pedida ou ignora (R-5.4). */
export function resolverAudiencia(copia, dados, decisoes) {
  const aud = copia.anoCorrente.audiencia;
  const proposta = copia.anoCorrente.orcamento.proposta;
  const r = decisoes.EXE?.remanejar;
  if (r) {
    exigirInteiroNaoNegativo(r.quantidade, 'quantidade remanejada');
    if (r.quantidade < 1) throw new RangeError('remanejar exige ao menos 1 (R-5.4)');
    if (!PARAMETROS.ENVELOPES.includes(r.de) || r.de === aud.area) throw new RangeError(`origem inválida para remanejar: ${r.de}`);
    if (proposta[r.de] < r.quantidade) throw new RangeError(`envelope ${r.de} não tem ${r.quantidade} para remanejar`);
    proposta[r.de] -= r.quantidade;
    proposta[aud.area] += r.quantidade;
    aud.atendida = true;
    aplicarDeltaSimplesNaCopia(copia, 'legitimidade', 1);
    pontuarNaCopia(copia, 'SOC', 'audiencias_atendidas');
  } else {
    aud.atendida = false;
    aplicarDeltaSimplesNaCopia(copia, 'confianca_civica', -1);
    copia.mandato.audienciasIgnoradas += 1;
  }
  registrarNaCopia(copia, 'audiencia_resolvida', { area: aud.area, atendida: aud.atendida });
  registrarNaCopia(copia, 'proposta_orcamento', { proposta }, ['EXE', 'LEG']);
}

/** Etapa F2/deliberação: o LEG aprova, aprova com emendas ou rejeita (R-5.3). */
export function resolverDeliberacao(copia, dados, decisoes) {
  const orc = copia.anoCorrente.orcamento;
  const proposta = orc.proposta;
  const opcao = decisoes.LEG?.opcao ?? 'aprovar';
  let aprovado;
  let cortes = {};
  if (opcao === 'aprovar') {
    aprovado = { ...proposta };
  } else if (opcao === 'emendas') {
    cortes = decisoes.LEG.cortes ?? {};
    aprovado = { ...proposta };
    let n = 0;
    for (const [e, q] of Object.entries(cortes)) {
      if (!PARAMETROS.ENVELOPES.includes(e)) throw new RangeError(`envelope desconhecido: ${e}`);
      exigirInteiroNaoNegativo(q, `emenda em ${e}`);
      if (aprovado[e] < q) throw new RangeError(`emenda maior que o envelope ${e}`);
      aprovado[e] -= q;
      n += q;
    }
    if (n < 1) throw new RangeError('aprovar com emendas exige ao menos 1 emenda');
    gastarRecursoNaCopia(copia, 'LEG', 'emendas', n);
    pontuarNaCopia(copia, 'LEG', 'emendas', n);
    aplicarDeltaSimplesNaCopia(copia, 'legitimidade', n * PARAMETROS.LEGITIMIDADE_POR_EMENDA); // P13
  } else if (opcao === 'rejeitar') {
    aprovado = cortarProporcional(proposta, PARAMETROS.FRACAO_ORCAMENTO_REJEITADO);
  } else {
    throw new RangeError(`opção de deliberação inválida: ${opcao}`);
  }

  resolverCessaoNaCopia(copia, decisoes.LEG, opcao); // R-6.10.5
  orc.deliberacao = opcao;
  orc.aprovado = aprovado;
  copia.recursos.EXE.reserva += aprovado.reserva;                         // R-4: a reserva acumula
  copia.anoCorrente.margem = aprovado.medicao >= PARAMETROS.CUSTO_MEDICAO  // R-3.3
    ? PARAMETROS.MARGEM_ERRO_COM_MEDICAO
    : PARAMETROS.MARGEM_ERRO_PADRAO;
  orc.saldo = { ...aprovado, reserva: 0, medicao: 0 };
  registrarNaCopia(copia, 'orcamento_aprovado', { opcao, proposta, cortes, aprovado });
}
