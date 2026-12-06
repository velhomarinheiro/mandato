// Diário da partida: eventos do log que o papel pode ver, contados em português.
import { AREAS, PAPEIS_CURTOS, ETAPAS, FASES, TIPOS_RISCO, ORIGENS, CARGOS, descreverFoco } from './textos.js';

const nome = (lista, id) => lista.find((x) => x.id === id)?.nome ?? id;

export function frasesDoEvento(ev, catalogo) {
  const d = ev.dados ?? {};
  const carta = (id) => nome(catalogo.cartas, id);
  const crise = (id) => nome(catalogo.crises, id);
  switch (ev.tipo) {
    case 'mandato_iniciado': return 'Começa o mandato em Porto Esperança.';
    case 'ano_iniciado': return `Começa o ano ${d.ano}.`;
    case 'boletim_publicado': return `Boletim Municipal: sinal de alerta para "${crise(d.alerta)}" (pode ser falso alarme).`;
    case 'proposta_orcamento': return 'O Executivo enviou a proposta de orçamento à Câmara.';
    case 'audiencia_convocada': return `A Sociedade Civil convocou audiência pública sobre ${AREAS[d.area] ?? d.area}.`;
    case 'audiencia_resolvida': return d.atendida ? 'O Executivo atendeu a audiência pública.' : 'O Executivo ignorou a audiência pública.';
    case 'orcamento_aprovado':
      return { aprovar: 'A Câmara aprovou o orçamento.', emendas: 'A Câmara aprovou o orçamento com emendas.', rejeitar: 'A Câmara rejeitou o orçamento: o Executivo executa 70% da proposta.' }[d.opcao] ?? 'Orçamento deliberado.';
    case 'programas_executados':
      return d.programas.length ? `Programas executados: ${d.programas.map((p) => carta(p.carta)).join('; ')}.` : 'Nenhum programa executado neste ano.';
    case 'metas_definidas': return `Regime de metas: ${Object.entries(d.metas).map(([a, r]) => `${AREAS[a]} ${r.replace(/_/g, ' ')}`).join(', ')}.`;
    case 'entregas_declaradas': return 'O Executivo declarou as entregas do ano.';
    case 'acoes_de_controle': {
      const n = (x) => (Array.isArray(x) ? x.length : 0);
      return `Controle no ano: ${n(d.auditorias)} auditoria(s), ${n(d.pedidos)} pedido(s) de acesso, ${n(d.denuncias)} denúncia(s).`;
    }
    case 'pedidos_respondidos': return 'O Executivo respondeu aos pedidos de acesso.';
    case 'revelacao_publica': {
      const riscos = (d.riscos ?? []).map((r) => TIPOS_RISCO[r.tipo] ?? r.tipo);
      if (d.origem === 'patronagem') return `Revelação pública: a imprensa expôs uma nomeação por patronagem (${(CARGOS[d.cargo] ?? d.cargo ?? '').toLowerCase()}).`;
      return `Revelação pública (${ORIGENS[d.origem] ?? d.origem ?? 'achado'})${riscos.length ? `: ${[...new Set(riscos)].join(', ')}` : ''}.`;
    }
    case 'responsabilizacao': return 'Responsabilização: sanções, respostas e mobilização sobre as revelações do ano.';
    case 'tema_em_evidencia': return `Tema em evidência depois de "${crise(d.crise)}": a população espera que o governo ${descreverFoco(d.foco, catalogo)}.`;
    case 'atencao_avaliada': return d.atendido
      ? `O governo atendeu ao tema em evidência ("${crise(d.crise)}"): legitimidade +${d.delta}.`
      : `O governo ignorou o tema em evidência ("${crise(d.crise)}"): legitimidade ${d.delta}.`;
    case 'nomeacoes_feitas': {
      const pat = Object.entries(d.cargos ?? {}).filter(([, f]) => f === 'patronagem').map(([c]) => (CARGOS[c] ?? c).toLowerCase());
      return pat.length
        ? `Nomeações do ano: patronagem em ${pat.join(', ')}${d.capital ? ` (+${d.capital} de capital político)` : ''}; o resto por mérito.`
        : 'Nomeações do ano: todos os cargos por mérito.';
    }
    case 'bloco_cedido': return 'A Câmara aceitou o bloco de cargos operacionais oferecido pelo Executivo (conta como emenda atendida).';
    case 'merito_premiado': return `Dois anos de nomeações técnicas por mérito: Capacidade estatal +${d.ganho}.`;
    case 'crise_revelada': return `Crise do ano: ${crise(d.crise)} (atinge ${PAPEIS_CURTOS[d.papelAtingido] ?? d.papelAtingido}).`;
    case 'crise_respondida': return `Resposta à crise: ${catalogo.crises.find((c) => c.id === d.crise)?.respostas.find((r) => r.id === d.resposta)?.texto ?? d.resposta}.`;
    case 'contas_julgadas': return d.contas === 'rejeitar' ? 'A Câmara rejeitou as contas do Executivo.' : 'A Câmara aprovou as contas do Executivo.';
    case 'relatorio_anual': return 'Relatório anual publicado: trilhas e indicadores atualizados.';
    case 'passivos_revelados': return `Passivos ocultos revelados: −${(d.passivos ?? []).reduce((s, p) => s + p.valor, 0)} de Saúde fiscal.`;
    case 'recuperacao_fiscal': return d.ganho > 0 ? `Reserva e sobras recuperaram ${d.ganho} de Saúde fiscal.` : null;
    case 'pressao_de_controle_ativa': return 'Pressão de controle: no próximo ano, cada programa custa 1 a mais.';
    case 'eleicao': return d.reeleito ? 'Eleição: o governo foi reeleito.' : 'Eleição: o governo não se reelegeu.';
    case 'derrota_coletiva': return 'Derrota coletiva: uma trilha vital chegou a zero.';
    case 'mandato_encerrado': return 'O mandato terminou. Veja o Relatório de Mandato.';
    case 'fase_resolvida': return `Fase ${FASES[d.fase] ?? d.fase} concluída.`;
    case 'explicacao_bot': return `(bot) ${d.frase}`;
    case 'recursos_do_ano': return 'Seus recursos do ano foram renovados.';
    case 'programas_detalhe': case 'adesoes_soc': case 'propostas_par': case 'favorecimento':
      return null; // já aparecem em outros eventos ou na sua visão
    default: return ETAPAS[ev.tipo] ?? null;
  }
}
