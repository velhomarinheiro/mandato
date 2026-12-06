// Validação dos dados do jogo (data/*.json). Funções puras, sem E/S:
// recebem os objetos lidos e devolvem a lista de problemas encontrados.
// Problema: { nivel: 'erro' | 'aviso', arquivo, caminho, mensagem }.
import { PARAMETROS } from '../engine/parametros.js';
import { ACOES_DE_FOCO } from '../engine/atencao.js';

const AREAS = ['saude', 'educacao', 'mobilidade'];
const TIPOS_DE_CARTA = ['direto', 'contrato', 'coproducao'];
// R-6.11: setores do Plano Diretor da Reforma do Aparelho do Estado (1995) e formas de contratação
const SETORES = ['nucleo_estrategico', 'atividade_exclusiva', 'servico_nao_exclusivo', 'producao_mercado'];
const CONTRATADOS = [null, 'OS', 'empresa'];
const SETORES_SEM_CONTRATO = ['nucleo_estrategico', 'atividade_exclusiva'];
const OPERADORES = ['<=', '>=', '<', '>', '=='];
const PAPEIS_ATINGIVEIS = PARAMETROS.PAPEIS_OBRIGATORIOS;
const CONTADORES_DERIVADOS = ['regime_punitivo_ou_ranking', 'passivos_ocultos', 'audiencias_ignoradas'];
// Deltas que o motor sabe aplicar (src/engine/efeitos.js)
const DELTAS = [...PARAMETROS.TRILHAS_SIMPLES, 'confianca_civica', 'capital_politico', 'mobilizacao'];
const BANDEIRAS_DE_CRISE = ['revelacao', 'revela_passivos_ocultos', 'zera_bonus_gaming'];

export const ARQUIVO_CARTAS = 'cartas/programas.json';
export const ARQUIVO_CRISES = 'crises.json';
export const ARQUIVO_REFERENCIAS = 'referencias.json';
export const TENSOES_DE_LEITURA = ['medir', 'abrir', 'controlar', 'geral'];
export const arquivoDoCenario = (id) => `cenarios/${id ?? 'cenario'}.json`;

// ---------------------------------------------------------------- utilidades

function criarColetor(arquivo) {
  const problemas = [];
  const add = (nivel) => (caminho, mensagem) => problemas.push({ nivel, arquivo, caminho, mensagem });
  return { problemas, erro: add('erro'), aviso: add('aviso') };
}

const juntar = (base, campo) => (base === '' ? String(campo) : typeof campo === 'number' ? `${base}[${campo}]` : `${base}.${campo}`);
const ehObjeto = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const descrever = (v) => (typeof v === 'string' ? `"${v}"` : JSON.stringify(v));

/** Verifica a presença do campo; devolve o valor ou undefined (e registra erro). */
function campo(col, obj, nome, base, { opcional = false } = {}) {
  const caminho = juntar(base, nome);
  if (!ehObjeto(obj) || !(nome in obj) || obj[nome] === undefined) {
    if (!opcional) col.erro(caminho, 'campo obrigatório ausente');
    return undefined;
  }
  return obj[nome];
}

function inteiro(col, obj, nome, base, { min = -Infinity, max = Infinity, opcional = false } = {}) {
  const v = campo(col, obj, nome, base, { opcional });
  if (v === undefined) return undefined;
  const caminho = juntar(base, nome);
  if (!Number.isInteger(v)) {
    col.erro(caminho, `deve ser um número inteiro, veio ${descrever(v)}`);
    return undefined;
  }
  if (v < min || v > max) {
    const faixa = max === Infinity ? `maior ou igual a ${min}` : `entre ${min} e ${max}`;
    col.erro(caminho, `deve estar ${faixa}, veio ${v}`);
    return undefined;
  }
  return v;
}

function numero(col, obj, nome, base, { min = -Infinity, max = Infinity, minExclusivo = false, opcional = false } = {}) {
  const v = campo(col, obj, nome, base, { opcional });
  if (v === undefined) return undefined;
  const caminho = juntar(base, nome);
  if (typeof v !== 'number' || !Number.isFinite(v)) {
    col.erro(caminho, `deve ser um número, veio ${descrever(v)}`);
    return undefined;
  }
  if ((minExclusivo ? v <= min : v < min) || v > max) {
    const faixa = max === Infinity ? `${minExclusivo ? 'maior que' : 'maior ou igual a'} ${min}` : `entre ${min} e ${max}`;
    col.erro(caminho, `deve estar ${faixa}, veio ${v}`);
    return undefined;
  }
  return v;
}

