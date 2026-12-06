#!/usr/bin/env node
// Exporta ou importa o log de eventos das salas (Postgres em DATABASE_URL).
// Uso:
//   npm run log -- exportar --saida partidas.json
//   npm run log -- importar --entrada partidas.json
import { readFile, writeFile } from 'node:fs/promises';
import { criarRepositorioPostgres } from '../src/server/repositorio/postgres.js';
import { exportarSalas, importarSalas } from '../src/server/exportacao.js';

const USO = 'Uso: npm run log -- exportar --saida <arquivo.json> | importar --entrada <arquivo.json>  (com DATABASE_URL definida)';

function lerArgumentos(argv) {
  const [acao, ...resto] = argv;
  const args = { acao };
  for (let i = 0; i < resto.length; i++) {
    if (resto[i] === '--saida') args.saida = resto[++i];
    else if (resto[i] === '--entrada') args.entrada = resto[++i];
    else throw new Error(`opção desconhecida: ${resto[i]}`);
  }
  return args;
}

async function principal() {
  const args = lerArgumentos(process.argv.slice(2));
  const url = process.env.DATABASE_URL;
  if (!['exportar', 'importar'].includes(args.acao) || (args.acao === 'exportar' && !args.saida) || (args.acao === 'importar' && !args.entrada)) {
    console.error(USO);
    return 1;
  }
  if (!url) { console.error('Defina DATABASE_URL (a "External Database URL" do Postgres no Render).'); return 1; }
  const repositorio = criarRepositorioPostgres({ connectionString: url, ssl: url.includes('render.com') ? { rejectUnauthorized: false } : undefined });
  try {
    await repositorio.inicializar();
    if (args.acao === 'exportar') {
      const dados = await exportarSalas(repositorio, { agora: new Date().toISOString() });
      await writeFile(args.saida, JSON.stringify(dados));
      console.log(`${dados.salas.length} sala(s) exportada(s) para ${args.saida}.`);
    } else {
      const r = await importarSalas(repositorio, JSON.parse(await readFile(args.entrada, 'utf8')));
      console.log(`${r.importadas} sala(s) importada(s).${r.puladas.length ? ` Já existiam e foram puladas: ${r.puladas.join(', ')}.` : ''}`);
    }
    return 0;
  } finally {
    await repositorio.encerrar();
  }
}

principal().then((c) => { process.exitCode = c; }, (err) => { console.error(err.message); process.exitCode = 1; });
