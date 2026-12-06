// Neblina por papel (R-3.6, regra de ouro 5): o que cada papel pode ver.
import { PARAMETROS } from './parametros.js';
import { nomeacoesVistas } from './nomeacoes.js';

/** R-3.6: programa visto pelo papel. O detalhe (custo real, risco, entregas realizadas) é restrito. */
function programaVisto(programa, papel) {
  const { detalhe, detalheVisivel, detalheObtidoPorPedido, ...publico } = programa;
  const podeVer = papel === 'EXE' || detalheVisivel.includes(papel) || (papel === 'PAR' && programa.contratoPAR);
  return podeVer ? { ...publico, detalhe } : publico;
}

/** Ano corrente visto pelo papel: a proposta de orçamento fica selada até a decisão do LEG (R-5.2). */
function anoCorrenteVisto(ac, papel) {
  const copia = structuredClone(ac);
  const selada = ac.orcamento.deliberacao === null && !['EXE', 'LEG'].includes(papel);
  if (selada) copia.orcamento.proposta = null;
  if (!['EXE', 'LEG'].includes(papel)) { // R-6.10.5: a negociação do bloco operacional é selada
    delete copia.orcamento.blocoOferecido;
    delete copia.orcamento.blocoCedido;
  }
  copia.acoes = { [papel]: Object.fromEntries(Object.entries(ac.acoes).map(([f, porPapel]) => [f, porPapel[papel] ?? 0])) };
  return copia;
}

/**
 * Devolve a visão do papel: estado público, recursos próprios e eventos do log
 * permitidos. O árbitro ('ARB') vê tudo. A visão é sempre uma cópia nova.
 * Com { incluirLog: false } o log fica de fora (os bots não precisam dele).
 */
export function visaoDoPapel(estado, papel, { incluirLog = true } = {}) {
  if (papel === PARAMETROS.PAPEL_ARBITRO) return { papel, ...structuredClone(estado) };

  const validos = [...PARAMETROS.PAPEIS_OBRIGATORIOS, ...PARAMETROS.PAPEIS_OPCIONAIS];
  if (!validos.includes(papel)) throw new RangeError(`papel desconhecido: ${papel}`);
  if (!estado.papeis[papel]) throw new RangeError(`papel não está em jogo: ${papel}`);

  const trilhas = {};
  for (const t of PARAMETROS.TRILHAS_VISIVEIS) trilhas[t] = estado.trilhas[t];
  if (papel === 'CTL') trilhas.risco_integridade = estado.trilhas.risco_integridade; // R-3.1

  return structuredClone({
    papel,
    cenarioId: estado.cenarioId,
    ano: estado.ano,
    fase: estado.fase,
    etapa: estado.etapa,
    status: estado.status,
    papeis: estado.papeis,
    trilhas,
    indicadores: estado.indicadores,
    metas: estado.metas,
    recursos: { [papel]: estado.recursos[papel] },
    programas: estado.programas.map((p) => programaVisto(p, papel)),
    anoCorrente: anoCorrenteVisto(estado.anoCorrente, papel),
    pendentes: estado.pendentes,
    mandato: estado.mandato,
    placar: { [papel]: estado.placar[papel] },
    nomeacoes: nomeacoesVistas(estado, papel),
    passivosRevelados: estado.oculto.passivos
      .filter((p) => p.revelado)
      .map(({ id, valor }) => ({ id, valor })),
    crisesOcorridas: estado.crisesOcorridas,
    resultado: estado.resultado,
    log: incluirLog ? estado.log.filter((ev) => ev.visivel.includes('todos') || ev.visivel.includes(papel)) : [],
  });
}
