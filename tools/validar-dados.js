#!/usr/bin/env node
// Valida os arquivos de data/ (Marco 3).
// Uso: npm run validar-dados [-- --pasta <caminho>] [-- --sem-avisos]
// Sai com código 1 se houver erros; avisos não impedem.
import { resolve } from 'node:path';
import { validarPasta, formatarProblema, PASTA_DADOS_PADRAO } from '../src/dados/carregar.js';

function lerArgumentos(argv) {
  const args = { pasta: PASTA_DADOS_PADRAO, avisos: true };
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--pasta') args.pasta = resolve(argv[++i] ?? '.');
    else if (argv[i] === '--sem-avisos') args.avisos = false;
    else if (argv[i] === '--ajuda' || argv[i] === '-h') args.ajuda = true;
    else throw new Error(`opção desconhecida: ${argv[i]}`);
  }
  return args;
}

async function principal() {
  const args = lerArgumentos(process.argv.slice(2));
  if (args.ajuda) {
    console.log('Uso: npm run validar-dados [-- --pasta <caminho>] [-- --sem-avisos]');
    return 0;
  }
  const { problemas, cenarios } = await validarPasta(args.pasta);
  const erros = problemas.filter((p) => p.nivel === 'erro');
  const avisos = problemas.filter((p) => p.nivel === 'aviso');

  console.log(`Validando dados em ${args.pasta}`);
  console.log(`Cenários: ${cenarios.length ? cenarios.join(', ') : 'nenhum'}`);
  for (const p of erros) console.log(formatarProblema(p));
  if (args.avisos) for (const p of avisos) console.log(formatarProblema(p));
  console.log(erros.length
    ? `\n${erros.length} erro(s) e ${avisos.length} aviso(s). Corrija os erros antes de jogar.`
    : `\nDados válidos${avisos.length ? `, com ${avisos.length} aviso(s)` : ''}.`);
  return erros.length ? 1 : 0;
}

principal().then(
  (codigo) => { process.exitCode = codigo; },
  (erro) => { console.error(`ERRO  ${erro.message}`); process.exitCode = 2; },
);
