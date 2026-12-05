// Simulador de partidas entre bots (marco 4). Puro: recebe dados e devolve números;
// a leitura de arquivos e a impressão ficam em tools/simular.js.
import { criarPartida } from '../engine/estado.js';
import { PARAMETROS } from '../engine/parametros.js';
import { jogarEtapaComBots, PERFIS } from '../bots/index.js';

/** Todas as combinações de perfis para os papéis dados (2^n), em ordem fixa. */
export function combinacoesDePerfis(papeis) {
  const combos = [];
  for (let c = 0; c < 2 ** papeis.length; c++) {
    combos.push(Object.fromEntries(papeis.map((p, i) => [p, PERFIS[p][(c >> i) & 1]])));
  }
  return combos;
}

/** Joga uma partida completa só com bots e devolve o estado final. */
export function jogarPartida(dados, semente, perfis) {
  const papeis = Object.fromEntries(Object.entries(perfis).map(([p, perfil]) => [p, { controle: 'bot', perfilBot: perfil }]));
  let estado = criarPartida(dados.cenario, semente, papeis);
  let passos = 0;
  while (estado.status === 'em_andamento') {
    estado = jogarEtapaComBots(estado, dados, perfis);
    if (++passos > 1000) throw new Error(`partida ${semente} não terminou`);
  }
  return estado;
}

/** Resumo de uma partida encerrada, com o que o relatório agrega. */
export function resumirPartida(estado, perfis) {
  const r = estado.resultado;
  const cartas = [];
  const crises = [];
  for (const ev of estado.log) {
    if (ev.tipo === 'programas_executados') for (const p of ev.dados.programas) cartas.push(p.carta);
    if (ev.tipo === 'crise_respondida') crises.push(ev.dados.crise);
  }
  return {
    perfis,
    motivo: r.motivo,
    anoFinal: estado.ano,
    trilhasDerrota: r.trilhas ?? [],
    reeleito: r.reeleito ?? false,
    vitoriaColetivaPossivel: r.vitoriaColetivaPossivel ?? false,
    motivosSemVitoria: (r.motivosSemVitoria ?? []).map((m) => (m.tipo === 'trilha_baixa' ? `trilha_baixa:${m.trilha}` : m.tipo)),
    vencedores: r.vencedores,
    pontuacao: Object.fromEntries(Object.entries(r.pontuacao).map(([p, v]) => [p, v.normalizado])),
    trilhas: {
      legitimidade: estado.trilhas.legitimidade,
      fiscal: estado.trilhas.fiscal,
      capacidade: estado.trilhas.capacidade,
      transp_direito: estado.trilhas.transp_direito,
      transp_fato: estado.trilhas.transp_fato,
      risco_integridade: estado.trilhas.risco_integridade,
      valor_medio: Object.values(estado.trilhas.valor).reduce((s, v) => s + v, 0) / Object.keys(estado.trilhas.valor).length,
    },
    cartas,
    crises,
  };
}

/** Joga `partidas` partidas, alternando as combinações de perfis em rodízio. */
export function simular(dados, { partidas = 100, semente = 'sim', papeis = [...PARAMETROS.PAPEIS_OBRIGATORIOS, ...PARAMETROS.PAPEIS_OPCIONAIS], perfis = null } = {}) {
  const combos = perfis ? [perfis] : combinacoesDePerfis(papeis);
  const resumos = [];
  for (let i = 0; i < partidas; i++) {
    const combo = combos[i % combos.length];
    resumos.push(resumirPartida(jogarPartida(dados, `${semente}-${i}`, combo), combo));
  }
  return resumos;
}

const contar = (mapa, chave, n = 1) => { mapa[chave] = (mapa[chave] ?? 0) + n; };
const media = (xs) => (xs.length ? xs.reduce((s, v) => s + v, 0) / xs.length : 0);

/** Agrega os resumos nas estatísticas do relatório. */
export function agregar(resumos, dados) {
  const n = resumos.length;
  const papeis = Object.keys(resumos[0]?.perfis ?? {});
  const fim = resumos.filter((r) => r.motivo === 'fim_do_mandato');
  const derrotas = resumos.filter((r) => r.motivo === 'derrota_coletiva');
  const est = {
    partidas: n,
    fimDoMandato: fim.length,
    derrotasColetivas: derrotas.length,
    derrotasPorTrilha: {},
    derrotasPorAno: {},
    reeleicoes: fim.filter((r) => r.reeleito).length,
    vitoriaColetivaPossivel: fim.filter((r) => r.vitoriaColetivaPossivel).length,
    motivosSemVitoria: {},
    vitoriasPorPapel: Object.fromEntries(papeis.map((p) => [p, 0])),
    vitoriasPorPerfil: {},
    partidasPorPerfil: {},
    pontuacaoMedia: {},
    pontuacaoPorPerfil: {},
    trilhasFinais: {},
    cartas: Object.fromEntries(dados.cartas.map((c) => [c.id, 0])),
    crises: Object.fromEntries(dados.crises.map((c) => [c.id, 0])),
    totalCrises: 0,
  };
  for (const r of derrotas) {
    for (const t of r.trilhasDerrota) contar(est.derrotasPorTrilha, t);
    contar(est.derrotasPorAno, r.anoFinal);
  }
  for (const r of fim) for (const m of new Set(r.motivosSemVitoria)) contar(est.motivosSemVitoria, m);
  const pontos = {};
  const pontosPerfil = {};
  for (const r of resumos) {
    for (const p of papeis) {
      const chave = `${p}:${r.perfis[p]}`;
      contar(est.partidasPorPerfil, chave);
      (pontos[p] ??= []).push(r.pontuacao[p] ?? 0);
      (pontosPerfil[chave] ??= []).push(r.pontuacao[p] ?? 0);
    }
    for (const p of r.vencedores) {
      contar(est.vitoriasPorPapel, p);
      contar(est.vitoriasPorPerfil, `${p}:${r.perfis[p]}`);
    }
    for (const c of r.cartas) contar(est.cartas, c);
    for (const c of r.crises) { contar(est.crises, c); est.totalCrises += 1; }
  }
  for (const [p, xs] of Object.entries(pontos)) est.pontuacaoMedia[p] = media(xs);
  for (const [k, xs] of Object.entries(pontosPerfil)) est.pontuacaoPorPerfil[k] = media(xs);
  for (const t of Object.keys(resumos[0]?.trilhas ?? {})) est.trilhasFinais[t] = media(fim.map((r) => r.trilhas[t]));
  return est;
}

