// Bot do Executivo (R-11). Perfis:
// - resultadista: corre atrás de entregas e indicadores; aceita riscos (ranking, emergencial, favorecimento).
// - prudente: responsabilidade fiscal e transparência; metas internas, publicação acessível, declaração honesta.
import { NOME_AREA, NOME_ENVELOPE, nomeCarta, nomeCrise, listar, ordenarPor, areaMaisFraca, rngDaVisao, escolherEntreOsMelhores, dividirEntreAreas, escolherRespostaDeCrise } from './comum.js';

export const PERFIS_EXE = ['resultadista', 'prudente'];

const PESOS_CRISE = {
  resultadista: { legitimidade: 3, fiscal: 1, capacidade: 2, capital_politico: 1, transp_fato: 0.5, transp_direito: 0.5, risco_integridade: -0.3, confianca_civica: 0.5, orcamento: 0.3, forca_regime_ranking: 1 },
  prudente: { legitimidade: 3, fiscal: 3, capacidade: 2, capital_politico: 0.5, transp_fato: 1, transp_direito: 1, risco_integridade: -1, confianca_civica: 1, orcamento: 0.5, forca_regime_ranking: -1 },
};

/** R-8.6: opções do foco de atenção anunciado no Boletim deste ano (lista vazia se não houver). */
function focoDoAno(visao) {
  return visao.anoCorrente.boletim?.temaEmEvidencia?.foco ?? [];
}
const focoPede = (foco, acao) => foco.some((o) => o.acao === acao);
const BONUS_FOCO = 6; // a carta que atende ao tema em evidência sobe na preferência dos dois perfis
const NOME_FOCO = { reserva_fiscal: 'reserva fiscal', medicao: 'medição', publicacao_acessivel: 'publicação acessível', audiencia_acolhida: 'audiência acolhida' };
function descreverFoco(dados, foco) {
  return listar(foco.map((o) => (o.area ? NOME_AREA[o.area] : o.carta ? nomeCarta(dados, o.carta) : NOME_FOCO[o.acao])));
}

function proposta(visao, menu, perfil) {
  const total = menu.total;
  const p = Object.fromEntries(menu.envelopes.map((e) => [e, 0]));
  if (perfil === 'prudente') {
    if (total >= 6) p.medicao = 1;
    p.transparencia = total >= 9 ? 2 : total >= 6 ? 1 : 0;
    p.reserva = total >= 10 ? 2 : total >= 8 ? 1 : 0;
  }
  // R-8.6: os dois perfis atendem ao tema em evidência quando ele depende do orçamento.
  const foco = focoDoAno(visao);
  const atendeu = [];
  if (focoPede(foco, 'reserva_fiscal') && p.reserva < 1) { p.reserva = 1; atendeu.push('reserva fiscal'); }
  if (focoPede(foco, 'medicao') && p.medicao < 1) { p.medicao = 1; atendeu.push('medição'); }
  if (focoPede(foco, 'publicacao_acessivel') && p.transparencia < 2) { p.transparencia = 2; atendeu.push('transparência'); }
  const resto = total - p.medicao - p.transparencia - p.reserva;
  const fraca = areaMaisFraca(visao, menu.areas);
  const prioridade = [fraca, ...menu.areas.filter((a) => a !== fraca)];
  Object.assign(p, dividirEntreAreas(resto, prioridade));
  const extras = ['medicao', 'transparencia', 'reserva'].filter((e) => p[e] > 0).map((e) => `${p[e]} para ${NOME_ENVELOPE[e]}`);
  const explicacao = perfil === 'prudente'
    ? `Proposta prudente: ${extras.length ? listar(extras) : 'nada fora das áreas'}; ${resto} entre as áreas, priorizando ${NOME_AREA[fraca]} (indicador mais baixo).`
    : `Todo o orçamento (${total}) vai para as áreas, para maximizar entregas; prioridade para ${NOME_AREA[fraca]} (indicador mais baixo).`;
  const sufixo = atendeu.length ? ` Reservei ${listar(atendeu)} para atender ao tema em evidência.` : foco.length ? ' A proposta já atende ao tema em evidência.' : '';
  // R-6.10.5: o resultadista com legitimidade baixa oferece o bloco operacional à Câmara em troca de apoio.
  const cederBloco = Boolean(menu.podeCederBloco) && perfil === 'resultadista' && visao.trilhas.legitimidade <= LEGITIMIDADE_PARA_CEDER;
  const cessao = cederBloco ? ' Ofereci o bloco de cargos operacionais à Câmara: com a legitimidade baixa, preciso do apoio dela.' : '';
  return { decisao: { proposta: p, ...(cederBloco ? { cederBloco: true } : {}) }, explicacao: explicacao + sufixo + cessao };
}

