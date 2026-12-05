import { criarRng, inteiro } from '../engine/rng.js';
// Utilidades dos bots. Bots são funções puras e determinísticas:
// (visao, menu, dados, perfil) → { decisao, explicacao }. Quando variam, usam um gerador
// semeado só pela visão do papel (rngDaVisao), nunca Math.random nem estado oculto.

export const NOME_AREA = { saude: 'saúde', educacao: 'educação', mobilidade: 'mobilidade' };
export const NOME_ENVELOPE = { ...NOME_AREA, transparencia: 'transparência', medicao: 'medição', reserva: 'reserva fiscal' };

export const nomeCarta = (dados, id) => dados.cartas.find((c) => c.id === id)?.nome ?? id;
export const nomeCrise = (dados, id) => dados.crises.find((c) => c.id === id)?.nome ?? id;

/** Junta itens em português: "a", "a e b", "a, b e c". */
export function listar(itens) {
  if (itens.length <= 1) return itens.join('');
  return `${itens.slice(0, -1).join(', ')} e ${itens.at(-1)}`;
}

/** Ordena de forma estável pela chave decrescente (empate: ordem original). */
export function ordenarPor(itens, chave) {
  return itens.map((x, i) => ({ x, i, k: chave(x) })).sort((a, b) => b.k - a.k || a.i - b.i).map((o) => o.x);
}

/** Pontua um efeito de crise conforme os pesos do perfil (chaves ausentes valem 0). */
export function avaliarEfeito(efeito, pesos) {
  let total = 0;
  for (const [k, v] of Object.entries(efeito ?? {})) {
    if (typeof v === 'number') total += (pesos[k] ?? 0) * v;
    else if (v === true) total += pesos[k] ?? 0;
  }
  return total;
}

/** Escolhe a resposta de crise de maior pontuação entre as legais do menu. */
export function escolherRespostaDeCrise(menu, dados, pesos) {
  const crise = dados.crises.find((c) => c.id === menu.crise);
  const legais = crise.respostas.filter((r) => menu.respostas.includes(r.id));
  const melhor = ordenarPor(legais, (r) => avaliarEfeito(r.efeito, pesos))[0];
  return melhor;
}

/** Área com o menor indicador observado (empate: ordem das áreas). */
export function areaMaisFraca(visao, areas) {
  return ordenarPor(areas, (a) => -visao.indicadores[a])[0];
}

/** Divide `total` entre as áreas; o resto vai para as primeiras da ordem de prioridade. */
export function dividirEntreAreas(total, prioridade) {
  const divisao = Object.fromEntries(prioridade.map((a) => [a, Math.floor(total / prioridade.length)]));
  for (let i = 0; i < total % prioridade.length; i++) divisao[prioridade[i]] += 1;
  return divisao;
}

/**
 * Gerador determinístico derivado só do que o papel vê (R-11.4): mesma visão, mesma escolha.
 * Dá variedade aos bots sem Math.random e sem ler estado oculto.
 */
export function rngDaVisao(visao, rotulo) {
  const base = { rotulo, papel: visao.papel, ano: visao.ano, fase: visao.fase, etapa: visao.etapa, indicadores: visao.indicadores, trilhas: visao.trilhas, programas: visao.programas.map((p) => p.id) };
  return criarRng(JSON.stringify(base));
}

/** Sorteia um item entre os que ficam a até `faixa` pontos do melhor. Devolve { item, rng }. */
export function escolherEntreOsMelhores(rng, itens, pontuar, faixa) {
  const pontos = itens.map(pontuar);
  const melhor = Math.max(...pontos);
  const finalistas = itens.filter((_, i) => pontos[i] >= melhor - faixa);
  const r = inteiro(rng, 0, finalistas.length - 1);
  return { item: finalistas[r.valor], rng: r.rng };
}
