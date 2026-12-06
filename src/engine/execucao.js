// F3 Execução (R-6).
import { PARAMETROS } from './parametros.js';
import { chance } from './rng.js';
import { registrarNaCopia } from './log.js';
import { bonusGaming, incentivoGamingNaArea } from './indicadores.js';
import { aplicarDeltaSimplesNaCopia } from './efeitos.js';
import { validarNomeacoes, aplicarNomeacoesNaCopia, eficaciaDaNomeacao } from './nomeacoes.js';
import {
  sortearNaCopia,
  buscarCarta,
  exigirLista,
  verificarLimiteDeAcoes,
  registrarAcoesNaCopia,
  gastarRecursoNaCopia,
  pontuarNaCopia,
} from './comum.js';

/** R-6.4: efeito do regime de metas no valor real da área no ano seguinte. */
export function efeitoDoRegime(regime, perfil) {
  if (regime === 'metas_internas') {
    return PARAMETROS.PERFIS_QUE_RESPONDEM_A_METAS_INTERNAS.includes(perfil) ? PARAMETROS.EFEITO_REGIME.metas_internas : 0;
  }
  return PARAMETROS.EFEITO_REGIME[regime];
}

/** R-6.5: multiplicador de eficácia do programa. */
export function eficacia(capacidade, pressaoControle) {
  let mult = capacidade >= PARAMETROS.LIMIAR_CAPACIDADE_EFICAZ ? 1 : PARAMETROS.EFICACIA_CAPACIDADE_BAIXA;
  if (pressaoControle) mult *= PARAMETROS.EFICACIA_PRESSAO_CONTROLE;
  return mult;
}

/** R-6.5: efeito de valor após a eficácia, arredondado para baixo. */
export function efeitoDeValorEficaz(efeitoBase, capacidade, pressaoControle, multNomeacao = 1) {
  return Math.floor(efeitoBase * eficacia(capacidade, pressaoControle) * multNomeacao); // R-6.10.2 acumula com R-6.5
}

/** R-6.1, R-7.4, R-6.9: custo em orçamento de uma carta no ano. */
export function custoDaCarta(carta, { pressaoControle, precoBaixo }) {
  return Math.max(0, carta.custo_orcamento + (pressaoControle ? 1 : 0) - (precoBaixo ? 1 : 0));
}

/** R-6.3, R-6.9: risco efetivo da carta (0..3). */
export function riscoDaCarta(carta, { publicacao, precoBaixo }) {
  const r = carta.risco + (precoBaixo ? 1 : 0) - (publicacao === 'acessivel' ? 1 : 0);
  return Math.min(PARAMETROS.RISCO_CARTA_MAX, Math.max(0, r));
}

function validarMetas(copia, dados, metas) {
  const novas = { ...copia.metas };
  for (const [area, regime] of Object.entries(metas ?? {})) {
    if (!dados.cenario.areas.includes(area)) throw new RangeError(`área inválida: ${area}`);
    if (!PARAMETROS.REGIMES.includes(regime)) throw new RangeError(`regime de metas inválido: ${regime}`);
    novas[area] = regime;
  }
  if (copia.anoCorrente.forcaRanking && !Object.values(novas).includes('ranking_publico')) {
    throw new RangeError('o financiador exige ranking público em ao menos uma área este ano');
  }
  return novas;
}

function escolherFonte(saldo, areas, carta, fonte) {
  if (carta.area) {
    if (fonte !== undefined && fonte !== carta.area) throw new RangeError(`carta de área paga só pelo envelope ${carta.area}`);
    return carta.area;
  }
  if (fonte !== undefined) {
    if (!areas.includes(fonte)) throw new RangeError(`fonte inválida para carta transversal: ${fonte}`);
    return fonte;
  }
  return [...areas].sort((a, b) => saldo[b] - saldo[a] || areas.indexOf(a) - areas.indexOf(b))[0];
}

/**
 * Etapa F3/execução. Decisões simultâneas e seladas:
 * - EXE: { programas: [{ carta, publicacao, emergencial, entregasPrevistas, fonte }], metas, favorecimentos, nomeacoes }
 * - SOC: { adesoes: [idDeCarta] }  (R-6.8)
 * - PAR: { precoBaixo: [idDeCarta] } (R-6.9)
 */
