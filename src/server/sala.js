// Sala de jogo como fonte de eventos (regra de ouro 7). Funções puras: recebem a sala
// e um comando, devolvem eventos; `aplicarEvento` reduz cada evento sobre a sala.
// O estado do motor é refeito repetindo as decisões registradas: nada vive só em memória.
import { criarPartida } from '../engine/estado.js';
import { resolverEtapa, etapaAtual } from '../engine/fases.js';
import { visaoDoPapel } from '../engine/visao.js';
import { acoesLegais } from '../engine/acoes.js';
import { PARAMETROS } from '../engine/parametros.js';
import { decidirBot, PERFIS } from '../bots/index.js';
import { relatorioDeMandato } from '../engine/relatorio.js';

const PAPEIS_VALIDOS = [...PARAMETROS.PAPEIS_OBRIGATORIOS, ...PARAMETROS.PAPEIS_OPCIONAIS];
const LIMITE_ETAPAS_AUTOMATICAS = 500;

export class ErroDeSala extends Error {
  constructor(mensagem, codigo = 'invalido') {
    super(mensagem);
    this.codigo = codigo;
  }
}

/**
 * Valida e completa a configuração de papéis: { EXE: { controle: 'humano' }, LEG: { controle: 'bot', perfilBot: 'fisiologico' } }.
 * Papéis obrigatórios ausentes viram bots com o primeiro perfil; o PAR só entra se for pedido.
 */
export function normalizarConfigPapeis(papeis = {}) {
  const saida = {};
  for (const p of Object.keys(papeis)) if (!PAPEIS_VALIDOS.includes(p)) throw new ErroDeSala(`papel desconhecido: ${p}`);
  for (const p of PAPEIS_VALIDOS) {
    const cfg = papeis[p];
    if (cfg === undefined) {
      if (PARAMETROS.PAPEIS_OBRIGATORIOS.includes(p)) saida[p] = { controle: 'bot', perfilBot: PERFIS[p][0] };
      continue;
    }
    if (cfg.controle === 'humano') saida[p] = { controle: 'humano' };
    else if (cfg.controle === 'bot') {
      const perfil = cfg.perfilBot ?? PERFIS[p][0];
      if (!PERFIS[p].includes(perfil)) throw new ErroDeSala(`perfil de bot inválido para ${p}: ${perfil} (use ${PERFIS[p].join(' ou ')})`);
      saida[p] = { controle: 'bot', perfilBot: perfil };
    } else throw new ErroDeSala(`controle inválido para ${p}: use humano ou bot`);
  }
  return saida;
}

/**
 * Cronômetro da sala: minutos por etapa (null = sem prazo) e minutos da resposta à crise (R-8.4).
 * Sem configuração, as etapas não têm prazo e a resposta à crise tem o prazo padrão da R-8.4.
 */
export function normalizarCronometro(cronometro = {}) {
  const minutos = (v, rotulo) => {
    if (v === null || v === undefined || v === 0) return null;
    if (!Number.isInteger(v) || v < 1 || v > PARAMETROS.PRAZO_MAXIMO_MINUTOS) throw new ErroDeSala(`${rotulo} inválido: use de 1 a ${PARAMETROS.PRAZO_MAXIMO_MINUTOS} minutos ou nenhum`);
    return v;
  };
  return {
    etapaMinutos: minutos(cronometro.etapaMinutos, 'prazo por etapa'),
    respostaCriseMinutos: cronometro.respostaCriseMinutos === undefined
      ? PARAMETROS.PRAZO_RESPOSTA_CRISE_MINUTOS
      : minutos(cronometro.respostaCriseMinutos, 'prazo da resposta à crise'),
  };
}

const SEM_CRONOMETRO = Object.freeze({ etapaMinutos: null, respostaCriseMinutos: null });

/** Sala vazia, antes do primeiro evento. */
function salaVazia() {
  return { codigo: null, config: null, estado: null, jogadores: {}, professor: null, intencoes: {}, seq: 0, etapaDesde: null, prazoExtraSegundos: 0, semPrazo: false };
}

/** Início de uma etapa nova: o relógio recomeça (o instante `em` vem do evento, carimbado pelo servidor). */
function reiniciarRelogio(s, em) {
  s.etapaDesde = em ?? null;
  s.prazoExtraSegundos = 0;
  s.semPrazo = false;
}

