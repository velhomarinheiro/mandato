// Roda só com MANDATO_PG_TESTE=postgres://... (banco descartável). Sem a variável, fica pulado.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { criarRepositorioPostgres } from '../../src/server/repositorio/postgres.js';
import { criarServico } from '../../src/server/servico.js';
import { decidirBot } from '../../src/bots/index.js';
import { DADOS } from '../helpers/fixtures.js';

const url = process.env.MANDATO_PG_TESTE;

test('Marco 5 (Postgres): sala reconstruída do log após reinício', { skip: !url && 'defina MANDATO_PG_TESTE para testar com Postgres' }, async () => {
  const repo1 = criarRepositorioPostgres({ connectionString: url });
  await repo1.inicializar();
  const a = criarServico({ repositorio: repo1, dados: DADOS });
  const { codigo, tokenProfessor } = await a.criarSala({ papeis: { EXE: { controle: 'humano' } }, semente: `pg-${Date.now()}` });
  const { token } = await a.entrar(codigo, 'EXE');
  for (let i = 0; i < 5; i++) {
    const p = await a.pacote(codigo, token);
    await a.decidir(codigo, token, decidirBot(p.visao, DADOS, 'resultadista').decisao);
  }
  await a.forcarAvanco(codigo, tokenProfessor);
  const antes = await a.salaInterna(codigo);
  await repo1.encerrar();

  const repo2 = criarRepositorioPostgres({ connectionString: url });
  const b = criarServico({ repositorio: repo2, dados: DADOS });
  assert.deepEqual(await b.salaInterna(codigo), antes);
  assert.equal(await repo2.criarSala(codigo, { tipo: 'sala_criada', dados: {} }), false); // código único
  await assert.rejects(repo2.anexar(codigo, 1, [{ tipo: 'x', dados: {} }]), /conflito de versão/);
  await repo2.encerrar();
});