export function resolverExecucao(copia, dados, decisoes) {
  const ano = copia.ano;
  const ac = copia.anoCorrente;
  const exe = decisoes.EXE ?? {};
  const pedidos = exigirLista(exe.programas, 'programas');
  const favorecimentos = exe.favorecimentos ?? 0;
  if (!Number.isInteger(favorecimentos) || favorecimentos < 0) throw new RangeError('favorecimentos inválidos');

  // R-6.4: regime de metas (configuração, não conta como ação)
  const metas = validarMetas(copia, dados, exe.metas);
  // R-6.10: nomeações (configuração, não conta como ação)
  const blocoCedido = ac.orcamento.blocoCedido;
  const cargos = validarNomeacoes(exe.nomeacoes, dados.cenario, blocoCedido);

  // R-4.1: cartas, contratações emergenciais e favorecimentos contam como ações
  const emergenciais = pedidos.filter((p) => p.emergencial).length;
  verificarLimiteDeAcoes(copia, 'EXE', pedidos.length + emergenciais + favorecimentos);

  // R-6.1: limite de programas simultâneos (vagas)
  const ids = pedidos.map((p) => p.carta);
  if (new Set(ids).size !== ids.length) throw new RangeError('cada carta só pode ser jogada uma vez por ano');
  const cartas = ids.map((id) => buscarCarta(dados, id));
  const vagas = cartas.reduce((s, c) => s + c.custo_capacidade, 0);
  if (vagas > copia.recursos.EXE.limite_programas) {
    throw new RangeError(`programas ocupam ${vagas} vagas; limite é ${copia.recursos.EXE.limite_programas} (R-6.1)`);
  }

  // R-6.8: adesões seladas da SOC
  const adesoes = exigirLista(decisoes.SOC?.adesoes, 'adesões');
  for (const id of adesoes) {
    if (!buscarCarta(dados, id).exige_soc) throw new RangeError(`a carta ${id} não é de coprodução`);
  }
  if (new Set(adesoes).size !== adesoes.length) throw new RangeError('adesão repetida');
  verificarLimiteDeAcoes(copia, 'SOC', adesoes.length);
  if (adesoes.length > copia.recursos.SOC.mobilizacao) throw new RangeError('mobilização insuficiente para as adesões');

  // R-6.9: propostas seladas do PAR
  const precoBaixo = copia.papeis.PAR ? exigirLista(decisoes.PAR?.precoBaixo, 'preço baixo') : [];
  for (const id of precoBaixo) {
    if (buscarCarta(dados, id).tipo !== 'contrato') throw new RangeError(`a carta ${id} não é de contrato`);
  }
  if (precoBaixo.length) {
    gastarRecursoNaCopia(copia, 'PAR', 'propostas', precoBaixo.length);
    registrarAcoesNaCopia(copia, 'PAR', precoBaixo.length);
  }

  copia.metas = metas;
  const saldo = ac.orcamento.saldo;
  const programasNovos = [];
  let coproduzidos = 0;

  pedidos.forEach((pedido, i) => {
    const carta = cartas[i];
    const publicacao = pedido.publicacao ?? 'nao';
    if (!PARAMETROS.PUBLICACOES.includes(publicacao)) throw new RangeError(`publicação inválida: ${publicacao}`);
    const baixo = precoBaixo.includes(carta.id);
    const custo = custoDaCarta(carta, { pressaoControle: ac.pressaoControle, precoBaixo: baixo });
    const fonte = escolherFonte(saldo, dados.cenario.areas, carta, pedido.fonte);
    if (saldo[fonte] < custo) throw new RangeError(`orçamento insuficiente em ${fonte} para ${carta.id}: custa ${custo}, há ${saldo[fonte]}`);
    saldo[fonte] -= custo;
    if (publicacao === 'acessivel') {
      if (saldo.transparencia < PARAMETROS.CUSTO_PUBLICACAO_ACESSIVEL) {
        throw new RangeError('publicação acessível exige 1 no envelope de transparência (R-6.3)');
      }
      saldo.transparencia -= PARAMETROS.CUSTO_PUBLICACAO_ACESSIVEL;
    }
    if (publicacao === 'basica') ac.publicacoesBasicas += 1;

    const emergencial = Boolean(pedido.emergencial);
    const entregasRealizadas = carta.entregas_base * (emergencial ? 2 : 1);       // R-6.6
    if (emergencial) aplicarDeltaSimplesNaCopia(copia, 'risco_integridade', PARAMETROS.RISCO_CONTRATACAO_EMERGENCIAL);
    const entregasPrevistas = pedido.entregasPrevistas ?? entregasRealizadas;      // R-6.2
    if (!Number.isInteger(entregasPrevistas) || entregasPrevistas < 0) throw new RangeError('entregas previstas inválidas');

    const coproduzido = carta.exige_soc ? adesoes.includes(carta.id) : null;      // R-6.8
    if (coproduzido) {
      coproduzidos += 1;
      pontuarNaCopia(copia, 'SOC', 'coproducoes');
    }
    const efetivo = !carta.exige_soc || coproduzido;

    const id = `a${ano}-${carta.id}`;
    const risco = riscoDaCarta(carta, { publicacao, precoBaixo: baixo });
    const programa = {
      id,
      ano,
      carta: carta.id,
      area: carta.area,
      tipo: carta.tipo,
      publicacao,
      emergencial,
      coproduzido,
      contratoPAR: Boolean(copia.papeis.PAR) && carta.tipo === 'contrato',
      entregasPrevistas,
      entregasDeclaradas: null,
      auditado: false,
      sancionado: false,
      detalheVisivel: publicacao === 'acessivel' ? ['CTL', 'SOC'] : [],            // R-3.6
      detalhe: { custo, fonte, risco, entregasRealizadas, preco: baixo ? 'baixo' : 'normal' },
    };
    copia.programas.push(programa);
    programasNovos.push(programa);

    // R-3.5 e R-6.5: efeito de valor no ano seguinte
    if (carta.area && efetivo && carta.efeito_valor > 0) {
      const delta = efeitoDeValorEficaz(carta.efeito_valor, copia.trilhas.capacidade, ac.pressaoControle, eficaciaDaNomeacao(cargos, carta.area));
      if (delta > 0) copia.oculto.efeitosPendentes.push({ anoAplicacao: ano + 1, area: carta.area, delta, origem: id });
    }

    // Risco da carta: chance de irregularidade oculta
    if (risco > 0 && sortearNaCopia(copia, chance, risco * PARAMETROS.CHANCE_IRREGULARIDADE_POR_RISCO)) {
      copia.oculto.riscos.push({ id: `irr-${id}`, tipo: 'irregularidade', programa: id, area: carta.area, ano, detectado: false });
    }
  });

  if (coproduzidos) {
    gastarRecursoNaCopia(copia, 'SOC', 'mobilizacao', coproduzidos * PARAMETROS.CUSTO_ADESAO);
  }
  registrarAcoesNaCopia(copia, 'SOC', adesoes.length);

  // R-6.10: nomeações do ano
  aplicarNomeacoesNaCopia(copia, dados, cargos, blocoCedido);

  // R-6.7: favorecimento em contratos e alocações (nomeações ficam na R-6.10)
  if (favorecimentos) {
    copia.recursos.EXE.capital_politico += favorecimentos;
    aplicarDeltaSimplesNaCopia(copia, 'risco_integridade', favorecimentos * PARAMETROS.RISCO_FAVORECIMENTO);
    registrarNaCopia(copia, 'favorecimento', { quantidade: favorecimentos }, ['EXE']);
  }
  registrarAcoesNaCopia(copia, 'EXE', pedidos.length + emergenciais + favorecimentos);

  // R-6.4 e R-3.4: efeito das metas no ano seguinte e gaming oculto neste ano
  for (const area of dados.cenario.areas) {
    const perfil = copia.oculto.perfis[area];
    const efeito = efeitoDoRegime(metas[area], perfil);
    if (efeito > 0) copia.oculto.efeitosPendentes.push({ anoAplicacao: ano + 1, area, delta: efeito, origem: `metas-${area}` });
    if (bonusGaming(perfil, metas[area], incentivoGamingNaArea(copia.programas, dados.cartas, area, ano)) > 0) {
      copia.oculto.riscos.push({ id: `gam-${area}-a${ano}`, tipo: 'gaming', area, ano, detectado: false });
    }
  }
  ac.forcaRanking = false;

  registrarNaCopia(copia, 'metas_definidas', { metas });
  registrarNaCopia(copia, 'programas_executados', {
    programas: programasNovos.map((p) => ({ id: p.id, carta: p.carta, area: p.area, publicacao: p.publicacao, coproduzido: p.coproduzido, entregasPrevistas: p.entregasPrevistas })),
  });
  registrarNaCopia(copia, 'programas_detalhe', { programas: programasNovos.map((p) => ({ id: p.id, ...p.detalhe })) }, ['EXE']);
  if (adesoes.length) registrarNaCopia(copia, 'adesoes_soc', { adesoes }, ['SOC']);
  if (precoBaixo.length) registrarNaCopia(copia, 'propostas_par', { precoBaixo }, ['PAR']);
}
