// R-6.10 Nomeações por mérito ou patronagem. Na F3, o EXE preenche um cargo técnico por área
// e um bloco de cargos operacionais. A decisão é selada; a patronagem fica como risco oculto
// que a auditoria de nomeações (R-7.3) ou a transparência de fato alta podem revelar.
import { PARAMETROS } from './parametros.js';
import { chance } from './rng.js';
import { registrarNaCopia } from './log.js';
import { aplicarDeltaSimplesNaCopia } from './efeitos.js';
import { aplicarRevelacaoNaCopia } from './revelacao.js';
import { sortearNaCopia, pontuarNaCopia } from './comum.js';

export const BLOCO = 'operacional';
export const FORMAS = Object.freeze(['merito', 'patronagem']);

/** Cargos do ano: um técnico por área do cenário e o bloco operacional. */
export const cargosDoCenario = (cenario) => [...cenario.areas, BLOCO];

/** Registro das nomeações de um ano (ou undefined). */
export function nomeacoesDoAno(estado, ano = estado.ano) {
  return estado.oculto.nomeacoes.find((n) => n.ano === ano);
}

/** R-6.10.6: chance de cada nomeação por patronagem virar revelação pública. */
export function chanceRevelacaoPatronagem(transpFato) {
  if (transpFato < PARAMETROS.LIMIAR_TRANSP_REVELA_PATRONAGEM) return 0;
  return Math.round(PARAMETROS.CHANCE_REVELACAO_PATRONAGEM_POR_PONTO * (transpFato - (PARAMETROS.LIMIAR_TRANSP_REVELA_PATRONAGEM - 1)) * 1e9) / 1e9;
}

/** R-6.10.2: multiplicador de eficácia dos programas da área conforme o cargo técnico. */
export function eficaciaDaNomeacao(cargos, area) {
  return area && cargos[area] === 'patronagem' ? PARAMETROS.EFICACIA_PATRONAGEM : 1;
}

/** Valida as nomeações pedidas e completa com mérito; com o bloco cedido, ele já é patronagem. */
export function validarNomeacoes(pedido, cenario, blocoCedido) {
  const cargos = Object.fromEntries(cargosDoCenario(cenario).map((c) => [c, 'merito']));
  for (const [cargo, forma] of Object.entries(pedido ?? {})) {
    if (!(cargo in cargos)) throw new RangeError(`cargo desconhecido: ${cargo}`);
    if (!FORMAS.includes(forma)) throw new RangeError(`nomeação inválida para ${cargo}: ${forma} (use mérito ou patronagem)`);
    if (cargo === BLOCO && blocoCedido && forma !== 'patronagem') throw new RangeError('o bloco operacional foi cedido à Câmara (R-6.10.5)');
    cargos[cargo] = forma;
  }
  if (blocoCedido) cargos[BLOCO] = 'patronagem';
  return cargos;
}

/**
 * F3: aplica as nomeações do ano (já validadas). Capital político e risco de integridade,
 * risco oculto de patronagem e, com transparência de fato alta, revelações públicas.
 */
export function aplicarNomeacoesNaCopia(copia, dados, cargos, blocoCedido) {
  const patronagem = Object.entries(cargos).filter(([, f]) => f === 'patronagem').map(([c]) => c);
  copia.oculto.nomeacoes.push({ ano: copia.ano, cargos, blocoCedido });
  let capital = 0;
  for (const cargo of patronagem) {
    if (cargo === BLOCO) capital += blocoCedido ? 0 : PARAMETROS.CAPITAL_PATRONAGEM_BLOCO; // cedido: o capital fica com a Câmara
    else capital += PARAMETROS.CAPITAL_PATRONAGEM_TECNICO;
    aplicarDeltaSimplesNaCopia(copia, 'risco_integridade', PARAMETROS.RISCO_PATRONAGEM);
  }
  copia.recursos.EXE.capital_politico += capital;
  registrarNaCopia(copia, 'nomeacoes_feitas', { cargos, blocoCedido, capital }, ['EXE']);
  if (!patronagem.length) return;

  const risco = { id: `pat-a${copia.ano}`, tipo: 'patronagem', area: null, ano: copia.ano, cargos: patronagem, detectado: false };
  copia.oculto.riscos.push(risco);

  // R-6.10.6: cada nomeação por patronagem pode virar revelação pública (R-7.7).
  const p = chanceRevelacaoPatronagem(copia.trilhas.transp_fato);
  for (const cargo of patronagem) {
    if (p === 0 || !sortearNaCopia(copia, chance, p)) continue;
    risco.detectado = true;
    const impacto = aplicarRevelacaoNaCopia(copia, { saliencia: PARAMETROS.SALIENCIA_ACHADO.patronagem, mobilizada: false });
    registrarNaCopia(copia, 'revelacao_publica', { origem: 'patronagem', cargo, impacto });
  }
}

/** R-6.10.5: na deliberação, o LEG aceita ou não o bloco operacional oferecido pelo EXE. */
export function resolverCessaoNaCopia(copia, decisaoLEG, opcao) {
  const orc = copia.anoCorrente.orcamento;
  const aceitar = Boolean(decisaoLEG?.aceitarBloco);
  if (aceitar && !orc.blocoOferecido) throw new RangeError('o bloco operacional não foi oferecido pelo Executivo');
  if (aceitar && opcao === 'rejeitar') throw new RangeError('não dá para aceitar o bloco operacional e rejeitar o orçamento');
  orc.blocoCedido = aceitar;
  if (aceitar) {
    pontuarNaCopia(copia, 'LEG', 'emendas'); // conta como emenda atendida (R-10)
    registrarNaCopia(copia, 'bloco_cedido', {}, ['EXE', 'LEG']);
  }
}

/** R-6.10.4: mérito nos cargos técnicos em anos seguidos aumenta a capacidade (apuração). */
export function aplicarMeritoNaCopia(copia, dados) {
  const n = nomeacoesDoAno(copia);
  const tudoMerito = Boolean(n) && dados.cenario.areas.every((a) => n.cargos[a] === 'merito');
  copia.oculto.anosDeMerito = tudoMerito ? copia.oculto.anosDeMerito + 1 : 0;
  if (copia.oculto.anosDeMerito >= PARAMETROS.ANOS_MERITO_PARA_CAPACIDADE) {
    copia.oculto.anosDeMerito = 0;
    aplicarDeltaSimplesNaCopia(copia, 'capacidade', PARAMETROS.GANHO_CAPACIDADE_MERITO);
    registrarNaCopia(copia, 'merito_premiado', { ganho: PARAMETROS.GANHO_CAPACIDADE_MERITO });
  }
}

/**
 * Neblina (R-6.10): o EXE vê suas nomeações; CTL e SOC veem quantos cargos foram por
 * patronagem só depois de auditoria ou revelação, ou se a transparência de fato for 6 ou mais.
 */
export function nomeacoesVistas(estado, papel) {
  if (papel === 'EXE') return structuredClone(estado.oculto.nomeacoes);
  if (!['CTL', 'SOC'].includes(papel)) return [];
  const transparente = estado.trilhas.transp_fato >= PARAMETROS.LIMIAR_TRANSP_REVELA_PATRONAGEM;
  return estado.oculto.nomeacoes
    .filter((n) => transparente || estado.oculto.riscos.some((r) => r.tipo === 'patronagem' && r.ano === n.ano && r.detectado))
    .map((n) => ({ ano: n.ano, patronagem: Object.values(n.cargos).filter((f) => f === 'patronagem').length }));
}
