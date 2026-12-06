// Bot do Legislativo (R-11). Perfis:
// - fisiologico: troca apoio por emendas para as bases; protege o governo (aprova contas, não abre CPI).
// - fiscalizador: aprova sem emendas, rejeita orçamento sem reserva em caixa apertado, julga com coerência e usa a CPI.
import { NOME_ENVELOPE, listar, ordenarPor } from './comum.js';

export const PERFIS_LEG = ['fisiologico', 'fiscalizador'];

const LEGITIMIDADE_MINIMA_FISIOLOGICO = 4;

function deliberacao(visao, menu, perfil) {
  const r = deliberarOrcamento(visao, menu, perfil);
  if (!menu.blocoOferecido) return r;
  // R-6.10.5: o fisiológico aceita os cargos para as bases; o fiscalizador recusa a barganha.
  if (perfil === 'fisiologico' && r.decisao.opcao !== 'rejeitar') {
    return { decisao: { ...r.decisao, aceitarBloco: true }, explicacao: `${r.explicacao} Aceitei o bloco de cargos operacionais oferecido pelo Executivo, para as bases.` };
  }
  return { decisao: r.decisao, explicacao: `${r.explicacao} Recusei o bloco de cargos operacionais: cargo não é moeda de troca.` };
}

function deliberarOrcamento(visao, menu, perfil) {
  const p = menu.proposta;
  if (perfil === 'fisiologico' && menu.opcoes.includes('emendas')) {
    const cortes = {};
    // Fisiológico racional: cada emenda custa legitimidade (R-5.3); não derruba o governo de que depende.
    let restantes = Math.min(menu.emendasDisponiveis, Math.max(0, visao.trilhas.legitimidade - LEGITIMIDADE_MINIMA_FISIOLOGICO));
    const saldo = { ...p };
    while (restantes > 0) {
      const env = ordenarPor(['saude', 'educacao', 'mobilidade'].filter((e) => saldo[e] >= 1), (e) => saldo[e])[0];
      if (!env) break;
      cortes[env] = (cortes[env] ?? 0) + 1;
      saldo[env] -= 1;
      restantes -= 1;
    }
    const n = Object.values(cortes).reduce((s, v) => s + v, 0);
    if (n > 0) {
      const onde = Object.entries(cortes).map(([e, q]) => `${q} de ${NOME_ENVELOPE[e]}`);
      return { decisao: { opcao: 'emendas', cortes }, explicacao: `Aprovei com ${n} emenda(s) para as bases (${listar(onde)}).` };
    }
  }
  if (perfil === 'fiscalizador' && p.reserva === 0 && visao.trilhas.fiscal <= 3) {
    return { decisao: { opcao: 'rejeitar' }, explicacao: 'Rejeitei: com a Saúde Fiscal baixa, uma proposta sem reserva é irresponsável.' };
  }
  return { decisao: { opcao: 'aprovar' }, explicacao: 'Aprovei a proposta do Executivo sem alterações.' };
}

function responsabilizacao(visao, menu, perfil) {
  if (perfil !== 'fiscalizador' || !menu.cpiDisponivel || !menu.revelacoes.length) {
    return { decisao: {}, explicacao: perfil === 'fiscalizador' ? 'Sem CPI disponível para estas revelações.' : 'Não abri CPI: a base aliada protege o governo.' };
  }
  const revs = visao.anoCorrente.controle.revelacoes.filter((r) => menu.revelacoes.includes(r.id));
  const alvo = ordenarPor(revs, (r) => r.saliencia)[0];
  return { decisao: { cpi: alvo.id }, explicacao: 'Abri CPI sobre a revelação mais grave do ano.' };
}

function julgamento(visao, perfil) {
  const revs = visao.anoCorrente.controle.revelacoes;
  if (perfil === 'fisiologico') return { decisao: { contas: 'aprovar' }, explicacao: 'Aprovei as contas do Executivo.' };
  if (revs.length === 0) return { decisao: { contas: 'aprovar' }, explicacao: 'Aprovei as contas: nenhum achado no ano.' };
  // R-9.2: rejeitar só é coerente com achado sancionado; sem sanção, rejeitar custaria legitimidade à toa.
  if (revs.some((r) => r.sancionadaPor.length > 0)) {
    return { decisao: { contas: 'rejeitar' }, explicacao: 'Rejeitei as contas: houve achado sancionado no ano.' };
  }
  return { decisao: { contas: 'aprovar' }, explicacao: 'Aprovei as contas com ressalvas: houve achados, mas nenhum foi sancionado.' };
}

/** Decide pelo Legislativo na etapa do menu. */
export function decidirLEG(visao, menu, dados, perfil = 'fiscalizador') {
  switch (menu.etapa) {
    case 'deliberacao': return deliberacao(visao, menu, perfil);
    case 'responsabilizacao': return responsabilizacao(visao, menu, perfil);
    case 'julgamento': return julgamento(visao, perfil);
    default: return { decisao: {}, explicacao: 'Sem decisão nesta etapa.' };
  }
}
