// Marco 7: o ponto de entrada sobe na porta dada, responde à verificação de saúde e encerra limpo (SIGTERM do Render).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { iniciar } from '../../src/server/index.js';

test('Marco 7: o servidor sobe, responde em /saude e encerra limpo', async () => {
  const s = await iniciar({ porta: 0, databaseUrl: '' });
  const r = await fetch(`http://localhost:${s.http.address().port}/saude`);
  assert.deepEqual(await r.json(), { ok: true });
  await Promise.all([s.encerrar(), s.encerrar()]); // idempotente
  assert.equal(s.http.listening, false);
});
