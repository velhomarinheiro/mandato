// Critério de pronto do Marco 3: `npm run validar-dados` aponta campos faltando ou inválidos.
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const script = join(raiz, 'tools', 'validar-dados.js');

/** Roda a ferramenta e devolve { codigo, saida } mesmo quando ela sai com erro. */
async function rodar(...args) {
  try {
    const { stdout } = await promisify(execFile)(process.execPath, [script, ...args], { cwd: raiz });
    return { codigo: 0, saida: stdout };
  } catch (erro) {
    return { codigo: erro.code, saida: `${erro.stdout}${erro.stderr}` };
  }
}

test('validar-dados aprova os dados do repositório com código de saída 0', async () => {
  const { codigo, saida } = await rodar();
  assert.equal(codigo, 0);
  assert.match(saida, /Dados válidos/);
  assert.match(saida, /Cenários: porto-esperanca/);
});

test('validar-dados aponta campos faltando ou inválidos e sai com código 1', async () => {
  const pasta = await mkdtemp(join(tmpdir(), 'mandato-cli-'));
  await cp(join(raiz, 'data'), pasta, { recursive: true });
  const arquivo = join(pasta, 'cartas', 'programas.json');
  const programas = JSON.parse(await readFile(arquivo, 'utf8'));
  delete programas.cartas[0].custo_orcamento;
  programas.cartas[1].tipo = 'parceria';
  await writeFile(arquivo, JSON.stringify(programas));
  try {
    const { codigo, saida } = await rodar('--pasta', pasta);
    assert.equal(codigo, 1);
    assert.match(saida, /ERRO\s+cartas\/programas\.json › cartas\[0\]\.custo_orcamento: campo obrigatório ausente/);
    assert.match(saida, /ERRO\s+cartas\/programas\.json › cartas\[1\]\.tipo: tipo inválido "parceria"/);
    assert.match(saida, /2 erro\(s\)/);
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
});

test('validar-dados recusa opção desconhecida', async () => {
  const { codigo, saida } = await rodar('--banana');
  assert.equal(codigo, 2);
  assert.match(saida, /opção desconhecida/);
});