function audiencia(visao, menu, perfil) {
  const atender = perfil === 'prudente' || visao.trilhas.legitimidade <= 4 || focoPede(focoDoAno(visao), 'audiencia_acolhida');
  const origem = ordenarPor(menu.origens.filter((o) => o.de !== 'medicao'), (o) => o.maximo)[0];
  if (!atender || !origem) {
    return { decisao: {}, explicacao: `Mantive a proposta: a audiência sobre ${NOME_AREA[menu.area]} não muda as prioridades do governo.` };
  }
  return {
    decisao: { remanejar: { de: origem.de, quantidade: 1 } },
    explicacao: `Atendi a audiência pública: remanejei 1 de ${NOME_ENVELOPE[origem.de]} para ${NOME_AREA[menu.area]}.`,
  };
}

const INTEGRIDADE = 'transversal-programa-integridade';
const LEGITIMIDADE_PARA_CEDER = 4;
const LIMIAR_TRANSP_CAUTELA = 6; // a partir daqui a patronagem pode virar notícia (R-6.10.6)

/**
 * R-6.10: o prudente nomeia tudo por mérito. O resultadista usa o bloco operacional por patronagem
 * (se não o cedeu) e os cargos técnicos das áreas sem programa no ano, onde o corte de eficácia
 * não custa nada; com transparência alta, fica só no bloco.
 */
function nomear(visao, menu, programas, dados, perfil) {
  const nomeacoes = Object.fromEntries((menu.cargos ?? []).map((c) => [c, 'merito']));
  if (!menu.cargos) return { nomeacoes, frase: null };
  if (menu.blocoCedido) delete nomeacoes.operacional; // já é da Câmara
  if (perfil !== 'resultadista') return { nomeacoes, frase: menu.blocoCedido ? 'cargos técnicos por mérito' : 'todos os cargos por mérito' };
  const tecnicos = menu.cargos.filter((c) => c !== 'operacional');
  const areasComPrograma = new Set(programas.map((p) => dados.cartas.find((c) => c.id === p.carta)?.area).filter(Boolean));
  const cauteloso = visao.trilhas.transp_fato >= LIMIAR_TRANSP_CAUTELA;
  const ociosos = cauteloso ? [] : tecnicos.filter((a) => !areasComPrograma.has(a));
  ociosos.forEach((a) => { nomeacoes[a] = 'patronagem'; });
  const partes = [];
  if (!menu.blocoCedido) { nomeacoes.operacional = 'patronagem'; partes.push('bloco operacional para aliados'); }
  if (ociosos.length) partes.push(`cargos técnicos de ${listar(ociosos.map((a) => NOME_AREA[a]))} para aliados (sem programa ali neste ano)`);
  const frase = partes.length
    ? `nomeações: ${listar(partes)}${cauteloso ? ', técnicos por mérito porque a transparência alta expõe a patronagem' : ''}`
    : 'nomeações: técnicos por mérito; o bloco operacional ficou com a Câmara';
  return { nomeacoes, frase };
}
const FAIXA_DE_ESCOLHA = 1.5; // pontos de diferença em que o bot considera duas cartas equivalentes

