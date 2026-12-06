// Bot do Controle (R-11). Perfis (exemplo de R-11.2):
// - rigoroso: usa todas as fichas em auditorias e sanciona tudo o que encontra (arrisca a pressão de controle).
// - orientador: audita pouco e com foco, fica abaixo do limiar de pressão e sanciona só o grave.
import { NOME_AREA, nomeCarta, listar, ordenarPor } from './comum.js';

export const PERFIS_CTL = ['rigoroso', 'orientador'];

/** Suspeita estimada de um programa com o que o CTL vê (detalhe, se houver; senão a carta). */
function suspeitaDoPrograma(programa, dados) {
  const carta = dados.cartas.find((c) => c.id === programa.carta);
  let risco = programa.detalhe ? programa.detalhe.risco : carta.risco - (programa.publicacao === 'acessivel' ? 1 : 0);
  if (programa.emergencial) risco += 1;
  if (programa.detalhe && programa.entregasDeclaradas > programa.detalhe.entregasRealizadas) risco += 5; // fraude visível
  if (carta.tipo === 'contrato') risco += 0.5;
  return risco;
}

const LIMIAR_INDICADOR_SUSPEITO = 3;

/**
 * R-6.10.7: patronagem já sabida (transparência alta) atrai os dois perfis; o rigoroso também
 * audita as nomeações quando um indicador de área despenca, sinal de cargo técnico mal ocupado.
 */
function pesoNomeacoes(visao, perfil) {
  const doAno = (visao.nomeacoes ?? []).find((n) => n.ano === visao.ano);
  if (doAno) return doAno.patronagem > 0 ? 3 + doAno.patronagem : 0;
  if (perfil !== 'rigoroso') return 0;
  return Object.values(visao.indicadores).some((v) => v <= LIMIAR_INDICADOR_SUSPEITO) ? 2 : 0;
}

function acoes(visao, menu, dados, perfil) {
  const programas = visao.programas.filter((p) => p.ano === visao.ano);
  const porId = new Map(programas.map((p) => [p.id, p]));
  const candidatos = menu.alvos.map((alvo) => {
    let peso = 0;
    if (alvo.tipo === 'programa') peso = suspeitaDoPrograma(porId.get(alvo.id), dados);
    if (alvo.tipo === 'area') {
      const regime = visao.metas[alvo.area];
      peso = (regime === 'ranking_publico' || regime === 'metas_com_punicao' ? 2.5 : 0)
        + programas.filter((p) => p.area === alvo.area).length * 0.5;
    }
    if (alvo.tipo === 'contas') peso = visao.passivosRevelados.length === 0 ? 1.5 : 0.2;
    if (alvo.tipo === 'nomeacoes') peso = pesoNomeacoes(visao, perfil);
    return { alvo, peso };
  });
  const limite = perfil === 'rigoroso'
    ? menu.maximo
    : Math.min(menu.maximo - 1, menu.limiarPressao - 1, visao.trilhas.risco_integridade >= 6 ? 2 : 1);
  const escolhidos = ordenarPor(candidatos.filter((c) => c.peso > 0), (c) => c.peso).slice(0, Math.max(0, limite)).map((c) => c.alvo);
  const nomes = escolhidos.map((a) => (a.tipo === 'programa' ? nomeCarta(dados, porId.get(a.id).carta) : a.tipo === 'area' ? `a área de ${NOME_AREA[a.area]}` : a.tipo === 'nomeacoes' ? 'as nomeações do ano' : 'as contas gerais'));
  const explicacao = escolhidos.length
    ? `Auditei ${listar(nomes)}${perfil === 'orientador' ? ', ficando abaixo do limiar de pressão de controle' : ''}.`
    : 'Não auditei neste ano: nenhum alvo justificava o custo.';
  return { decisao: { auditorias: escolhidos }, explicacao };
}

function responsabilizacao(visao, menu, perfil) {
  const revs = visao.anoCorrente.controle.revelacoes.filter((r) => menu.revelacoes.includes(r.id));
  const elegiveis = perfil === 'rigoroso' ? revs : revs.filter((r) => r.saliencia >= 0.7);
  const pareceres = ordenarPor(elegiveis, (r) => r.saliencia).slice(0, menu.maximo).map((r) => r.id);
  return {
    decisao: { pareceres },
    explicacao: pareceres.length
      ? `Emiti ${pareceres.length} parecer(es) sancionador(es)${perfil === 'orientador' ? ' só para os achados graves' : ''}.`
      : perfil === 'orientador' ? 'Preferi orientar a sancionar: nenhum achado grave o bastante.' : 'Sem fichas para emitir parecer sancionador.',
  };
}

/** Decide pelo Controle na etapa do menu. */
export function decidirCTL(visao, menu, dados, perfil = 'orientador') {
  switch (menu.etapa) {
    case 'acoes': return acoes(visao, menu, dados, perfil);
    case 'responsabilizacao': return responsabilizacao(visao, menu, perfil);
    default: return { decisao: {}, explicacao: 'Sem decisão nesta etapa.' };
  }
}