function texto(col, obj, nome, base, { opcional = false, nivelAusente = 'erro' } = {}) {
  const caminho = juntar(base, nome);
  if (nivelAusente === 'aviso' && (!ehObjeto(obj) || obj[nome] === undefined)) {
    col.aviso(caminho, 'campo recomendado ausente');
    return undefined;
  }
  const v = campo(col, obj, nome, base, { opcional });
  if (v === undefined) return undefined;
  if (typeof v !== 'string' || v.trim() === '') {
    col.erro(caminho, `deve ser um texto não vazio, veio ${descrever(v)}`);
    return undefined;
  }
  return v;
}

function booleano(col, obj, nome, base, { opcional = false } = {}) {
  const v = campo(col, obj, nome, base, { opcional });
  if (v === undefined) return undefined;
  if (typeof v !== 'boolean') {
    col.erro(juntar(base, nome), `deve ser booleano (true ou false), veio ${descrever(v)}`);
    return undefined;
  }
  return v;
}

function objeto(col, obj, nome, base, { opcional = false } = {}) {
  const v = campo(col, obj, nome, base, { opcional });
  if (v === undefined) return undefined;
  if (!ehObjeto(v)) {
    col.erro(juntar(base, nome), `deve ser um objeto, veio ${descrever(v)}`);
    return undefined;
  }
  return v;
}

function lista(col, obj, nome, base, { naoVazia = false, opcional = false } = {}) {
  const v = campo(col, obj, nome, base, { opcional });
  if (v === undefined) return undefined;
  const caminho = juntar(base, nome);
  if (!Array.isArray(v)) {
    col.erro(caminho, `deve ser uma lista, veio ${descrever(v)}`);
    return undefined;
  }
  if (naoVazia && v.length === 0) col.erro(caminho, 'a lista não pode ser vazia');
  return v;
}

function idsUnicos(col, itens, base) {
  const vistos = new Map();
  itens.forEach((item, i) => {
    if (!ehObjeto(item) || typeof item.id !== 'string') return;
    if (vistos.has(item.id)) col.erro(juntar(juntar(base, i), 'id'), `id repetido: "${item.id}" (já usado em ${base}[${vistos.get(item.id)}])`);
    else vistos.set(item.id, i);
  });
}

// ---------------------------------------------------------------- cenário