function pontuarCarta(carta, perfil, jaTemIntegridade) {
  // Resultadista: entregas e indicadores; incentivo forte parece ótimo sob ranking (e induz gaming).
  if (perfil === 'resultadista') return carta.entregas * 2 + carta.efeitoValor * 1.5 + (carta.tipo === 'contrato' ? 1 : 0) + carta.incentivoGaming * 1.5;
  // Prudente: valor e entregas com pouco risco; o programa de integridade vem primeiro, uma vez no mandato.
  if (carta.id === INTEGRIDADE) return jaTemIntegridade ? -Infinity : 10;
  return carta.efeitoValor * 2 + carta.entregas - carta.risco * 1.5 + (carta.exigeSoc ? 1 : 0) + (carta.area === null ? 0.5 : 0)
    + (carta.efeitosExtras.transp_fato ?? 0) * 1.5 - carta.incentivoGaming * 2;
}

function execucao(visao, menu, dados, perfil) {
  const saldo = { ...menu.saldo };
  let vagas = menu.limiteVagas;
  let acoes = menu.limiteAcoes;
  const programas = [];
  const jaTemIntegridade = visao.programas.some((p) => p.carta === INTEGRIDADE);
  const foco = focoDoAno(visao);
  const atendeFoco = (c) => foco.some((o) => (o.area && o.area === c.area) || (o.carta && o.carta === c.id));
  const pontuar = (c) => pontuarCarta(c, perfil, jaTemIntegridade) + (atendeFoco(c) ? BONUS_FOCO : 0);
  let acessiveisPeloFoco = focoPede(foco, 'publicacao_acessivel') ? 2 : 0;
  let restantes = menu.cartas.filter((c) => !(c.id === INTEGRIDADE && jaTemIntegridade));
  let rng = rngDaVisao(visao, 'execucao');
  const fonteDe = (c) => ordenarPor(c.fontes.filter((f) => saldo[f] >= c.custo), (f) => saldo[f])[0];
  while (acoes >= 1) {
    const viaveis = restantes.filter((c) => c.vagas <= vagas && fonteDe(c));
    if (!viaveis.length) break;
    // Cartas quase tão boas quanto a melhor disputam a vaga: o bot varia sem perder o perfil.
    const escolha = escolherEntreOsMelhores(rng, viaveis, pontuar, FAIXA_DE_ESCOLHA);
    rng = escolha.rng;
    const c = escolha.item;
    restantes = restantes.filter((x) => x.id !== c.id);
    const fonte = fonteDe(c);
    saldo[fonte] -= c.custo;
    vagas -= c.vagas;
    acoes -= 1;
    let publicacao = 'basica';
    if ((perfil === 'prudente' || acessiveisPeloFoco > 0) && saldo.transparencia >= menu.custoPublicacaoAcessivel) {
      publicacao = 'acessivel';
      saldo.transparencia -= menu.custoPublicacaoAcessivel;
      acessiveisPeloFoco -= 1;
    }
    programas.push({ carta: c.id, publicacao, ...(c.area ? {} : { fonte }), _entregas: c.entregas });
  }

  // Resultadista: contratação emergencial no programa de mais entregas e favorecimento se sobrar ação.
  let favorecimentos = 0;
  if (perfil === 'resultadista' && programas.length) {
    if (acoes >= 1) {
      ordenarPor(programas, (p) => p._entregas)[0].emergencial = true;
      acoes -= 1;
    }
    if (acoes >= 1 && menu.capitalPolitico <= 2) {
      favorecimentos = 1;
      acoes -= 1;
    }
  }
  programas.forEach((p) => { delete p._entregas; });

  const regime = perfil === 'resultadista' ? 'ranking_publico' : 'metas_internas';
  const metas = Object.fromEntries(Object.keys(menu.metasAtuais).map((a) => [a, regime]));
  if (menu.exigeRanking && !Object.values(metas).includes('ranking_publico')) metas[areaMaisFraca(visao, Object.keys(metas))] = 'ranking_publico';

  const { nomeacoes, frase: fraseNomeacoes } = nomear(visao, menu, programas, dados, perfil);
  const nomes = programas.map((p) => `${nomeCarta(dados, p.carta)}${p.emergencial ? ' (emergencial)' : ''}`);
  const partes = [
    programas.length ? `Executei ${listar(nomes)}` : 'Não executei programas (sem orçamento ou vagas)',
    `metas: ${regime === 'ranking_publico' ? 'ranking público' : 'metas internas'}`,
    programas.length ? `publicação ${perfil === 'prudente' ? 'acessível quando possível' : 'básica'}` : null,
    favorecimentos ? 'favoreci um aliado para recompor capital político' : null,
    fraseNomeacoes,
    foco.length ? `tema em evidência: ${descreverFoco(dados, foco)}` : null,
  ].filter(Boolean);
  return { decisao: { programas, metas, favorecimentos, nomeacoes }, explicacao: `${partes.join('; ')}.` };
}