/** Aplica um evento da sala e devolve a sala nova (não altera a recebida). */
export function aplicarEvento(sala, evento, dados) {
  const s = { ...sala, jogadores: { ...sala.jogadores }, intencoes: { ...sala.intencoes }, seq: sala.seq + 1 };
  const d = evento.dados;
  switch (evento.tipo) {
    case 'sala_criada':
      s.codigo = d.codigo;
      // Salas gravadas antes do cronômetro não têm `cronometro` no evento: continuam sem prazo.
      s.config = { semente: d.semente, papeis: d.papeis, cenarioId: d.cenarioId, professorArbitra: Boolean(d.professorArbitra), cronometro: d.cronometro ?? SEM_CRONOMETRO };
      s.professor = { tokenHash: d.tokenProfessorHash };
      s.estado = criarPartida(dados.cenario, d.semente, d.papeis);
      reiniciarRelogio(s, d.em);
      break;
    case 'jogador_entrou':
      s.jogadores[d.papel] = { jogador: d.jogador, tokenHash: d.tokenHash };
      break;
    case 'intencao_registrada':
      s.intencoes[d.papel] = d.decisao;
      break;
    case 'etapa_resolvida':
      s.estado = resolverEtapa(s.estado, dados, d.decisoes, d.explicacoes).estado;
      s.intencoes = {};
      reiniciarRelogio(s, d.em);
      break;
    case 'prazo_ajustado':
      if (d.semPrazo) s.semPrazo = true;
      else s.prazoExtraSegundos = sala.prazoExtraSegundos + d.acrescimoSegundos;
      break;
    default:
      throw new ErroDeSala(`evento de sala desconhecido: ${evento.tipo}`);
  }
  return s;
}

/** Refaz a sala a partir dos eventos guardados (reinício do servidor). */
export function reconstruirSala(eventos, dados) {
  return eventos.reduce((s, ev) => aplicarEvento(s, ev, dados), salaVazia());
}

/** Evento de criação: semente, papéis e hash da credencial do professor. */
export function eventoDeCriacao({ codigo, semente, papeis, cenarioId, tokenProfessorHash, professorArbitra = false, cronometro }) {
  return { tipo: 'sala_criada', dados: { codigo, semente, papeis: normalizarConfigPapeis(papeis), cenarioId, tokenProfessorHash, professorArbitra: Boolean(professorArbitra), cronometro: normalizarCronometro(cronometro) } };
}

/**
 * Prazo da etapa atual: { ate (ms desde 1970, relógio do servidor), totalSegundos } ou null.
 * Só há prazo se alguma equipe de alunos estiver decidindo (o professor árbitro não tem prazo).
 * Na resposta à crise vale o prazo da R-8.4; nas demais etapas, o prazo por etapa da sala.
 */
export function prazoDaEtapa(sala, dados) {
  if (sala.estado.status !== 'em_andamento' || sala.etapaDesde === null || sala.semPrazo) return null;
  if (!papeisAguardados(sala, dados).some((p) => p !== PARAMETROS.PAPEL_ARBITRO)) return null;
  const { etapaMinutos, respostaCriseMinutos } = sala.config.cronometro;
  const minutos = sala.estado.etapa === 'resposta' ? respostaCriseMinutos : etapaMinutos;
  if (!minutos) return null;
  const totalSegundos = minutos * 60 + sala.prazoExtraSegundos;
  return { ate: sala.etapaDesde + totalSegundos * 1000, totalSegundos };
}

const ehHumano = (sala, papel) => sala.config.papeis[papel]?.controle === 'humano';

/** Papéis humanos que precisam decidir na etapa atual (têm menu de ações) e ainda não decidiram. */
export function papeisAguardados(sala, dados) {
  return humanosDaEtapa(sala, dados).filter((p) => !(p in sala.intencoes));
}

function humanosDaEtapa(sala, dados) {
  const etapa = etapaAtual(sala.estado, dados);
  if (!etapa) return [];
  return etapa.papeis.filter((p) => (p === PARAMETROS.PAPEL_ARBITRO
    ? sala.config.professorArbitra && Boolean(menuDoArbitro(sala, dados))
    : ehHumano(sala, p) && acoesLegais(visaoDoPapel(sala.estado, p, { incluirLog: false }), dados)));
}

