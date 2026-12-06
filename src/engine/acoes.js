// Ações legais por papel e etapa (R-11.1). Recebe a VISÃO do papel (R-11.4) e
// devolve o menu do que ele pode decidir agora, ou null se ele não decide.
// Bots montam decisões só com itens deste menu; o motor valida tudo em resolverEtapa.
import { PARAMETROS } from './parametros.js';
import { ETAPAS } from './fases.js';
import { buscarCrise } from './comum.js';
import { respostaLegal } from './crises.js';

const acoesRestantes = (visao) =>
  PARAMETROS.PONTOS_ACAO_POR_FASE - (visao.anoCorrente.acoes?.[visao.papel]?.[visao.fase] ?? 0);

const programasDoAno = (visao) => visao.programas.filter((p) => p.ano === visao.ano);

/** Papéis que decidem na etapa atual, calculados a partir da visão. */
export function papeisDaEtapa(visao, dados) {
  if (visao.status !== 'em_andamento') return [];
  const def = ETAPAS[visao.fase].find((x) => x.id === visao.etapa);
  return def ? def.papeis(visao, dados) : [];
}

const MENUS = {
  proposta: {
    EXE: (v, dados) => ({
      total: v.recursos.EXE.orcamento,
      envelopes: [...PARAMETROS.ENVELOPES],
      areas: [...dados.cenario.areas],
      custoMedicao: PARAMETROS.CUSTO_MEDICAO,
      podeCederBloco: true, // R-6.10.5
    }),
    SOC: (v, dados) => {
      const pode = v.recursos.SOC.mobilizacao >= PARAMETROS.CUSTO_AUDIENCIA && acoesRestantes(v) >= 1;
      return { custoAudiencia: PARAMETROS.CUSTO_AUDIENCIA, areasAudiencia: pode ? [...dados.cenario.areas] : [] };
    },
  },
  audiencia: {
    EXE: (v) => {
      const { area } = v.anoCorrente.audiencia;
      const proposta = v.anoCorrente.orcamento.proposta;
      const origens = PARAMETROS.ENVELOPES
        .filter((e) => e !== area && proposta[e] >= 1)
        .map((e) => ({ de: e, maximo: proposta[e] }));
      return { area, origens };
    },
  },
  deliberacao: {
    LEG: (v) => ({
      proposta: { ...v.anoCorrente.orcamento.proposta },
      opcoes: ['aprovar', ...(v.recursos.LEG.emendas >= 1 ? ['emendas'] : []), 'rejeitar'],
      emendasDisponiveis: v.recursos.LEG.emendas,
      blocoOferecido: Boolean(v.anoCorrente.orcamento.blocoOferecido), // R-6.10.5
    }),
  },
  execucao: {
    EXE: (v, dados) => {
      const saldo = { ...v.anoCorrente.orcamento.saldo };
      const pressao = v.anoCorrente.pressaoControle;
      const limiteVagas = v.recursos.EXE.limite_programas;
      const cartas = dados.cartas
        .map((c) => ({
          id: c.id,
          area: c.area,
          tipo: c.tipo,
          vagas: c.custo_capacidade,
          custo: c.custo_orcamento + (pressao ? 1 : 0),
          entregas: c.entregas_base,
          efeitoValor: c.efeito_valor,
          efeitosExtras: { ...(c.efeitos_extras ?? {}) },
          incentivoGaming: c.incentivo_gaming ?? 0,
          risco: c.risco,
          exigeSoc: c.exige_soc,
          fontes: c.area ? [c.area] : [...dados.cenario.areas],
        }))
        .filter((c) => c.vagas <= limiteVagas && c.fontes.some((f) => saldo[f] >= c.custo));
      return {
        cartas,
        saldo,
        limiteVagas,
        limiteAcoes: acoesRestantes(v),
        pressaoControle: pressao,
        publicacoes: [...PARAMETROS.PUBLICACOES],
        custoPublicacaoAcessivel: PARAMETROS.CUSTO_PUBLICACAO_ACESSIVEL,
        regimes: [...PARAMETROS.REGIMES],
        metasAtuais: { ...v.metas },
        exigeRanking: v.anoCorrente.forcaRanking,
        capitalPolitico: v.recursos.EXE.capital_politico,
        cargos: [...dados.cenario.areas, 'operacional'], // R-6.10
        formasDeNomeacao: ['merito', 'patronagem'],
        blocoCedido: Boolean(v.anoCorrente.orcamento.blocoCedido),
        ganhoPatronagem: { tecnico: PARAMETROS.CAPITAL_PATRONAGEM_TECNICO, bloco: PARAMETROS.CAPITAL_PATRONAGEM_BLOCO },
      };
    },
    SOC: (v, dados) => ({
      adesoes: dados.cartas.filter((c) => c.exige_soc).map((c) => c.id),
      maximo: Math.min(acoesRestantes(v), v.recursos.SOC.mobilizacao),
    }),
    PAR: (v, dados) => ({
      precoBaixo: dados.cartas.filter((c) => c.tipo === 'contrato').map((c) => c.id),
      maximo: Math.min(acoesRestantes(v), v.recursos.PAR.propostas),
    }),
  },
  declaracao: {
    EXE: (v) => ({
      programas: programasDoAno(v).map((p) => ({ id: p.id, realizadas: p.detalhe.entregasRealizadas, publicacao: p.publicacao })),
    }),
  },
  acoes: {
    CTL: (v, dados) => ({
      alvos: [
        ...programasDoAno(v).map((p) => ({ tipo: 'programa', id: p.id })),
        ...dados.cenario.areas.map((area) => ({ tipo: 'area', area })),
        { tipo: 'contas' },
        { tipo: 'nomeacoes' }, // R-6.10
      ],
      maximo: Math.min(acoesRestantes(v), v.recursos.CTL.fichas_auditoria),
      limiarPressao: PARAMETROS.LIMIAR_PRESSAO_CONTROLE,
    }),
    SOC: (v) => ({
      programas: programasDoAno(v).map((p) => p.id),
      maximo: Math.min(acoesRestantes(v), v.recursos.SOC.mobilizacao),
    }),
  },
  resposta_pedidos: {
    EXE: (v) => ({
      pedidos: v.anoCorrente.controle.pedidos.filter((p) => p.resposta === null).map((p) => p.programa),
      opcoes: ['responder', 'recusar'],
    }),
  },
  responsabilizacao: {
    EXE: (v) => ({ revelacoes: v.anoCorrente.controle.revelacoes.map((r) => r.id), opcoes: ['pagar_capital', 'perder_legitimidade'], capitalPolitico: v.recursos.EXE.capital_politico }),
    CTL: (v) => ({ revelacoes: v.anoCorrente.controle.revelacoes.map((r) => r.id), maximo: Math.min(acoesRestantes(v), v.recursos.CTL.fichas_auditoria) }),
    LEG: (v) => ({ revelacoes: v.anoCorrente.controle.revelacoes.map((r) => r.id), cpiDisponivel: v.recursos.LEG.cpi > 0 }),
    SOC: (v) => ({ revelacoes: v.anoCorrente.controle.revelacoes.map((r) => r.id), maximo: Math.min(acoesRestantes(v), v.recursos.SOC.mobilizacao) }),
  },
  sorteio: {
    SOC: (v, dados) => {
      const crise = buscarCrise(dados, v.anoCorrente.crise.id);
      const temRevelacao = Boolean(crise.efeito_imediato?.revelacao);
      return { crise: crise.id, podeMobilizar: temRevelacao && v.recursos.SOC.mobilizacao >= PARAMETROS.CUSTO_MOBILIZAR_REVELACAO && acoesRestantes(v) >= 1 };
    },
  },
  resposta: {
    // O papel atingido pela crise (EXE ou SOC).
    '*': (v, dados) => {
      const crise = buscarCrise(dados, v.anoCorrente.crise.id);
      const recursosVisiveis = { recursos: { EXE: { capital_politico: v.recursos.EXE?.capital_politico ?? 0 }, SOC: { mobilizacao: v.recursos.SOC?.mobilizacao ?? 0 } } };
      return {
        crise: crise.id,
        respostas: crise.respostas.filter((r) => respostaLegal(recursosVisiveis, r)).map((r) => r.id),
        respostaPadrao: crise.resposta_padrao,
      };
    },
  },
  julgamento: {
    LEG: () => ({ opcoes: ['aprovar', 'rejeitar'] }),
  },
};

/**
 * R-11.1: menu de ações legais do papel na etapa atual, a partir da sua visão.
 * Devolve null se o papel não decide agora.
 */
export function acoesLegais(visao, dados) {
  if (!papeisDaEtapa(visao, dados).includes(visao.papel)) return null;
  const porEtapa = MENUS[visao.etapa] ?? {};
  const gerar = porEtapa[visao.papel] ?? porEtapa['*'];
  if (!gerar) return null;
  return { etapa: visao.etapa, fase: visao.fase, papel: visao.papel, ...gerar(visao, dados) };
}
