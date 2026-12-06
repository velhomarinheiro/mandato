import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPartida } from '../../src/engine/estado.js';
import { avancarFase } from '../../src/engine/fases.js';
import { cenario, DADOS, PAPEIS_BASICOS, congelar, comAjuste } from '../helpers/fixtures.js';

/**
 * Partida para testar a sequência de fases até o fim. Com decisões padrão o governo ignora
 * todos os focos de atenção (R-8.6) e pode perder a legitimidade antes do ano 4; começar com
 * legitimidade máxima isola a sequência das fases do balanceamento.
 */
const partidaLonga = () => comAjuste(criarPartida(cenario, 's', PAPEIS_BASICOS), (x) => { x.trilhas.legitimidade = 10; });

function avancar(estado, n) {
  let e = estado;
  for (let i = 0; i < n; i++) e = avancarFase(e, DADOS).estado;
  return e;
}

test('R-2.1 as fases seguem a ordem F1 a F6 dentro do ano', () => {
  let e = criarPartida(cenario, 's', PAPEIS_BASICOS);
  const ordem = [e.fase];
  for (let i = 0; i < 5; i++) {
    e = avancarFase(e, DADOS).estado;
    ordem.push(e.fase);
  }
  assert.deepEqual(ordem, ['F1', 'F2', 'F3', 'F4', 'F5', 'F6']);
  assert.equal(e.ano, 1);
});

test('R-2.1 depois da F6 começa o ano seguinte na F1', () => {
  const e = avancar(criarPartida(cenario, 's', PAPEIS_BASICOS), 6);
  assert.equal(e.ano, 2);
  assert.equal(e.fase, 'F1');
});

test('R-2.1 a partida termina após a F6 do ano 4 (24 fases)', () => {
  let e = avancar(partidaLonga(), 23);
  assert.equal(e.ano, 4);
  assert.equal(e.fase, 'F6');
  assert.equal(e.status, 'em_andamento');
  e = avancarFase(e, DADOS).estado;
  assert.equal(e.status, 'encerrada');
  assert.equal(e.ano, 4);
});

test('R-2.1 não é possível avançar uma partida encerrada', () => {
  const e = avancar(partidaLonga(), 24);
  assert.throws(() => avancarFase(e, DADOS), /partida não está em andamento/);
});

test('R-2.1 cada fase resolvida registra um evento no log', () => {
  const inicial = criarPartida(cenario, 's', PAPEIS_BASICOS);
  const { estado, eventos } = avancarFase(inicial, DADOS);
  const ev = eventos.find((x) => x.tipo === 'fase_resolvida');
  assert.deepEqual(ev.dados, { fase: 'F1', nome: 'Conjuntura' });
  assert.equal(ev.ano, 1);
  assert.deepEqual(ev.visivel, ['todos']);
  assert.deepEqual(estado.log.slice(inicial.log.length), eventos);
});

test('R-2.1 os eventos do log têm sequência contínua', () => {
  const e = avancar(partidaLonga(), 24);
  e.log.forEach((ev, i) => assert.equal(ev.seq, i));
  assert.equal(e.log.filter((x) => x.tipo === 'fase_resolvida').length, 24);
});

test('R-4 a F1 renova os recursos de cada papel', () => {
  const inicial = criarPartida(cenario, 's', PAPEIS_BASICOS);
  const gasto = comAjuste(avancar(inicial, 6), (e) => {
    e.recursos.CTL.fichas_auditoria = 0;
    e.trilhas.fiscal = 6;
  });
  const { estado, eventos } = avancarFase(gasto, DADOS);
  assert.equal(estado.recursos.CTL.fichas_auditoria, 3);
  assert.equal(estado.recursos.EXE.orcamento, 11);
  assert.ok(eventos.some((x) => x.tipo === 'recursos_renovados'));
});

test('avançar fase não altera o estado recebido', () => {
  const e = congelar(criarPartida(cenario, 's', PAPEIS_BASICOS));
  const antes = structuredClone(e);
  avancarFase(e, DADOS);
  assert.deepEqual(e, antes);
});