/** Valida um cenário (R-2.4 a R-2.7, R-3.1, R-3.2, R-4, R-9.6). */
export function validarCenario(cenario) {
  const col = criarColetor(arquivoDoCenario(cenario?.id));
  if (!ehObjeto(cenario)) {
    col.erro('', 'o cenário deve ser um objeto JSON');
    return col.problemas;
  }
  texto(col, cenario, 'id', '');
  texto(col, cenario, 'nome', '');
  texto(col, cenario, 'descricao', '', { nivelAusente: 'aviso' });
  inteiro(col, cenario, 'anos', '', { min: 1 });

  const areas = lista(col, cenario, 'areas', '');
  if (areas && (areas.length !== AREAS.length || !AREAS.every((a) => areas.includes(a)))) {
    col.erro('areas', `as áreas devem ser exatamente ${AREAS.join(', ')} (R-2.4), vieram ${descrever(areas)}`);
  }

  const trilhas = objeto(col, cenario, 'trilhas_iniciais', '');
  if (trilhas) {
    const valor = objeto(col, trilhas, 'valor', 'trilhas_iniciais');
    if (valor) for (const a of AREAS) inteiro(col, valor, a, 'trilhas_iniciais.valor', { min: 0, max: 10 });
    for (const t of PARAMETROS.TRILHAS_SIMPLES) {
      const v = inteiro(col, trilhas, t, 'trilhas_iniciais', { min: 0, max: 10 });
      if (v === 0 && (t === 'legitimidade' || t === 'fiscal')) {
        col.erro(`trilhas_iniciais.${t}`, 'valor 0 causa derrota coletiva antes de a partida começar (R-9.3)');
      }
    }
  }

  inteiro(col, cenario, 'confianca_civica_inicial', '', { min: 0, max: 10 });

  const chances = objeto(col, cenario, 'perfis_unidade_chances', '');
  if (chances) {
    for (const k of Object.keys(chances)) {
      if (!PARAMETROS.PERFIS_UNIDADE.includes(k)) col.erro(`perfis_unidade_chances.${k}`, `perfil desconhecido; use ${PARAMETROS.PERFIS_UNIDADE.join(', ')}`);
    }
    let soma = 0;
    let completas = true;
    for (const p of PARAMETROS.PERFIS_UNIDADE) {
      const v = numero(col, chances, p, 'perfis_unidade_chances', { min: 0, max: 1 });
      if (v === undefined) completas = false;
      else soma += v;
    }
    if (completas && Math.abs(soma - 1) > 1e-9) col.erro('perfis_unidade_chances', `as chances devem somar 1 (R-2.6), somam ${soma}`);
  }

  const passivos = objeto(col, cenario, 'passivos_ocultos', '');
  if (passivos) {
    inteiro(col, passivos, 'quantidade', 'passivos_ocultos', { min: 0 });
    const min = inteiro(col, passivos, 'valor_min', 'passivos_ocultos', { min: 1 });
    const max = inteiro(col, passivos, 'valor_max', 'passivos_ocultos', { min: 1 });
    if (min !== undefined && max !== undefined && min > max) {
      col.erro('passivos_ocultos', `valor_min (${min}) não pode ser maior que valor_max (${max})`);
    }
  }

  const recursos = objeto(col, cenario, 'recursos_anuais', '');
  if (recursos) {
    const esperado = {
      EXE: ['orcamento_base', 'orcamento_minimo', 'capital_politico'],
      LEG: ['emendas', 'cpi_por_mandato'],
      CTL: ['fichas_auditoria'],
      SOC: ['mobilizacao_base'],
      PAR: ['propostas'],
    };
    for (const [papel, campos] of Object.entries(esperado)) {
      const r = objeto(col, recursos, papel, 'recursos_anuais');
      if (r) for (const c of campos) inteiro(col, r, c, `recursos_anuais.${papel}`, { min: 0 });
    }
  }

  const rec = objeto(col, cenario, 'recuperacao_fiscal', '', { opcional: true });
  if (rec) {
    booleano(col, rec, 'conta_reserva', 'recuperacao_fiscal');
    booleano(col, rec, 'conta_sobra', 'recuperacao_fiscal');
    inteiro(col, rec, 'divisor', 'recuperacao_fiscal', { min: 1 });
  }
  return col.problemas;
}

// ---------------------------------------------------------------- efeitos

function validarDeltas(col, efeitos, base) {
  for (const [k, v] of Object.entries(efeitos)) {
    const caminho = juntar(base, k);
    if (!DELTAS.includes(k)) col.erro(caminho, `efeito desconhecido; use ${DELTAS.join(', ')}`);
    else if (!Number.isInteger(v)) col.erro(caminho, `o delta deve ser um número inteiro, veio ${descrever(v)}`);
  }
}

function validarEfeitoDeCrise(col, efeito, base) {
  for (const [k, v] of Object.entries(efeito)) {
    const caminho = juntar(base, k);
    if (BANDEIRAS_DE_CRISE.includes(k)) {
      if (v !== true) col.erro(caminho, `deve ser true, veio ${descrever(v)}`);
    } else if (k === 'forca_regime_ranking') {
      if (v !== true && v !== 1) col.erro(caminho, `deve ser 1 ou true, veio ${descrever(v)}`);
    } else if (k === 'orcamento') {
      if (!Number.isInteger(v) || v >= 0) col.erro(caminho, `deve ser um inteiro negativo (custo em orçamento, R-8.5), veio ${descrever(v)}`);
    } else if (DELTAS.includes(k)) {
      if (!Number.isInteger(v)) col.erro(caminho, `o delta deve ser um número inteiro, veio ${descrever(v)}`);
    } else {
      col.erro(caminho, `efeito desconhecido; use ${[...DELTAS, ...BANDEIRAS_DE_CRISE, 'forca_regime_ranking', 'orcamento'].join(', ')}`);
    }
  }
}

// ---------------------------------------------------------------- cartas

