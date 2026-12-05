// Bot da Sociedade Civil (R-11). Perfis:
// - combativa: fiscaliza e denuncia; pede acesso, mobiliza a imprensa nas revelações.
// - colaborativa: participa e coproduz; audiências e adesão à coprodução, denuncia só o evidente.
import { NOME_AREA, nomeCarta, nomeCrise, listar, ordenarPor, areaMaisFraca, escolherRespostaDeCrise } from './comum.js';

export const PERFIS_SOC = ['combativa', 'colaborativa'];

const PESOS_CRISE = {
  combativa: { transp_direito: 3, transp_fato: 2, mobilizacao: 0.5, confianca_civica: 1 },
  colaborativa: { transp_direito: 2, transp_fato: 2, mobilizacao: 1, confianca_civica: 1 },
};

function proposta(visao, menu, perfil) {
  const minimo = perfil === 'colaborativa' ? 3 : 4;
  if (!menu.areasAudiencia.length || visao.recursos.SOC.mobilizacao < minimo) {
    return { decisao: {}, explicacao: 'Não convoquei audiência pública neste ano.' };
  }
  const area = areaMaisFraca(visao, menu.areasAudiencia);
  return { decisao: { audiencia: area }, explicacao: `Convoquei audiência pública sobre ${NOME_AREA[area]}, a área com o pior indicador.` };
}

function execucao(visao, menu, dados, perfil) {
  const maximo = perfil === 'colaborativa' ? menu.maximo : Math.min(1, menu.maximo - 1);
  const adesoes = menu.adesoes.slice(0, Math.max(0, maximo));
  return {
    decisao: { adesoes },
    explicacao: adesoes.length
      ? `Aderi à coprodução de ${listar(adesoes.map((id) => nomeCarta(dados, id)))}, se o governo executar.`
      : 'Não aderi à coprodução: prefiro guardar mobilização para fiscalizar.',
  };
}

function acoes(visao, menu, dados, perfil) {
  const programas = visao.programas.filter((p) => menu.programas.includes(p.id));
  // Fraude visível: com o detalhe em mãos, a declaração supera o realizado.
  const evidentes = programas.filter((p) => p.detalhe && p.entregasDeclaradas > p.detalhe.entregasRealizadas).map((p) => p.id);
  let restantes = menu.maximo;
  const denuncias = evidentes.slice(0, restantes);
  restantes -= denuncias.length;
  const pedidos = [];
  if (perfil === 'combativa') {
    const opacos = ordenarPor(programas.filter((p) => !p.detalhe && !denuncias.includes(p.id)), (p) => {
      const carta = dados.cartas.find((c) => c.id === p.carta);
      return carta.risco + (p.emergencial ? 1 : 0);
    });
    for (const p of opacos) {
      if (restantes <= 0 || pedidos.length >= 1) break;
      pedidos.push(p.id);
      restantes -= 1;
    }
    for (const p of opacos) {
      if (restantes <= 1) break; // guarda 1 para mobilizar revelações
      if (denuncias.includes(p.id)) continue;
      const carta = dados.cartas.find((c) => c.id === p.carta);
      if (carta.risco >= 2 || p.emergencial) { denuncias.push(p.id); restantes -= 1; }
    }
  }
  const partes = [];
  if (pedidos.length) partes.push(`pedi acesso aos dados de ${listar(pedidos.map((id) => nomeCarta(dados, programas.find((p) => p.id === id).carta)))}`);
  if (denuncias.length) partes.push(`denunciei ${listar(denuncias.map((id) => nomeCarta(dados, programas.find((p) => p.id === id).carta)))}`);
  return {
    decisao: { pedidos, denuncias },
    explicacao: partes.length ? `${partes.join(' e ')}.`.replace(/^./, (c) => c.toUpperCase()) : 'Sem pedidos nem denúncias: nada de concreto para levar adiante.',
  };
}

function responsabilizacao(visao, menu, perfil) {
  const revs = visao.anoCorrente.controle.revelacoes.filter((r) => menu.revelacoes.includes(r.id));
  const elegiveis = perfil === 'combativa' ? revs : revs.filter((r) => r.saliencia >= 0.8);
  const mobilizar = ordenarPor(elegiveis, (r) => r.saliencia).slice(0, menu.maximo).map((r) => r.id);
  return {
    decisao: { mobilizar },
    explicacao: mobilizar.length ? `Mobilizei imprensa e redes para ampliar ${mobilizar.length} revelação(ões).` : 'Não mobilizei nas revelações deste ano.',
  };
}

function sorteio(visao, menu, dados, perfil) {
  const mobilizar = menu.podeMobilizar && (perfil === 'combativa' || visao.recursos.SOC.mobilizacao >= 3);
  return {
    decisao: mobilizar ? { mobilizar: true } : {},
    explicacao: mobilizar ? `Mobilizei a cidade diante de "${nomeCrise(dados, menu.crise)}".` : 'Não mobilizei diante da crise.',
  };
}

function respostaCrise(visao, menu, dados, perfil) {
  const r = escolherRespostaDeCrise(menu, dados, PESOS_CRISE[perfil]);
  return { decisao: { resposta: r.id }, explicacao: `Diante de "${nomeCrise(dados, menu.crise)}", escolhi: ${r.texto.toLowerCase()}.` };
}

/** Decide pela Sociedade Civil na etapa do menu. */
export function decidirSOC(visao, menu, dados, perfil = 'colaborativa') {
  switch (menu.etapa) {
    case 'proposta': return proposta(visao, menu, perfil);
    case 'execucao': return execucao(visao, menu, dados, perfil);
    case 'acoes': return acoes(visao, menu, dados, perfil);
    case 'responsabilizacao': return responsabilizacao(visao, menu, perfil);
    case 'sorteio': return sorteio(visao, menu, dados, perfil);
    case 'resposta': return respostaCrise(visao, menu, dados, perfil);
    default: return { decisao: {}, explicacao: 'Sem decisão nesta etapa.' };
  }
}
