import test from 'node:test';
import assert from 'node:assert/strict';
import { indicadorObservado, bonusGaming, margemDeErro, incentivoGamingNaArea } from '../../src/engine/indicadores.js';
import { criarRng } from '../../src/engine/rng.js';

test('R-3.3 margem de erro é 2 por padrão e 1 com investimento em medição', () => {
  assert.equal(margemDeErro(false), 2);
  assert.equal(margemDeErro(true), 1);
});

test('R-3.3 indicador observado = valor real + ruído entre −M e +M, limitado a 0–10', () => {
  let rng = criarRng('ruido');
  const vistos = new Set();
  for (let i = 0; i < 2000; i++) {
    const r = indicadorObservado(rng, { valorReal: 5, margem: 2, bonus: 0 });
    assert.ok(r.valor >= 3 && r.valor <= 7);
    vistos.add(r.valor);
    rng = r.rng;
  }
  assert.deepEqual([...vistos].sort((a, b) => a - b), [3, 4, 5, 6, 7]);

  rng = criarRng('borda');
  for (let i = 0; i < 500; i++) {
    const r = indicadorObservado(rng, { valorReal: 0, margem: 2, bonus: 0 });
    assert.ok(r.valor >= 0 && r.valor <= 2);
    rng = r.rng;
  }
});

test('R-3.3 o cálculo do indicador não altera o rng recebido', () => {
  const rng = criarRng(1);
  indicadorObservado(rng, { valorReal: 5, margem: 2, bonus: 0 });
  assert.deepEqual(rng, criarRng(1));
});

test('R-3.4 gaming soma +1 (gamer reativo) ou +2 (maníaco racional) sob punição ou ranking', () => {
  assert.equal(bonusGaming('gamer_reativo', 'metas_com_punicao'), 1);
  assert.equal(bonusGaming('gamer_reativo', 'ranking_publico'), 1);
  assert.equal(bonusGaming('maniaco_racional', 'ranking_publico'), 2);
  assert.equal(bonusGaming('maniaco_racional', 'metas_com_punicao'), 2);
});

test('R-3.4 sem punição ou ranking, ou com perfil santo/honesto, não há gaming', () => {
  assert.equal(bonusGaming('maniaco_racional', 'metas_internas'), 0);
  assert.equal(bonusGaming('gamer_reativo', 'sem_metas'), 0);
  assert.equal(bonusGaming('santo', 'ranking_publico'), 0);
  assert.equal(bonusGaming('honesto', 'metas_com_punicao'), 0);
});

test('R-3.4 o bônus de gaming entra no indicador sem mudar o valor real', () => {
  let rng = criarRng('gaming');
  for (let i = 0; i < 500; i++) {
    const r = indicadorObservado(rng, { valorReal: 5, margem: 1, bonus: 2 });
    assert.ok(r.valor >= 6 && r.valor <= 8);
    rng = r.rng;
  }
});

test('R-3.4 carta com incentivo forte soma ao bônus de gaming, exceto perfil santo, até o teto de 2', () => {
  assert.equal(bonusGaming('honesto', 'ranking_publico', 1), 1);
  assert.equal(bonusGaming('gamer_reativo', 'metas_com_punicao', 1), 2);
  assert.equal(bonusGaming('maniaco_racional', 'ranking_publico', 1), 2);
  assert.equal(bonusGaming('santo', 'ranking_publico', 1), 0);
  assert.equal(bonusGaming('honesto', 'metas_internas', 1), 0); // sem punição ou ranking, nada muda
});

test('R-3.4 o incentivo da área soma o campo incentivo_gaming das cartas executadas no ano', () => {
  const cartas = [{ id: 'bonus', incentivo_gaming: 1 }, { id: 'reforco' }];
  const programas = [
    { carta: 'bonus', area: 'educacao', ano: 2 },
    { carta: 'reforco', area: 'educacao', ano: 2 },
    { carta: 'bonus', area: 'educacao', ano: 1 },
  ];
  assert.equal(incentivoGamingNaArea(programas, cartas, 'educacao', 2), 1);
  assert.equal(incentivoGamingNaArea(programas, cartas, 'saude', 2), 0);
});