/** Valida as cartas de programa (R-6). `cenario` dá as áreas válidas. */
export function validarCartas(programas, cenario) {
  const col = criarColetor(ARQUIVO_CARTAS);
  const areas = Array.isArray(cenario?.areas) ? cenario.areas : AREAS;
  const cartas = lista(col, programas, 'cartas', '', { naoVazia: true });
  if (!cartas) return col.problemas;
  idsUnicos(col, cartas, 'cartas');

  cartas.forEach((carta, i) => {
    const base = `cartas[${i}]`;
    if (!ehObjeto(carta)) {
      col.erro(base, 'cada carta deve ser um objeto');
      return;
    }
    texto(col, carta, 'id', base);
    texto(col, carta, 'nome', base);
    const area = campo(col, carta, 'area', base);
    if (area !== undefined && area !== null && !areas.includes(area)) {
      col.erro(`${base}.area`, `área inválida ${descrever(area)}; use ${areas.join(', ')} ou null (transversal)`);
    }
    inteiro(col, carta, 'custo_orcamento', base, { min: 0 });
    const vagas = inteiro(col, carta, 'custo_capacidade', base, { min: 1 });
    if (vagas !== undefined && vagas > 5) col.aviso(`${base}.custo_capacidade`, `ocupa ${vagas} vagas; o limite máximo de programas é 5 (R-4), a carta nunca poderá ser jogada`);
    inteiro(col, carta, 'entregas_base', base, { min: 0 });
    const efeito = inteiro(col, carta, 'efeito_valor', base, { min: 0 });
    if (area === null && efeito > 0) col.erro(`${base}.efeito_valor`, 'carta transversal (área null) não tem área para receber efeito de valor');
    inteiro(col, carta, 'risco', base, { min: 0, max: PARAMETROS.RISCO_CARTA_MAX });
    const tipo = campo(col, carta, 'tipo', base);
    if (tipo !== undefined && !TIPOS_DE_CARTA.includes(tipo)) col.erro(`${base}.tipo`, `tipo inválido ${descrever(tipo)}; use ${TIPOS_DE_CARTA.join(', ')}`);
    const exige = booleano(col, carta, 'exige_soc', base);
    if (exige !== undefined && TIPOS_DE_CARTA.includes(tipo) && exige !== (tipo === 'coproducao')) {
      col.erro(`${base}.exige_soc`, 'cartas do tipo coproducao exigem a SOC, e só elas (R-6.8)');
    }
    validarSetorEContratado(col, carta, base, tipo);
    const extras = objeto(col, carta, 'efeitos_extras', base);
    if (extras) validarDeltas(col, extras, `${base}.efeitos_extras`);
    inteiro(col, carta, 'incentivo_gaming', base, { min: 0, max: PARAMETROS.INCENTIVO_GAMING_MAX, opcional: true });
    texto(col, carta, 'prevencao', base, { opcional: true });
    texto(col, carta, 'na_vida_real', base, { nivelAusente: 'aviso' });
    texto(col, carta, 'fonte', base, { nivelAusente: 'aviso' });
  });
  return col.problemas;
}

/** R-6.11: setor do Plano Diretor e forma de contratação, coerentes com o tipo da carta. */
function validarSetorEContratado(col, carta, base, tipo) {
  const setor = campo(col, carta, 'setor', base);
  const setorOk = setor !== undefined && SETORES.includes(setor);
  if (setor !== undefined && !setorOk) col.erro(`${base}.setor`, `setor inválido ${descrever(setor)}; use ${SETORES.join(', ')} (R-6.11)`);
  if (!('contratado' in (carta ?? {}))) {
    col.erro(`${base}.contratado`, 'campo obrigatório ausente; use null, "OS" ou "empresa" (R-6.11)');
    return;
  }
  const contratado = carta.contratado;
  if (!CONTRATADOS.includes(contratado)) {
    col.erro(`${base}.contratado`, `contratado inválido ${descrever(contratado)}; use null, "OS" ou "empresa" (R-6.11)`);
    return;
  }
  if (tipo === 'contrato' && contratado === null) col.erro(`${base}.contratado`, 'carta do tipo contrato exige contratado ("OS" ou "empresa") (R-6.11)');
  if (tipo !== undefined && tipo !== 'contrato' && contratado !== null) col.erro(`${base}.contratado`, 'só cartas do tipo contrato têm contratado; use null (R-6.11)');
  if (contratado === 'OS' && setorOk && setor !== 'servico_nao_exclusivo') col.erro(`${base}.contratado`, 'contrato com OS só cabe em serviço não exclusivo (R-6.11)');
  if (tipo === 'contrato' && SETORES_SEM_CONTRATO.includes(setor)) col.erro(`${base}.setor`, `${setor === 'nucleo_estrategico' ? 'o núcleo estratégico' : 'atividade exclusiva do Estado'} não pode ser contratado (R-6.11)`);
}

