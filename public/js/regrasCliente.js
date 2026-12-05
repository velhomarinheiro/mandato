// Contas que a interface mostra ao jogador enquanto ele monta a decisão. Funções puras
// (sem DOM): o servidor e o motor continuam sendo a palavra final (regra de ouro 4).

/** Soma dos envelopes de uma proposta. */
export const somaProposta = (proposta) => Object.values(proposta).reduce((s, v) => s + (Number(v) || 0), 0);

/** Por que uma carta do catálogo não está no menu (ou null se estiver disponível). */
export function motivoIndisponivel(carta, menu) {
  if (menu.cartas.some((c) => c.id === carta.id)) return null;
  if (carta.custo_capacidade > menu.limiteVagas) return `ocupa ${carta.custo_capacidade} vagas; você tem ${menu.limiteVagas}`;
  const custo = carta.custo_orcamento + (menu.pressaoControle ? 1 : 0);
  const fontes = carta.area ? [carta.area] : Object.keys(menu.saldo).filter((e) => ['saude', 'educacao', 'mobilidade'].includes(e));
  return `custa ${custo}; falta orçamento em ${fontes.join(', ')}`;
}

/** Fonte que a interface sugere para carta transversal: a área com mais saldo. */
export function fonteSugerida(carta, saldo) {
  return [...carta.fontes].sort((a, b) => saldo[b] - saldo[a])[0];
}

/**
 * Situação da mão de cartas: saldo restante, vagas e ações usadas e problemas a corrigir.
 * `escolhas`: [{ carta, fonte, publicacao, emergencial }]; `favorecimentos`: número.
 */
export function resumoDaMao(menu, escolhas, favorecimentos = 0) {
  const saldo = { ...menu.saldo };
  const problemas = [];
  let vagas = 0;
  let acoes = favorecimentos;
  for (const e of escolhas) {
    const c = menu.cartas.find((x) => x.id === e.carta);
    if (!c) { problemas.push(`a carta ${e.carta} não está disponível`); continue; }
    const fonte = c.area ?? e.fonte;
    saldo[fonte] -= c.custo;
    if (saldo[fonte] < 0) problemas.push(`orçamento insuficiente em ${fonte}`);
    if (e.publicacao === 'acessivel') {
      saldo.transparencia -= menu.custoPublicacaoAcessivel;
      if (saldo.transparencia < 0) problemas.push('falta transparência para a publicação acessível');
    }
    vagas += c.vagas;
    acoes += 1 + (e.emergencial ? 1 : 0);
  }
  if (vagas > menu.limiteVagas) problemas.push(`programas ocupam ${vagas} vagas; o limite é ${menu.limiteVagas}`);
  if (acoes > menu.limiteAcoes) problemas.push(`são ${acoes} ações; o limite nesta fase é ${menu.limiteAcoes}`);
  return { saldo, vagas, acoes, problemas: [...new Set(problemas)] };
}

/** Problema da proposta de orçamento, ou null. */
export function problemaDaProposta(proposta, total) {
  const soma = somaProposta(proposta);
  if (Object.values(proposta).some((v) => !Number.isInteger(v) || v < 0)) return 'use números inteiros, zero ou mais';
  if (soma !== total) return soma < total ? `faltam distribuir ${total - soma}` : `passou ${soma - total} do total`;
  return null;
}
