// Marco 7: exportar e importar o log permite trocar de banco sem perder as partidas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarRepositorioMemoria } from '../../src/server/repositorio/memoria.js';
import { criarServico } from '../../src/server/servico.js';
import { exportarSalas, importarSalas } from '../../src/server/exportacao.js';
import { decidirBot } from '../../src/bots/index.js';
import { DADOS } from '../helpers/fixtures.js';

test('Marco 7: a sala exportada e importada noutro banco é reconstruída igual, e os alunos continuam com o mesmo token', async () => {
  const origem = criarRepositorioMemoria();
  const a = criarServico({ repositorio: origem, dados: DADOS });
  const { codigo } = await a.criarSala({ papeis: { EXE: { controle: 'humano' } }, semente: 'exporta' });
  const { token } = await a.entrar(codigo, 'EXE');
  for (let i = 0; i < 3; i++) {
    const p = await a.pacote(codigo, token);
    await a.decidir(codigo, token, decidirBot(p.visao, DADOS, 'prudente').decisao);
  }
  const outra = await a.criarSala({ semente: 'so-bots' });

  const arquivo = JSON.parse(JSON.stringify(await exportarSalas(origem, { agora: '2026-12-06T12:00:00Z' })));
  assert.equal(arquivo.salas.length, 2);
  assert.doesNotMatch(JSON.stringify(arquivo), new RegExp(token), 'o arquivo não leva tokens, só hashes');

  const destino = criarRepositorioMemoria();
  assert.deepEqual(await importarSalas(destino, arquivo), { importadas: 2, puladas: [] });
  const b = criarServico({ repositorio: destino, dados: DADOS });
  assert.deepEqual(await b.salaInterna(codigo), await a.salaInterna(codigo));
  assert.equal((await b.pacote(codigo, token)).sala.codigo, codigo);
  assert.ok(await b.salaInterna(outra.codigo));

  // Importar de novo não duplica nem apaga: as salas que já existem são puladas.
  assert.deepEqual(await importarSalas(destino, arquivo), { importadas: 0, puladas: [codigo, outra.codigo].sort() });
  await assert.rejects(importarSalas(destino, { formato: 'outro' }), /não é uma exportação/);
});