// ---------------------------------------------------------------- crises

/** Valida o catálogo de crises (R-8). `cenario` dá o número de anos. */
export function validarCrises(catalogo, cenario) {
  const col = criarColetor(ARQUIVO_CRISES);
  const crises = lista(col, catalogo, 'crises', '', { naoVazia: true });
  if (!crises) return col.problemas;
  idsUnicos(col, crises, 'crises');
  if (Number.isInteger(cenario?.anos) && crises.length < cenario.anos) {
    col.erro('crises', `o catálogo precisa de ao menos ${cenario.anos} crises, uma por ano sem repetição (R-8.2); tem ${crises.length}`);
  }
  const contadores = [...PARAMETROS.TRILHAS_SIMPLES, 'confianca_civica', ...CONTADORES_DERIVADOS];

  crises.forEach((crise, i) => {
    const base = `crises[${i}]`;
    if (!ehObjeto(crise)) {
      col.erro(base, 'cada crise deve ser um objeto');
      return;
    }
    texto(col, crise, 'id', base);
    texto(col, crise, 'nome', base);
    texto(col, crise, 'area_testada', base);
    const papel = campo(col, crise, 'papel_atingido', base);
    if (papel !== undefined && !PAPEIS_ATINGIVEIS.includes(papel)) {
      col.erro(`${base}.papel_atingido`, `papel inválido ${descrever(papel)}; use ${PAPEIS_ATINGIVEIS.join(', ')} (PAR é opcional e não pode ser atingido)`);
    }
    numero(col, crise, 'saliencia', base, { min: 0, max: 1 });
    numero(col, crise, 'peso_base', base, { min: 0, minExclusivo: true });

    const mods = lista(col, crise, 'modificadores', base);
    (mods ?? []).forEach((m, j) => {
      const bm = `${base}.modificadores[${j}]`;
      const trilha = campo(col, m, 'trilha', bm);
      if (trilha !== undefined && !contadores.includes(trilha)) col.erro(`${bm}.trilha`, `trilha ou contador desconhecido ${descrever(trilha)}; use ${contadores.join(', ')}`);
      const op = campo(col, m, 'op', bm);
      if (op !== undefined && !OPERADORES.includes(op)) col.erro(`${bm}.op`, `operador inválido ${descrever(op)}; use ${OPERADORES.join(' ')}`);
      numero(col, m, 'valor', bm);
      numero(col, m, 'mult', bm, { min: 0 });
    });

    const imediato = objeto(col, crise, 'efeito_imediato', base);
    if (imediato) validarEfeitoDeCrise(col, imediato, `${base}.efeito_imediato`);

    const respostas = lista(col, crise, 'respostas', base);
    if (respostas) {
      if (respostas.length < 2) col.erro(`${base}.respostas`, 'a crise precisa de ao menos duas respostas (R-8.4)');
      idsUnicos(col, respostas, `${base}.respostas`);
      respostas.forEach((r, j) => {
        const br = `${base}.respostas[${j}]`;
        texto(col, r, 'id', br);
        texto(col, r, 'texto', br);
        const ef = objeto(col, r, 'efeito', br);
        if (ef) validarEfeitoDeCrise(col, ef, `${br}.efeito`);
      });
      const padrao = campo(col, crise, 'resposta_padrao', base);
      if (padrao !== undefined && !respostas.some((r) => r?.id === padrao)) {
        col.erro(`${base}.resposta_padrao`, `a resposta padrão ${descrever(padrao)} não está entre as respostas (R-8.4)`);
      }
    }

    const prev = objeto(col, crise, 'prevencao', base, { opcional: true });
    if (prev) {
      const bp = `${base}.prevencao`;
      const porReserva = prev.reserva_fiscal_minima !== undefined;
      const porCarta = prev.carta !== undefined;
      if (porReserva === porCarta) col.erro(bp, 'a prevenção deve ter reserva_fiscal_minima ou carta (uma das duas) (R-8.3)');
      if (porReserva) inteiro(col, prev, 'reserva_fiscal_minima', bp, { min: 1 });
      if (porCarta) texto(col, prev, 'carta', bp);
      const reduz = objeto(col, prev, 'reduz', bp, { opcional: true });
      if (reduz) {
        for (const [k, v] of Object.entries(reduz)) {
          if (k !== 'fiscal') col.erro(`${bp}.reduz.${k}`, 'a prevenção só sabe reduzir perdas de fiscal; use reduz_saliencia para revelações');
          else if (!Number.isInteger(v) || v < 1) col.erro(`${bp}.reduz.${k}`, `deve ser um inteiro ≥ 1, veio ${descrever(v)}`);
        }
      }
      numero(col, prev, 'reduz_saliencia', bp, { min: 0, max: 1, opcional: true });
      if (!reduz && prev.reduz_saliencia === undefined) col.erro(bp, 'a prevenção precisa de reduz ou reduz_saliencia');
    }
    validarFocoAtencao(col, crise, base, Array.isArray(cenario?.areas) ? cenario.areas : AREAS);
    texto(col, crise, 'fonte', base, { nivelAusente: 'aviso' });
  });
  return col.problemas;
}

