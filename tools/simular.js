#!/usr/bin/env node
// Simulador em linha de comando (marco 4).
// Uso: npm run simular -- --partidas 1000 [--semente sim] [--sem-par] [--perfis EXE=prudente,LEG=fisiologico,...] [--json] [--pasta data] [--cenario porto-esperanca]
import { parseArgs } from 'node:util';
import { carregarDados, PASTA_DADOS_PADRAO } from '../src/dados/carregar.js';
import { simular, agregar, formatarRelatorio } from '../src/simulacao/simulador.js';
import { PERFIS } from '../src/bots/index.js';

export function lerPerfis(texto, papeis) {
  if (!texto) return null;
  const perfis = Object.fromEntries(texto.split(',').map((par) => par.split('=').map((s) => s.trim())));
  for (const p of papeis) {
    if (!perfis[p]) throw new Error(`--perfis: falta o perfil de ${p}`);
    if (!PERFIS[p].includes(perfis[p])) throw new Error(`--perfis: perfil inválido para ${p}: ${perfis[p]} (use ${PERFIS[p].join(' ou ')})`);
  }
  return Object.fromEntries(papeis.map((p) => [p, perfis[p]]));
}

export async function main(argv = process.argv.slice(2), saida = console) {
  const { values } = parseArgs({
    args: argv,
    options: {
      partidas: { type: 'string', default: '100' },
      semente: { type: 'string', default: 'sim' },
      'sem-par': { type: 'boolean', default: false },
      perfis: { type: 'string' },
      json: { type: 'boolean', default: false },
      pasta: { type: 'string', default: PASTA_DADOS_PADRAO },
      cenario: { type: 'string', default: 'porto-esperanca' },
    },
  });
  const partidas = Number(values.partidas);
  if (!Number.isInteger(partidas) || partidas < 1) {
    saida.error('--partidas deve ser um inteiro positivo');
    return 2;
  }
  let dados;
  try {
    dados = await carregarDados({ pasta: values.pasta, cenarioId: values.cenario });
  } catch (err) {
    saida.error(err.message);
    return 2;
  }
  const papeis = values['sem-par'] ? ['EXE', 'LEG', 'CTL', 'SOC'] : ['EXE', 'LEG', 'CTL', 'SOC', 'PAR'];
  let perfis;
  try {
    perfis = lerPerfis(values.perfis, papeis);
  } catch (err) {
    saida.error(err.message);
    return 2;
  }
  const resumos = simular(dados, { partidas, semente: values.semente, papeis, perfis });
  const est = agregar(resumos, dados);
  saida.log(values.json ? JSON.stringify(est, null, 2) : formatarRelatorio(est, dados, { semente: values.semente }));
  return 0;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  process.exitCode = await main();
}