/** R-8.2: menu do árbitro humano (professor) no sorteio da crise: manter a sorteada ou vetá-la por outra. */
export function menuDoArbitro(sala, dados) {
  const e = sala.estado;
  if (e.status !== 'em_andamento' || e.etapa !== 'sorteio' || !e.anoCorrente.crise) return null;
  const sorteada = e.anoCorrente.crise.id;
  return {
    etapa: 'sorteio',
    fase: e.fase,
    papel: PARAMETROS.PAPEL_ARBITRO,
    sorteada,
    substitutas: dados.crises.map((c) => c.id).filter((id) => id !== sorteada && !e.crisesOcorridas.includes(id)),
  };
}

/** Decisões dos bots na etapa atual (só papéis de bot com menu). */
function decisoesDosBots(sala, dados) {
  const etapa = etapaAtual(sala.estado, dados);
  const decisoes = {};
  const explicacoes = {};
  for (const papel of etapa.papeis) {
    const cfg = sala.config.papeis[papel];
    if (cfg?.controle !== 'bot') continue;
    const r = decidirBot(visaoDoPapel(sala.estado, papel, { incluirLog: false }), dados, cfg.perfilBot);
    if (!r) continue;
    decisoes[papel] = r.decisao;
    explicacoes[papel] = r.explicacao;
  }
  return { decisoes, explicacoes };
}

/**
 * Resolve etapas enquanto nenhum humano precisar decidir (ou se `forcar`, a atual mesmo sem todos).
 * Devolve os eventos `etapa_resolvida` gerados, já aplicados em sequência a partir de `sala`.
 */
export function avancarAutomatico(sala, dados, { forcar = false, motivo = 'professor' } = {}) {
  const eventos = [];
  let s = sala;
  for (let n = 0; s.estado.status === 'em_andamento'; n++) {
    if (n > LIMITE_ETAPAS_AUTOMATICAS) throw new Error('limite de etapas automáticas excedido');
    if (papeisAguardados(s, dados).length > 0 && !(forcar && n === 0)) break;
    const bots = decisoesDosBots(s, dados);
    const humanos = Object.fromEntries(Object.entries(s.intencoes).filter(([p]) => humanosDaEtapa(s, dados).includes(p)));
    const ev = { tipo: 'etapa_resolvida', dados: { decisoes: { ...bots.decisoes, ...humanos }, explicacoes: bots.explicacoes, ...(forcar && n === 0 ? { forcada: true, motivo } : {}) } };
    s = aplicarEvento(s, ev, dados); // lança erro se a combinação de decisões for ilegal
    eventos.push(ev);
  }
  return { sala: s, eventos };
}

/** Comando: um papel ocupa sua vaga. */
export function comandoEntrar(sala, papel, { jogador, tokenHash }) {
  if (!sala.config.papeis[papel]) throw new ErroDeSala(`o papel ${papel} não está nesta sala`, 'nao_encontrado');
  if (!ehHumano(sala, papel)) throw new ErroDeSala(`o papel ${papel} é jogado por bot nesta sala`);
  if (sala.jogadores[papel]) throw new ErroDeSala(`o papel ${papel} já está ocupado`, 'conflito');
  return [{ tipo: 'jogador_entrou', dados: { papel, jogador, tokenHash } }];
}

/**
 * Comando: um humano registra a decisão da etapa. O motor valida a decisão isolada
 * (simulando a etapa com as demais intenções); se todos os humanos já decidiram, a etapa
 * se resolve e as etapas só de bots seguem automaticamente.
 */
export function comandoDecidir(sala, papel, decisao, dados) {
  if (sala.estado.status !== 'em_andamento') throw new ErroDeSala('a partida já terminou', 'conflito');
  if (!humanosDaEtapa(sala, dados).includes(papel)) throw new ErroDeSala(`${papel} não decide agora (${sala.estado.fase}/${sala.estado.etapa})`, 'conflito');
  if (decisao === null || typeof decisao !== 'object' || Array.isArray(decisao)) throw new ErroDeSala('a decisão deve ser um objeto');
  const intencoes = { ...sala.intencoes, [papel]: decisao };
  try {
    resolverEtapa(sala.estado, dados, intencoes);
  } catch (err) {
    throw new ErroDeSala(`decisão recusada pelo motor: ${err.message}`);
  }
  const ev = { tipo: 'intencao_registrada', dados: { papel, decisao } };
  const depois = aplicarEvento(sala, ev, dados);
  try {
    return [ev, ...avancarAutomatico(depois, dados).eventos];
  } catch (err) {
    throw new ErroDeSala(`decisão recusada pelo motor: ${err.message}`);
  }
}