function declaracao(visao, menu, perfil) {
  if (perfil === 'resultadista') {
    // Infla em 1 a entrega de um programa sem publicação acessível (onde CTL e SOC não veem o detalhe).
    const alvo = menu.programas.find((p) => p.publicacao !== 'acessivel');
    if (alvo) {
      return {
        decisao: { entregas: { [alvo.id]: alvo.realizadas + 1 } },
        explicacao: 'Declarei as entregas com uma margem otimista num programa sem publicação detalhada.',
      };
    }
  }
  return { decisao: {}, explicacao: 'Declarei exatamente as entregas realizadas.' };
}

function respostaPedidos(visao, menu, perfil) {
  const responder = perfil === 'prudente' || visao.trilhas.transp_direito >= 5;
  const respostas = Object.fromEntries(menu.pedidos.map((id) => [id, responder ? 'responder' : 'recusar']));
  return {
    decisao: { respostas },
    explicacao: responder
      ? 'Respondi aos pedidos de acesso: a lei existe e deve ser cumprida.'
      : 'Recusei os pedidos de acesso: a transparência de direito ainda é baixa e responder custa capacidade.',
  };
}

function responsabilizacao(visao, menu) {
  let capital = menu.capitalPolitico;
  const respostas = {};
  for (const id of menu.revelacoes) {
    respostas[id] = capital > 0 ? 'pagar_capital' : 'perder_legitimidade';
    if (capital > 0) capital -= 1;
  }
  const pagas = Object.values(respostas).filter((r) => r === 'pagar_capital').length;
  return {
    decisao: { respostas },
    explicacao: pagas === menu.revelacoes.length
      ? 'Respondi às informações claras gastando capital político, para preservar a legitimidade.'
      : `Gastei o capital político que tinha (${pagas}); nas demais revelações o governo perde legitimidade.`,
  };
}

function respostaCrise(visao, menu, dados, perfil) {
  const r = escolherRespostaDeCrise(menu, dados, PESOS_CRISE[perfil]);
  return { decisao: { resposta: r.id }, explicacao: `Diante de "${nomeCrise(dados, menu.crise)}", escolhi: ${r.texto.toLowerCase()}.` };
}

/** Decide pelo Executivo na etapa do menu. */
export function decidirEXE(visao, menu, dados, perfil = 'prudente') {
  switch (menu.etapa) {
    case 'proposta': return proposta(visao, menu, perfil);
    case 'audiencia': return audiencia(visao, menu, perfil);
    case 'execucao': return execucao(visao, menu, dados, perfil);
    case 'declaracao': return declaracao(visao, menu, perfil);
    case 'resposta_pedidos': return respostaPedidos(visao, menu, perfil);
    case 'responsabilizacao': return responsabilizacao(visao, menu);
    case 'resposta': return respostaCrise(visao, menu, dados, perfil);
    default: return { decisao: {}, explicacao: 'Sem decisão nesta etapa.' };
  }
}