const pct = (x, n) => (n ? `${((100 * x) / n).toFixed(1)}%` : '—');
const num = (x) => x.toFixed(1);

/** Relatório em Markdown, em português. */
export function formatarRelatorio(est, dados, { semente = '' } = {}) {
  const n = est.partidas;
  const nomeCarta = Object.fromEntries(dados.cartas.map((c) => [c.id, c.nome]));
  const nomeCrise = Object.fromEntries(dados.crises.map((c) => [c.id, c.nome]));
  const linhas = [];
  linhas.push(`# Simulação MANDATO: ${n} partidas entre bots${semente ? ` (semente "${semente}")` : ''}`, '');
  linhas.push('## Desfecho', '');
  linhas.push('| Indicador | Partidas | % |', '| --- | ---: | ---: |');
  linhas.push(`| Mandato concluído | ${est.fimDoMandato} | ${pct(est.fimDoMandato, n)} |`);
  linhas.push(`| Derrota coletiva | ${est.derrotasColetivas} | ${pct(est.derrotasColetivas, n)} |`);
  for (const [t, q] of Object.entries(est.derrotasPorTrilha)) linhas.push(`| · trilha ${t} zerada | ${q} | ${pct(q, n)} |`);
  for (const [a, q] of Object.entries(est.derrotasPorAno).sort()) linhas.push(`| · no ano ${a} | ${q} | ${pct(q, n)} |`);
  linhas.push(`| Reeleição (sobre os mandatos concluídos) | ${est.reeleicoes} | ${pct(est.reeleicoes, est.fimDoMandato)} |`);
  linhas.push(`| Vitória coletiva possível (sobre os concluídos) | ${est.vitoriaColetivaPossivel} | ${pct(est.vitoriaColetivaPossivel, est.fimDoMandato)} |`);
  for (const [m, q] of Object.entries(est.motivosSemVitoria).sort((a, b) => b[1] - a[1])) linhas.push(`| · sem vitória por ${m} | ${q} | ${pct(q, est.fimDoMandato)} |`);
  linhas.push('');
  linhas.push('## Vitórias por papel', '', '| Papel | Vitórias | % das partidas | Pontuação média (0–100) |', '| --- | ---: | ---: | ---: |');
  for (const [p, q] of Object.entries(est.vitoriasPorPapel)) linhas.push(`| ${p} | ${q} | ${pct(q, n)} | ${num(est.pontuacaoMedia[p])} |`);
  linhas.push('', '## Por perfil de bot', '', '| Papel:perfil | Partidas | Vitórias | % vitórias | Pontuação média |', '| --- | ---: | ---: | ---: | ---: |');
  for (const k of Object.keys(est.partidasPorPerfil).sort()) {
    const v = est.vitoriasPorPerfil[k] ?? 0;
    linhas.push(`| ${k} | ${est.partidasPorPerfil[k]} | ${v} | ${pct(v, est.partidasPorPerfil[k])} | ${num(est.pontuacaoPorPerfil[k])} |`);
  }
  linhas.push('', '## Trilhas finais médias (mandatos concluídos)', '', '| Trilha | Média |', '| --- | ---: |');
  for (const [t, v] of Object.entries(est.trilhasFinais)) linhas.push(`| ${t} | ${num(v)} |`);
  const totalCartas = Object.values(est.cartas).reduce((s, v) => s + v, 0);
  linhas.push('', '## Frequência das cartas de programa', '', `Total de programas executados: ${totalCartas} (${num(totalCartas / n)} por partida).`, '', '| Carta | Execuções | Por partida | % dos programas |', '| --- | ---: | ---: | ---: |');
  for (const [id, q] of Object.entries(est.cartas).sort((a, b) => b[1] - a[1])) linhas.push(`| ${nomeCarta[id]} (${id}) | ${q} | ${(q / n).toFixed(2)} | ${pct(q, totalCartas)} |`);
  linhas.push('', '## Frequência das crises', '', `Total de crises: ${est.totalCrises}.`, '', '| Crise | Ocorrências | % das crises |', '| --- | ---: | ---: |');
  for (const [id, q] of Object.entries(est.crises).sort((a, b) => b[1] - a[1])) linhas.push(`| ${nomeCrise[id]} (${id}) | ${q} | ${pct(q, est.totalCrises)} |`);
  linhas.push('');
  return linhas.join('\n');
}
