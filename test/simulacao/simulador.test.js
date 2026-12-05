import { test } from 'node:test';
import assert from 'node:assert/strict';
import { combinacoesDePerfis, simular, agregar, formatarRelatorio } from '../../src/simulacao/simulador.js';
import { DADOS } from '../helpers/fixtures.js';

test('combinações de perfis: 2^n combinações distintas', () => {
  assert.equal(combinacoesDePerfis(['EXE', 'LEG', 'CTL', 'SOC', 'PAR']).length, 32);
  const quatro = combinacoesDePerfis(['EXE', 'LEG', 'CTL', 'SOC']);
  assert.equal(new Set(quatro.map((c) => JSON.stringify(c))).size, 16);
});

test('simulador agrega desfechos, vitórias por papel, cartas e crises', () => {
  const resumos = simular(DADOS, { partidas: 12, semente: 't' });
  const est = agregar(resumos, DADOS);
  assert.equal(est.partidas, 12);
  assert.equal(est.fimDoMandato + est.derrotasColetivas, 12);
  assert.deepEqual(Object.keys(est.vitoriasPorPapel).sort(), ['CTL', 'EXE', 'LEG', 'PAR', 'SOC']);
  assert.deepEqual(Object.keys(est.cartas).sort(), DADOS.cartas.map((c) => c.id).sort());
  assert.deepEqual(Object.keys(est.crises).sort(), DADOS.crises.map((c) => c.id).sort());
  assert.ok(est.totalCrises >= 12);
  assert.equal(Object.values(est.crises).reduce((s, v) => s + v, 0), est.totalCrises);
  const relatorio = formatarRelatorio(est, DADOS, { semente: 't' });
  for (const titulo of ['## Desfecho', '## Vitórias por papel', '## Frequência das cartas de programa', '## Frequência das crises']) assert.ok(relatorio.includes(titulo));
});

test('simulador é determinístico pela semente', () => {
  assert.deepEqual(simular(DADOS, { partidas: 4, semente: 'd' }), simular(DADOS, { partidas: 4, semente: 'd' }));
});
