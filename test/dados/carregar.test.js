import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, readFile, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { carregarDados, validarPasta, PASTA_DADOS_PADRAO } from '../../src/dados/carregar.js';
import { criarPartida } from '../../src/engine/estado.js';
import { avancarFase } from '../../src/engine/fases.js';
import { DADOS, PAPEIS_BASICOS } from '../helpers/fixtures.js';

/** Copia data/ para uma pasta temporária e aplica `alterar(pasta)`. */
async function pastaAlterada(alterar = async () => {}) {
  const pasta = await mkdtemp(join(tmpdir(), 'mandato-dados-'));
  await cp(PASTA_DADOS_PADRAO, pasta, { recursive: true });
  await alterar(pasta);
  return pasta;
}

async function editarJson(pasta, relativo, fn) {
  const caminho = join(pasta, relativo);
  const obj = JSON.parse(await readFile(caminho, 'utf8'));
  fn(obj);
  await writeFile(caminho, JSON.stringify(obj));
}

test('carregarDados entrega o pacote que o motor recebe', async () => {
  const dados = await carregarDados();
  assert.deepEqual(dados, { cenario: DADOS.cenario, cartas: DADOS.cartas, crises: DADOS.crises });
  let e = criarPartida(dados.cenario, 'carregado', PAPEIS_BASICOS);
  e = avancarFase(e, dados).estado;
  assert.equal(e.fase, 'F2');
});

test('carregarDados recusa dados inválidos e lista os erros', async () => {
  const pasta = await pastaAlterada((p) => editarJson(p, 'cartas/programas.json', (o) => { o.cartas[0].risco = 9; }));
  try {
    await assert.rejects(carregarDados({ pasta }), (erro) => {
      assert.match(erro.message, /cartas\/programas\.json › cartas\[0\]\.risco/);
      assert.equal(erro.problemas.length, 1);
      return true;
    });
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
});

test('carregarDados aponta cenário inexistente', async () => {
  await assert.rejects(carregarDados({ cenarioId: 'atlantida' }), /cenarios\/atlantida\.json: arquivo não encontrado/);
});

test('validarPasta aponta JSON com erro de sintaxe sem interromper os outros arquivos', async () => {
  const pasta = await pastaAlterada(async (p) => {
    await writeFile(join(p, 'crises.json'), '{ "crises": [ ');
    await editarJson(p, 'cenarios/porto-esperanca.json', (o) => { delete o.anos; });
  });
  try {
    const { problemas } = await validarPasta(pasta);
    assert.ok(problemas.some((x) => x.arquivo === 'crises.json' && x.mensagem.startsWith('JSON inválido')));
    assert.ok(problemas.some((x) => x.arquivo === 'cenarios/porto-esperanca.json' && x.caminho === 'anos'));
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
});

test('validarPasta valida todos os cenários da pasta', async () => {
  const pasta = await pastaAlterada(async (p) => {
    const outro = JSON.parse(await readFile(join(p, 'cenarios/porto-esperanca.json'), 'utf8'));
    outro.id = 'vila-nova';
    outro.trilhas_iniciais.fiscal = 0;
    await writeFile(join(p, 'cenarios/vila-nova.json'), JSON.stringify(outro));
  });
  try {
    const { problemas, cenarios } = await validarPasta(pasta);
    assert.deepEqual(cenarios.sort(), ['porto-esperanca', 'vila-nova']);
    assert.ok(problemas.some((x) => x.arquivo === 'cenarios/vila-nova.json' && x.caminho === 'trilhas_iniciais.fiscal'));
    assert.ok(!problemas.some((x) => x.arquivo === 'cenarios/porto-esperanca.json' && x.nivel === 'erro'));
  } finally {
    await rm(pasta, { recursive: true, force: true });
  }
});
