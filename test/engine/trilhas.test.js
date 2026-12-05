import test from 'node:test';
import assert from 'node:assert/strict';
import { limitarTrilha, aplicarDeltaTrilha } from '../../src/engine/trilhas.js';
import { criarPartida } from '../../src/engine/estado.js';
import { cenario, PAPEIS_BASICOS, congelar } from '../helpers/fixtures.js';

test('R-3.1 trilhas ficam limitadas entre 0 e 10', () => {
  assert.equal(limitarTrilha(-3), 0);
  assert.equal(limitarTrilha(14), 10);
  assert.equal(limitarTrilha(7), 7);
});

test('R-3.1 aplicar delta numa trilha respeita os limites e não altera o estado', () => {
  const estado = congelar(criarPartida(cenario, 's', PAPEIS_BASICOS));
  const novo = aplicarDeltaTrilha(estado, 'legitimidade', 20);
  assert.equal(novo.trilhas.legitimidade, 10);
  assert.equal(estado.trilhas.legitimidade, 5);
  const valor = aplicarDeltaTrilha(estado, 'valor.mobilidade', -9);
  assert.equal(valor.trilhas.valor.mobilidade, 0);
});

test('R-3.1 trilha desconhecida é recusada', () => {
  const estado = criarPartida(cenario, 's', PAPEIS_BASICOS);
  assert.throws(() => aplicarDeltaTrilha(estado, 'popularidade', 1), /trilha desconhecida/);
});
