import test from 'node:test';
import assert from 'node:assert/strict';
import { criarRng, proximo, inteiro, chance, escolherPonderado } from '../../src/engine/rng.js';

function sequencia(semente, n) {
  let rng = criarRng(semente);
  const valores = [];
  for (let i = 0; i < n; i++) {
    const r = proximo(rng);
    valores.push(r.valor);
    rng = r.rng;
  }
  return valores;
}

test('R-2.2 mesma semente gera a mesma sequência', () => {
  assert.deepEqual(sequencia('porto-esperanca-01', 50), sequencia('porto-esperanca-01', 50));
});

test('R-2.2 sementes diferentes geram sequências diferentes', () => {
  assert.notDeepEqual(sequencia('a', 10), sequencia('b', 10));
});

test('R-2.2 o gerador não altera o estado recebido', () => {
  const rng = criarRng(42);
  const copia = { ...rng };
  proximo(rng);
  assert.deepEqual(rng, copia);
});

test('inteiro fica dentro do intervalo e cobre os extremos', () => {
  let rng = criarRng('dados');
  const vistos = new Set();
  for (let i = 0; i < 2000; i++) {
    const r = inteiro(rng, -2, 2);
    assert.ok(r.valor >= -2 && r.valor <= 2);
    vistos.add(r.valor);
    rng = r.rng;
  }
  assert.deepEqual([...vistos].sort((a, b) => a - b), [-2, -1, 0, 1, 2]);
});

test('chance respeita a probabilidade aproximadamente', () => {
  let rng = criarRng('moeda');
  let acertos = 0;
  const n = 10000;
  for (let i = 0; i < n; i++) {
    const r = chance(rng, 0.3);
    if (r.valor) acertos++;
    rng = r.rng;
  }
  assert.ok(Math.abs(acertos / n - 0.3) < 0.02);
});

test('escolherPonderado nunca escolhe item de peso zero', () => {
  let rng = criarRng('crises');
  const itens = [
    { item: 'enchente', peso: 2 },
    { item: 'impossivel', peso: 0 },
    { item: 'escandalo', peso: 1 },
  ];
  for (let i = 0; i < 1000; i++) {
    const r = escolherPonderado(rng, itens);
    assert.notEqual(r.valor, 'impossivel');
    rng = r.rng;
  }
});
