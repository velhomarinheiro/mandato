// Relatório de Mandato (R-9.4): debriefing ao fim da partida. Só existe depois do encerramento,
// quando o que era oculto (perfis, riscos, passivos, valor real) vira material de discussão.
import { PARAMETROS } from './parametros.js';

function eventos(estado, tipo) {
  return estado.log.filter((e) => e.tipo === tipo);
}

/** Evolução ano a ano: indicador observado contra valor real (a lição do gaming e do ruído). */
function evolucao(estado) {
  const publicos = eventos(estado, 'relatorio_anual');
  const arbitro = eventos(estado, 'relatorio_anual_arbitro');
  return publicos.map((ev, i) => ({
    ano: i + 1,
    trilhas: ev.dados.trilhas,
    indicadores: ev.dados.indicadores,
    valorReal: arbitro[i]?.dados.valor ?? null,
    confiancaCivica: arbitro[i]?.dados.confianca_civica ?? null,
  }));
}

function crisesDoMandato(estado) {
  const reveladas = eventos(estado, 'crise_revelada');
  const respondidas = eventos(estado, 'crise_respondida');
  const vetadas = eventos(estado, 'crise_vetada');
  return reveladas.map((ev, i) => ({
    ano: i + 1,
    crise: ev.dados.crise,
    papelAtingido: ev.dados.papelAtingido,
    vetada: vetadas.find((v) => v.dados.escolhida === ev.dados.crise)?.dados.sorteada ?? null,
    resposta: respondidas.find((r) => r.dados.crise === ev.dados.crise)?.dados.resposta ?? null,
    // R-8.6: null se a crise não teve foco de atenção (ou foi no último ano)
    atencao: estado.mandato.focosAtencao.find((f) => f.crise === ev.dados.crise)?.atendido ?? null,
  }));
}

/** Explicações dos bots, na ordem em que decidiram (R-11.3). */
function explicacoesDosBots(estado) {
  let ano = 1;
  const saida = [];
  for (const ev of estado.log) {
    if (ev.tipo === 'ano_iniciado') ano = ev.dados.ano;
    if (ev.tipo === 'explicacao_bot') saida.push({ ano, papel: ev.dados.papel, etapa: ev.dados.etapa, frase: ev.dados.frase });
  }
  return saida;
}

/** Relatório completo; lança erro se a partida ainda está em andamento. */
export function relatorioDeMandato(estado) {
  if (estado.status === 'em_andamento') throw new RangeError('o Relatório de Mandato só existe ao fim da partida');
  const riscos = estado.oculto.riscos.map((r) => ({ ...r }));
  return {
    resultado: estado.resultado,
    anoFinal: estado.ano,
    trilhasFinais: { ...estado.trilhas, valor: { ...estado.trilhas.valor } },
    trilhasVisiveis: [...PARAMETROS.TRILHAS_VISIVEIS],
    confiancaCivica: estado.oculto.confianca_civica,
    perfisDasUnidades: { ...estado.oculto.perfis },
    riscos: {
      declaracoesAMaior: riscos.filter((r) => r.tipo === 'declaracao_a_maior'),
      gaming: riscos.filter((r) => r.tipo === 'gaming'),
      irregularidades: riscos.filter((r) => r.tipo === 'irregularidade'),
      patronagem: riscos.filter((r) => r.tipo === 'patronagem'), // R-6.10
    },
    passivos: estado.oculto.passivos.map((p) => ({ ...p })),
    nomeacoes: structuredClone(estado.oculto.nomeacoes), // R-6.10
    evolucao: evolucao(estado),
    crises: crisesDoMandato(estado),
    programas: estado.programas.map((p) => ({
      id: p.id, ano: p.ano, carta: p.carta, area: p.area, publicacao: p.publicacao, emergencial: p.emergencial,
      entregasPrevistas: p.entregasPrevistas, entregasDeclaradas: p.entregasDeclaradas,
      entregasRealizadas: p.detalhe.entregasRealizadas, auditado: p.auditado, sancionado: p.sancionado,
    })),
    explicacoesDosBots: explicacoesDosBots(estado),
  };
}
