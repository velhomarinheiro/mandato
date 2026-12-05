import test from 'node:test';
import assert from 'node:assert/strict';
import {
  orcamentoAnual,
  limiteProgramas,
  mobilizacaoAnual,
  renovarRecursos,
} from '../../src/engine/recursos.js';
import { criarPartida } from '../../src/engine/estado.js';
import { cenario, PAPEIS_BASICOS, PAPEIS_COM_PAR, comAjuste, congelar } from '../helpers/fixtures.js';

test('R-4 orçamento do EXE é 10 + (fiscal − 5), com mínimo 4', () => {
  assert.equal(orcamentoAnual(5, cenario), 10);
  assert.equal(orcamentoAnual(8, cenario), 13);
  assert.equal(orcamentoAnual(4, cenario), 9);
  assert.equal(orcamentoAnual(1, cenario), 6);
  assert.equal(orcamentoAnual(0, cenario), 5);
  const apertado = { ...cenario, recursos_anuais: { ...cenario.recursos_anuais, EXE: { orcamento_base: 6, orcamento_minimo: 4, capital_politico: 3 } } };
  assert.equal(orcamentoAnual(2, apertado), 4);
});

test('R-4 limite de programas é ⌊capacidade ÷ 2⌋, com mínimo 1', () => {
  assert.equal(limiteProgramas(5), 2);
  assert.equal(limiteProgramas(10), 5);
  assert.equal(limiteProgramas(1), 1);
  assert.equal(limiteProgramas(0), 1);
});

test('R-4 mobilização da SOC é 3 + ⌊confiança cívica ÷ 4⌋', () => {
  assert.equal(mobilizacaoAnual(5, cenario), 4);
  assert.equal(mobilizacaoAnual(3, cenario), 3);
  assert.equal(mobilizacaoAnual(8, cenario), 5);
  assert.equal(mobilizacaoAnual(10, cenario), 5);
});

test('R-4 renovar recursos recalcula a partir das trilhas atuais e não acumula sobras', () => {
  const base = criarPartida(cenario, 's', PAPEIS_BASICOS);
  const gasto = congelar(comAjuste(base, (e) => {
    e.trilhas.fiscal = 7;
    e.trilhas.capacidade = 8;
    e.oculto.confianca_civica = 8;
    e.recursos.EXE.orcamento = 2;
    e.recursos.EXE.capital_politico = 5;
    e.recursos.LEG.emendas = 0;
    e.recursos.CTL.fichas_auditoria = 1;
  }));
  const r = renovarRecursos(gasto, cenario).recursos;
  assert.equal(r.EXE.orcamento, 12);
  assert.equal(r.EXE.limite_programas, 4);
  assert.equal(r.EXE.capital_politico, 3);
  assert.equal(r.LEG.emendas, 3);
  assert.equal(r.CTL.fichas_auditoria, 3);
  assert.equal(r.SOC.mobilizacao, 5);
  assert.equal(gasto.recursos.EXE.orcamento, 2);
});

test('R-4 o orçamento posto em reserva acumula entre anos', () => {
  const base = criarPartida(cenario, 's', PAPEIS_BASICOS);
  const comReserva = comAjuste(base, (e) => { e.recursos.EXE.reserva = 2; });
  assert.equal(renovarRecursos(comReserva, cenario).recursos.EXE.reserva, 2);
});

test('R-4 a CPI é uma por mandato e não se renova', () => {
  const base = criarPartida(cenario, 's', PAPEIS_BASICOS);
  const usada = comAjuste(base, (e) => { e.recursos.LEG.cpi = 0; });
  assert.equal(renovarRecursos(usada, cenario).recursos.LEG.cpi, 0);
});

test('R-4 propostas do PAR se renovam quando o papel está em jogo', () => {
  const base = criarPartida(cenario, 's', PAPEIS_COM_PAR);
  const usadas = comAjuste(base, (e) => { e.recursos.PAR.propostas = 0; });
  assert.equal(renovarRecursos(usadas, cenario).recursos.PAR.propostas, 2);
  assert.equal(renovarRecursos(criarPartida(cenario, 's', PAPEIS_BASICOS), cenario).recursos.PAR, undefined);
});
