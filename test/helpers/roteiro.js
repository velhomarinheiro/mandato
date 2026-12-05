// Decisões fixas e determinísticas para jogar partidas completas nos testes.
// Não é um bot (Marco 4): é um roteiro simples que só usa decisões legais.
import { DADOS } from './fixtures.js';

const carta = (id) => DADOS.cartas.find((c) => c.id === id);
const PRIORIDADE = [
  'saude-busca-ativa-comunitaria',
  'educacao-reforco-escolar',
  'mobilidade-onibus-tempo-real',
  'saude-equipes-familia',
  'mobilidade-orcamento-participativo',
  'transversal-programa-integridade',
];

function proposta(total) {
  const p = { saude: 0, educacao: 0, mobilidade: 0, transparencia: 0, medicao: 0, reserva: 0 };
  let resto = total;
  for (const env of ['medicao', 'transparencia', 'reserva']) {
    if (resto >= 7) { p[env] = 1; resto -= 1; }
  }
  const areas = ['saude', 'educacao', 'mobilidade'];
  areas.forEach((a, i) => { p[a] = Math.floor(resto / 3) + (i < resto % 3 ? 1 : 0); });
  return p;
}

function execucao(e) {
  const saldo = { ...e.anoCorrente.orcamento.saldo };
  let vagas = e.recursos.EXE.limite_programas;
  const programas = [];
  for (const id of PRIORIDADE) {
    if (programas.length >= 3) break;
    const c = carta(id);
    const custo = c.custo_orcamento + (e.anoCorrente.pressaoControle ? 1 : 0);
    const fonte = c.area ?? ['saude', 'educacao', 'mobilidade'].sort((a, b) => saldo[b] - saldo[a])[0];
    if (c.custo_capacidade > vagas || saldo[fonte] < custo) continue;
    saldo[fonte] -= custo;
    vagas -= c.custo_capacidade;
    let publicacao = 'basica';
    if (saldo.transparencia >= 1) { publicacao = 'acessivel'; saldo.transparencia -= 1; }
    programas.push({ carta: id, publicacao, ...(c.area ? {} : { fonte }) });
  }
  const metas = { saude: 'metas_internas' };
  if (e.anoCorrente.forcaRanking) metas.mobilidade = 'ranking_publico';
  const adesoes = programas.map((p) => p.carta).filter((id) => carta(id).exige_soc).slice(0, Math.min(3, e.recursos.SOC.mobilizacao));
  return { EXE: { programas, metas }, SOC: { adesoes } };
}

/** Decisões da etapa atual para o estado `e`. */
export function decisoesRoteiro(e) {
  const doAno = e.programas.filter((p) => p.ano === e.ano);
  switch (e.etapa) {
    case 'proposta':
      return {
        EXE: { proposta: proposta(e.recursos.EXE.orcamento) },
        ...(e.ano === 1 && e.recursos.SOC.mobilizacao >= 2 ? { SOC: { audiencia: 'mobilidade' } } : {}),
      };
    case 'audiencia':
      return e.anoCorrente.orcamento.proposta.saude >= 1 ? { EXE: { remanejar: { de: 'saude', quantidade: 1 } } } : {};
    case 'deliberacao':
      return e.anoCorrente.orcamento.proposta.educacao >= 1 && e.recursos.LEG.emendas >= 1
        ? { LEG: { opcao: 'emendas', cortes: { educacao: 1 } } }
        : { LEG: { opcao: 'aprovar' } };
    case 'execucao':
      return execucao(e);
    case 'declaracao':
      return e.ano === 2 && doAno.length
        ? { EXE: { entregas: { [doAno[0].id]: doAno[0].detalhe.entregasRealizadas + 1 } } }
        : {};
    case 'acoes': {
      const auditorias = doAno.length ? [{ tipo: 'programa', id: doAno[0].id }, { tipo: 'contas' }] : [{ tipo: 'contas' }];
      const soc = doAno.length && e.recursos.SOC.mobilizacao >= 2 ? { pedidos: [doAno.at(-1).id], denuncias: [doAno.at(-1).id] } : {};
      return { CTL: { auditorias: auditorias.slice(0, e.recursos.CTL.fichas_auditoria) }, SOC: soc };
    }
    case 'resposta_pedidos':
      return { EXE: { respostas: Object.fromEntries(e.anoCorrente.controle.pedidos.map((p) => [p.programa, 'responder'])) } };
    case 'responsabilizacao': {
      const revs = e.anoCorrente.controle.revelacoes;
      let capital = e.recursos.EXE.capital_politico;
      const respostas = {};
      for (const r of revs) {
        respostas[r.id] = capital > 0 ? 'pagar_capital' : 'perder_legitimidade';
        if (capital > 0) capital -= 1;
      }
      const pareceres = e.recursos.CTL.fichas_auditoria >= 1 ? [revs[0].id] : [];
      return { EXE: { respostas }, CTL: { pareceres } };
    }
    case 'sorteio':
      return {};
    case 'resposta': {
      const crise = DADOS.crises.find((c) => c.id === e.anoCorrente.crise.id);
      const legal = crise.respostas.find((r) => {
        const ef = r.efeito ?? {};
        return !((ef.capital_politico ?? 0) < 0 && e.recursos.EXE.capital_politico < -ef.capital_politico)
          && !((ef.mobilizacao ?? 0) < 0 && e.recursos.SOC.mobilizacao < -ef.mobilizacao);
      });
      return { [crise.papel_atingido]: { resposta: legal.id } };
    }
    case 'julgamento': {
      const sancionado = e.anoCorrente.controle.revelacoes.some((r) => r.sancionadaPor.length);
      return { LEG: { contas: sancionado ? 'rejeitar' : 'aprovar' } };
    }
    default:
      return {};
  }
}