/** R-8.6: foco de atenção opcional; cada opção tem exatamente um de area, carta ou acao. */
function validarFocoAtencao(col, crise, base, areas) {
  const foco = lista(col, crise, 'foco_atencao', base, { opcional: true, naoVazia: true });
  (foco ?? []).forEach((opcao, j) => {
    const bf = `${base}.foco_atencao[${j}]`;
    if (!ehObjeto(opcao)) { col.erro(bf, 'cada opção de foco deve ser um objeto (R-8.6)'); return; }
    const chaves = Object.keys(opcao);
    if (chaves.length !== 1 || !['area', 'carta', 'acao'].includes(chaves[0])) {
      col.erro(bf, 'cada opção de foco tem exatamente um campo: area, carta ou acao (R-8.6)');
      return;
    }
    if ('area' in opcao && !areas.includes(opcao.area)) col.erro(`${bf}.area`, `área inválida ${descrever(opcao.area)}; use ${areas.join(', ')}`);
    if ('acao' in opcao && !ACOES_DE_FOCO.includes(opcao.acao)) col.erro(`${bf}.acao`, `ação inválida ${descrever(opcao.acao)}; use ${ACOES_DE_FOCO.join(', ')} (R-8.6)`);
    if ('carta' in opcao && typeof opcao.carta !== 'string') col.erro(`${bf}.carta`, 'use o id de uma carta');
  });
}

// ---------------------------------------------------------------- referências cruzadas

function validarReferencias(programas, catalogo) {
  const colCartas = criarColetor(ARQUIVO_CARTAS);
  const colCrises = criarColetor(ARQUIVO_CRISES);
  const cartas = Array.isArray(programas?.cartas) ? programas.cartas : [];
  const crises = Array.isArray(catalogo?.crises) ? catalogo.crises : [];
  const idsCartas = new Set(cartas.map((c) => c?.id));
  const porId = new Map(crises.map((c) => [c?.id, c]));

  cartas.forEach((carta, i) => {
    if (typeof carta?.prevencao !== 'string') return;
    const crise = porId.get(carta.prevencao);
    if (!crise) {
      colCartas.erro(`cartas[${i}].prevencao`, `a crise "${carta.prevencao}" não existe no catálogo (${ARQUIVO_CRISES})`);
    } else if (crise.prevencao?.carta !== carta.id) {
      colCartas.aviso(`cartas[${i}].prevencao`, `a carta "${carta.id}" diz prevenir "${crise.id}", mas a crise não aponta para ela; o motor usa o que está na crise`);
    }
  });
  crises.forEach((crise, i) => {
    const id = crise?.prevencao?.carta;
    if (typeof id !== 'string') return;
    if (!idsCartas.has(id)) {
      colCrises.erro(`crises[${i}].prevencao.carta`, `a carta "${id}" não existe em ${ARQUIVO_CARTAS}`);
    } else if (cartas.find((c) => c.id === id)?.prevencao !== crise.id) {
      colCrises.aviso(`crises[${i}].prevencao.carta`, `a crise "${crise.id}" é prevenida por "${id}", mas a carta não declara prevencao: "${crise.id}"`);
    }
  });
  crises.forEach((crise, i) => {
    (Array.isArray(crise?.foco_atencao) ? crise.foco_atencao : []).forEach((opcao, j) => {
      if (typeof opcao?.carta === 'string' && !idsCartas.has(opcao.carta)) {
        colCrises.erro(`crises[${i}].foco_atencao[${j}].carta`, `a carta "${opcao.carta}" não existe em ${ARQUIVO_CARTAS} (R-8.6)`);
      }
    });
  });
  return [...colCartas.problemas, ...colCrises.problemas];
}

