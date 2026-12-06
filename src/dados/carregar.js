// Leitura dos dados do jogo a partir do disco (Node). Fica fora de src/engine/
// porque faz E/S; o motor recebe só o pacote { cenario, cartas, crises }.
import { readFile, readdir } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { validarDados, validarCenario, validarLeituras, ARQUIVO_CARTAS, ARQUIVO_CRISES, ARQUIVO_REFERENCIAS } from './validar.js';

export const PASTA_DADOS_PADRAO = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'data');

/** Lê um JSON; devolve { valor } ou { problema } com erro de leitura ou de sintaxe. */
async function lerJson(pasta, relativo) {
  try {
    return { valor: JSON.parse(await readFile(join(pasta, relativo), 'utf8')) };
  } catch (erro) {
    const mensagem = erro.code === 'ENOENT' ? 'arquivo não encontrado' : `JSON inválido: ${erro.message}`;
    return { problema: { nivel: 'erro', arquivo: relativo, caminho: '', mensagem } };
  }
}

async function listarCenarios(pasta) {
  try {
    return (await readdir(join(pasta, 'cenarios'))).filter((f) => f.endsWith('.json')).sort();
  } catch {
    return [];
  }
}

/**
 * Valida todos os arquivos de dados da pasta: cada cenário em cenarios/, as cartas
 * e o catálogo de crises. Devolve { problemas, cenarios } (cenarios = ids lidos).
 */
export async function validarPasta(pasta = PASTA_DADOS_PADRAO) {
  const problemas = [];
  const cartas = await lerJson(pasta, ARQUIVO_CARTAS);
  const crises = await lerJson(pasta, ARQUIVO_CRISES);
  const referencias = await lerJson(pasta, ARQUIVO_REFERENCIAS);
  for (const r of [cartas, crises, referencias]) if (r.problema) problemas.push(r.problema);
  if (!referencias.problema) problemas.push(...validarLeituras(referencias.valor, cartas.valor, crises.valor));

  const arquivos = await listarCenarios(pasta);
  if (arquivos.length === 0) problemas.push({ nivel: 'erro', arquivo: 'cenarios/', caminho: '', mensagem: 'nenhum cenário encontrado' });

  const cenarios = [];
  for (const [i, arquivo] of arquivos.entries()) {
    const relativo = `cenarios/${arquivo}`;
    const lido = await lerJson(pasta, relativo);
    if (lido.problema) {
      problemas.push(lido.problema);
      continue;
    }
    const cenario = lido.valor;
    cenarios.push(cenario?.id);
    // Cartas e crises são validadas uma vez (com o primeiro cenário); os demais, só o próprio arquivo.
    const daVez = i === 0 && !cartas.problema && !crises.problema
      ? validarDados({ cenario, programas: cartas.valor, crises: crises.valor })
      : validarCenario(cenario);
    for (const p of daVez) {
      problemas.push(p.arquivo.startsWith('cenarios/') ? { ...p, arquivo: relativo } : p);
    }
    if (cenario?.id && `${cenario.id}.json` !== arquivo) {
      problemas.push({ nivel: 'aviso', arquivo: relativo, caminho: 'id', mensagem: `o id "${cenario.id}" difere do nome do arquivo` });
    }
  }
  if (arquivos.length === 0 && !cartas.problema && !crises.problema) {
    problemas.push(...validarDados({ cenario: undefined, programas: cartas.valor, crises: crises.valor }).filter((p) => !p.arquivo.startsWith('cenarios/')));
  }
  return { problemas, cenarios };
}

/**
 * Carrega e valida o pacote de dados que o motor recebe.
 * Lança erro com a lista de problemas se houver algum erro.
 */
export async function carregarDados({ pasta = PASTA_DADOS_PADRAO, cenarioId = 'porto-esperanca' } = {}) {
  const lidos = await Promise.all([`cenarios/${cenarioId}.json`, ARQUIVO_CARTAS, ARQUIVO_CRISES].map((f) => lerJson(pasta, f)));
  const leitura = lidos.filter((r) => r.problema).map((r) => r.problema);
  const [cenario, programas, crises] = lidos.map((r) => r.valor);
  const problemas = leitura.length ? leitura : validarDados({ cenario, programas, crises });
  const erros = problemas.filter((p) => p.nivel === 'erro');
  if (erros.length) {
    const erro = new Error(`dados inválidos:\n${erros.map(formatarProblema).join('\n')}`);
    erro.problemas = erros;
    throw erro;
  }
  return { cenario, cartas: programas.cartas, crises: crises.crises };
}

/**
 * Carrega e valida as leituras de referência (data/referencias.json): obras e
 * o mapa regra → obras. Fica fora do pacote do motor, que não precisa delas.
 */
export async function carregarReferencias({ pasta = PASTA_DADOS_PADRAO } = {}) {
  const lidos = await Promise.all([ARQUIVO_REFERENCIAS, ARQUIVO_CARTAS, ARQUIVO_CRISES].map((f) => lerJson(pasta, f)));
  const leitura = lidos.filter((r) => r.problema).map((r) => r.problema);
  const [referencias, programas, crises] = lidos.map((r) => r.valor);
  const erros = (leitura.length ? leitura : validarLeituras(referencias, programas, crises)).filter((p) => p.nivel === 'erro');
  if (erros.length) {
    const erro = new Error(`leituras inválidas:\n${erros.map(formatarProblema).join('\n')}`);
    erro.problemas = erros;
    throw erro;
  }
  return { obras: referencias.obras, regras: referencias.regras };
}

export function formatarProblema(p) {
  const onde = p.caminho ? `${p.arquivo} › ${p.caminho}` : p.arquivo;
  return `${p.nivel === 'erro' ? 'ERRO ' : 'AVISO'}  ${onde}: ${p.mensagem}`;
}
