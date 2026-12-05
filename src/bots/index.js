// Bots por papel e perfil (R-11). Cada bot recebe só a visão do seu papel (R-11.4)
// e o menu de ações legais do motor (R-11.1), e devolve decisão + explicação (R-11.3).
import { visaoDoPapel } from '../engine/visao.js';
import { acoesLegais } from '../engine/acoes.js';
import { etapaAtual, resolverEtapa } from '../engine/fases.js';
import { decidirEXE, PERFIS_EXE } from './exe.js';
import { decidirLEG, PERFIS_LEG } from './leg.js';
import { decidirCTL, PERFIS_CTL } from './ctl.js';
import { decidirSOC, PERFIS_SOC } from './soc.js';
import { decidirPAR, PERFIS_PAR } from './par.js';

/** R-11.2: dois perfis por papel. */
export const PERFIS = Object.freeze({
  EXE: PERFIS_EXE,
  LEG: PERFIS_LEG,
  CTL: PERFIS_CTL,
  SOC: PERFIS_SOC,
  PAR: PERFIS_PAR,
});

export const BOTS = Object.freeze({ EXE: decidirEXE, LEG: decidirLEG, CTL: decidirCTL, SOC: decidirSOC, PAR: decidirPAR });

/** Decisão de um bot a partir da visão do papel. Devolve null se o papel não decide agora. */
export function decidirBot(visao, dados, perfil) {
  const menu = acoesLegais(visao, dados);
  if (!menu) return null;
  if (!PERFIS[visao.papel].includes(perfil)) throw new RangeError(`perfil desconhecido para ${visao.papel}: ${perfil}`);
  const { decisao, explicacao } = BOTS[visao.papel](visao, menu, dados, perfil);
  return { decisao, explicacao };
}

/**
 * Decisões de todos os papéis controlados por bots na etapa atual.
 * `perfis`: { EXE: 'prudente', ... } — só os papéis listados são decididos por bots.
 * Devolve { decisoes, explicacoes } prontos para resolverEtapa.
 */
export function decidirEtapa(estado, dados, perfis) {
  const etapa = etapaAtual(estado, dados);
  const decisoes = {};
  const explicacoes = {};
  for (const papel of etapa?.papeis ?? []) {
    if (!perfis[papel]) continue; // árbitro e papéis humanos ficam de fora
    const visao = visaoDoPapel(estado, papel, { incluirLog: false });
    const r = decidirBot(visao, dados, perfis[papel]);
    if (!r) continue;
    decisoes[papel] = r.decisao;
    explicacoes[papel] = r.explicacao;
  }
  return { decisoes, explicacoes };
}

/** Resolve a etapa atual com os bots e devolve o novo estado. */
export function jogarEtapaComBots(estado, dados, perfis) {
  const { decisoes, explicacoes } = decidirEtapa(estado, dados, perfis);
  return resolverEtapa(estado, dados, decisoes, explicacoes).estado;
}
