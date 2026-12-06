// Criação da partida (R-2.1 a R-2.7).
import { PARAMETROS } from './parametros.js';
import { criarRng, escolherPonderado, inteiro } from './rng.js';
import { calcularIndicadores, margemDeErro } from './indicadores.js';
import { calcularRecursos } from './recursos.js';
import { registrarNaCopia } from './log.js';
import { novoAnoCorrente, pendentesVazios, placarInicial } from './comum.js';

/** R-2.3: normaliza e valida os papéis em jogo. Aceita objeto { EXE: { controle } } ou lista de códigos. */
export function normalizarPapeis(papeis) {
  const entrada = Array.isArray(papeis)
    ? Object.fromEntries(papeis.map((p) => [p, { controle: 'humano' }]))
    : papeis ?? {};
  const validos = [...PARAMETROS.PAPEIS_OBRIGATORIOS, ...PARAMETROS.PAPEIS_OPCIONAIS];
  for (const codigo of Object.keys(entrada)) {
    if (!validos.includes(codigo)) throw new RangeError(`papel desconhecido: ${codigo}`);
  }
  for (const codigo of PARAMETROS.PAPEIS_OBRIGATORIOS) {
    if (!entrada[codigo]) throw new RangeError(`papel obrigatório ausente: ${codigo}`);
  }
  const normalizados = {};
  for (const codigo of validos) {
    const p = entrada[codigo];
    if (!p) continue;
    if (!PARAMETROS.CONTROLES.includes(p.controle)) {
      throw new RangeError(`controle inválido para ${codigo}: ${p.controle}`);
    }
    normalizados[codigo] = structuredClone(p);
  }
  return normalizados;
}

/** R-2.6: sorteia o perfil oculto de cada área, na ordem das áreas do cenário. */
export function sortearPerfis(rng, cenario) {
  const opcoes = PARAMETROS.PERFIS_UNIDADE.map((item) => ({
    item,
    peso: cenario.perfis_unidade_chances[item] ?? 0,
  }));
  let r = rng;
  const perfis = {};
  for (const area of cenario.areas) {
    const s = escolherPonderado(r, opcoes);
    perfis[area] = s.valor;
    r = s.rng;
  }
  return { perfis, rng: r };
}

/** R-2.7: sorteia os passivos ocultos (valor inteiro uniforme entre mínimo e máximo do cenário). */
export function sortearPassivos(rng, cenario) {
  const { quantidade, valor_min, valor_max } = cenario.passivos_ocultos;
  let r = rng;
  const passivos = [];
  for (let i = 1; i <= quantidade; i++) {
    const s = inteiro(r, valor_min, valor_max);
    passivos.push({ id: `passivo-${i}`, valor: s.valor, revelado: false });
    r = s.rng;
  }
  return { passivos, rng: r };
}

/**
 * Cria o estado inicial da partida (R-2.1 a R-2.7, R-3.2, R-3.3 e R-4).
 * Ordem fixa dos sorteios: perfis, passivos, indicadores iniciais.
 */
export function criarPartida(cenario, semente, papeis) {
  if (semente === undefined || semente === null || semente === '') {
    throw new RangeError('a partida precisa de uma semente (R-2.2)');
  }
  const papeisNormalizados = normalizarPapeis(papeis);

  let rng = criarRng(semente);
  const sPerfis = sortearPerfis(rng, cenario);
  rng = sPerfis.rng;
  const sPassivos = sortearPassivos(rng, cenario);
  rng = sPassivos.rng;

  const trilhas = structuredClone(cenario.trilhas_iniciais);
  const sIndicadores = calcularIndicadores(rng, trilhas.valor, cenario.areas, { margem: margemDeErro(false) });
  rng = sIndicadores.rng;

  const estado = {
    versao: 1,
    cenarioId: cenario.id,
    semente,
    rng,
    papeis: papeisNormalizados,
    ano: 1,
    fase: 'F1',
    etapa: 'conjuntura',
    status: 'em_andamento',
    trilhas,
    indicadores: sIndicadores.indicadores,
    oculto: {
      confianca_civica: cenario.confianca_civica_inicial,
      perfis: sPerfis.perfis,
      passivos: sPassivos.passivos,
      riscos: [],                 // irregularidades, declarações a maior e gaming (R-7.3, R-9.4)
      efeitosPendentes: [],       // efeitos de valor real que entram em anos seguintes (R-3.5)
      mobilizacaoPerdida: 0,      // R-7.8: perda de mobilização da SOC no ano seguinte
      alertaCorreto: null,        // R-5.1: se o alerta do Boletim apontou a crise de maior peso
      nomeacoes: [],              // R-6.10: { ano, cargos, blocoCedido } por ano
      anosDeMerito: 0,            // R-6.10.4: anos seguidos com os cargos técnicos por mérito
    },
    recursos: null,
    metas: Object.fromEntries(cenario.areas.map((a) => [a, 'sem_metas'])),  // R-6.4
    programas: [],                // R-6.1
    anoCorrente: novoAnoCorrente(),
    pendentes: pendentesVazios(),  // efeitos públicos que valem no ano seguinte
    mandato: {
      houveSancao: false,          // R-7.7
      houveRespostaBranda: false,  // R-7.7
      audienciasIgnoradas: 0,      // R-5.4 e R-8.2
      transpFatoInicial: trilhas.transp_fato,  // R-10 (CTL)
      focosAtencao: [],            // R-8.6: temas em evidência a avaliar no ano seguinte
    },
    placar: placarInicial(papeisNormalizados),  // R-10: contadores brutos por papel
    crisesOcorridas: [],
    resultado: null,
    log: [],
  };
  estado.recursos = calcularRecursos(estado, cenario);

  registrarNaCopia(estado, 'partida_criada', { cenarioId: cenario.id, semente, papeis: papeisNormalizados }, ['ARB']);
  registrarNaCopia(estado, 'mandato_iniciado', { cenarioId: cenario.id, anos: cenario.anos, papeis: papeisNormalizados });
  registrarNaCopia(estado, 'perfis_sorteados', sPerfis.perfis, ['ARB']);
  registrarNaCopia(estado, 'passivos_sorteados', { passivos: sPassivos.passivos }, ['ARB']);
  registrarNaCopia(estado, 'indicadores_publicados', { indicadores: estado.indicadores, margem: margemDeErro(false) });
  return estado;
}