/** Comando do professor: resolve a etapa atual com as decisões que houver (faltantes ficam no padrão). */
export function comandoForcarAvanco(sala, dados) {
  if (sala.estado.status !== 'em_andamento') throw new ErroDeSala('a partida já terminou', 'conflito');
  return avancarAutomatico(sala, dados, { forcar: true }).eventos;
}

/**
 * Comando do relógio: se o prazo da etapa acabou, resolve a etapa como no avanço forçado
 * (R-8.4: na resposta à crise, quem não respondeu fica com a opção padrão, a pior). Senão, nada.
 */
export function comandoPrazoEsgotado(sala, dados, agora) {
  const prazo = prazoDaEtapa(sala, dados);
  if (!prazo || agora < prazo.ate) return [];
  return avancarAutomatico(sala, dados, { forcar: true, motivo: 'prazo' }).eventos;
}

/** Comando do professor: acrescenta minutos ao prazo da etapa atual ou tira o prazo dela. */
export function comandoAjustarPrazo(sala, dados, { acrescimoMinutos, semPrazo } = {}) {
  if (!prazoDaEtapa(sala, dados)) throw new ErroDeSala('a etapa atual não tem prazo correndo', 'conflito');
  if (semPrazo) return [{ tipo: 'prazo_ajustado', dados: { semPrazo: true } }];
  if (!Number.isInteger(acrescimoMinutos) || acrescimoMinutos < 1 || acrescimoMinutos > PARAMETROS.PRAZO_MAXIMO_MINUTOS) {
    throw new ErroDeSala(`acréscimo inválido: use de 1 a ${PARAMETROS.PRAZO_MAXIMO_MINUTOS} minutos`);
  }
  return [{ tipo: 'prazo_ajustado', dados: { acrescimoSegundos: acrescimoMinutos * 60 } }];
}

/** Resumo público da sala (sem segredos): quem é humano ou bot, quem ocupou, etapa e quem falta decidir. */
export function resumoDaSala(sala, dados) {
  const e = sala.estado;
  return {
    codigo: sala.codigo,
    status: e.status,
    ano: e.ano,
    fase: e.fase,
    etapa: e.etapa,
    papeis: Object.fromEntries(Object.entries(sala.config.papeis).map(([p, cfg]) => [p, {
      controle: cfg.controle,
      ...(cfg.controle === 'bot' ? { perfilBot: cfg.perfilBot } : { ocupado: Boolean(sala.jogadores[p]) }),
    }])),
    aguardando: papeisAguardados(sala, dados),
    cronometro: sala.config.cronometro,
    prazo: prazoDaEtapa(sala, dados),
  };
}

/** Pacote que o servidor envia a um jogador: só a visão do seu papel (regra de ouro 5) e o menu do motor. */
export function pacoteDoJogador(sala, papel, dados) {
  const visao = visaoDoPapel(sala.estado, papel);
  return {
    sala: resumoDaSala(sala, dados),
    papel,
    visao,
    menu: humanosDaEtapa(sala, dados).includes(papel) ? acoesLegais(visao, dados) : null,
    minhaDecisao: sala.intencoes[papel] ?? null,
    relatorio: sala.estado.status === 'em_andamento' ? null : relatorioDeMandato(sala.estado),
  };
}

/** Pacote do professor: resumo, trilhas públicas e resultado. Nunca o estado completo (regra de ouro 5). */
export function pacoteDoProfessor(sala, dados) {
  const e = sala.estado;
  const trilhas = Object.fromEntries(PARAMETROS.TRILHAS_VISIVEIS.map((t) => [t, e.trilhas[t]]));
  return {
    sala: resumoDaSala(sala, dados),
    papel: 'professor',
    trilhas,
    indicadores: e.indicadores,
    resultado: e.status === 'em_andamento' ? null : e.resultado,
    professorArbitra: sala.config.professorArbitra,
    menu: humanosDaEtapa(sala, dados).includes(PARAMETROS.PAPEL_ARBITRO) ? menuDoArbitro(sala, dados) : null,
    minhaDecisao: sala.intencoes[PARAMETROS.PAPEL_ARBITRO] ?? null,
    historico: historicoPublico(e),
    relatorio: e.status === 'em_andamento' ? null : relatorioDeMandato(e),
  };
}

/** Trilhas públicas e indicadores de cada ano já apurado (para o painel do professor). */
function historicoPublico(estado) {
  return estado.log.filter((ev) => ev.tipo === 'relatorio_anual').map((ev, i) => ({ ano: i + 1, trilhas: ev.dados.trilhas, indicadores: ev.dados.indicadores }));
}