// ---------------------------------------------------------------- leituras de referência

/**
 * Valida o catálogo de leituras (data/referencias.json) e as listas `referencias`
 * de cartas e crises. É informação didática: não muda nenhuma regra do motor.
 */
export function validarLeituras(referencias, programas, catalogo) {
  const col = criarColetor(ARQUIVO_REFERENCIAS);
  const colCartas = criarColetor(ARQUIVO_CARTAS);
  const colCrises = criarColetor(ARQUIVO_CRISES);
  if (!ehObjeto(referencias)) {
    col.erro('', 'o arquivo deve conter um objeto com "obras" e "regras"');
    return col.problemas;
  }
  const obras = lista(col, referencias, 'obras', '', { naoVazia: true }) ?? [];
  idsUnicos(col, obras, 'obras');
  obras.forEach((obra, i) => {
    const base = `obras[${i}]`;
    if (!ehObjeto(obra)) {
      col.erro(base, 'cada obra deve ser um objeto');
      return;
    }
    texto(col, obra, 'id', base);
    texto(col, obra, 'curta', base);
    texto(col, obra, 'citacao', base);
    booleano(col, obra, 'a_conferir', base);
    const tensao = texto(col, obra, 'tensao', base);
    if (tensao !== undefined && !TENSOES_DE_LEITURA.includes(tensao)) col.erro(`${base}.tensao`, `tensão inválida ${descrever(tensao)}; use ${TENSOES_DE_LEITURA.join(', ')}`);
  });
  const ids = new Set(obras.filter(ehObjeto).map((o) => o.id));
  const conferirIds = (c, caminho, valor) => {
    if (!Array.isArray(valor)) {
      c.erro(caminho, `deve ser uma lista de ids de obras, veio ${descrever(valor)}`);
      return;
    }
    valor.forEach((id, j) => {
      if (!ids.has(id)) c.erro(`${caminho}[${j}]`, `a obra ${descrever(id)} não existe em ${ARQUIVO_REFERENCIAS}`);
    });
  };
  const regras = objeto(col, referencias, 'regras', '') ?? {};
  for (const [codigo, lista_] of Object.entries(regras)) {
    if (!/^R-\d+\.\d+$/.test(codigo)) col.erro(`regras.${codigo}`, 'use o código da regra no formato R-x.y');
    conferirIds(col, `regras.${codigo}`, lista_);
  }
  (Array.isArray(programas?.cartas) ? programas.cartas : []).forEach((carta, i) => {
    if (ehObjeto(carta) && 'referencias' in carta) conferirIds(colCartas, `cartas[${i}].referencias`, carta.referencias);
  });
  (Array.isArray(catalogo?.crises) ? catalogo.crises : []).forEach((crise, i) => {
    if (ehObjeto(crise) && 'referencias' in crise) conferirIds(colCrises, `crises[${i}].referencias`, crise.referencias);
  });
  return [...col.problemas, ...colCartas.problemas, ...colCrises.problemas];
}

/** Valida o pacote completo: cenário, cartas, crises e referências entre eles (e as leituras, se vierem). */
export function validarDados({ cenario, programas, crises, referencias }) {
  return [
    ...validarCenario(cenario),
    ...validarCartas(programas, cenario),
    ...validarCrises(crises, cenario),
    ...validarReferencias(programas, crises),
    ...(referencias === undefined ? [] : validarLeituras(referencias, programas, crises)),
  ];
}
