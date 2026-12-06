import { test } from 'node:test';
import assert from 'node:assert/strict';
import { relatorioDeMandato } from '../../src/engine/relatorio.js';
import { criarPartida } from '../../src/engine/estado.js';
import { jogarPartida, combinacoesDePerfis } from '../../src/simulacao/simulador.js';
import { DADOS, PAPEIS_BASICOS } from '../helpers/fixtures.js';

test('R-9.4 o Relatório de Mandato só existe ao fim da partida', () => {
  assert.throws(() => relatorioDeMandato(criarPartida(DADOS.cenario, 'r', PAPEIS_BASICOS)), /só existe ao fim/);
});

test('R-9.4 o Relatório de Mandato revela perfis, riscos, passivos e valor real ano a ano', () => {
  const combo = combinacoesDePerfis(['EXE', 'LEG', 'CTL', 'SOC'])[5];
  let e = null;
  for (let s = 0; s < 20; s++) {
    e = jogarPartida(DADOS, `rel-${s}`, combo);
    if (e.resultado.motivo === 'fim_do_mandato') break;
  }
  const r = relatorioDeMandato(e);
  assert.equal(r.resultado.motivo, 'fim_do_mandato');
  assert.equal(r.evolucao.length, 4);
  for (const ano of r.evolucao) {
    assert.deepEqual(Object.keys(ano.valorReal).sort(), ['educacao', 'mobilidade', 'saude']);
    assert.deepEqual(Object.keys(ano.indicadores).sort(), ['educacao', 'mobilidade', 'saude']);
  }
  assert.deepEqual(Object.keys(r.perfisDasUnidades).sort(), ['educacao', 'mobilidade', 'saude']);
  assert.equal(r.crises.length, 4);
  assert.ok(r.crises.every((c) => c.resposta));
  assert.ok(r.crises.every((c) => [true, false, null].includes(c.atencao)), 'R-8.6 o relatório diz se o tema em evidência foi atendido');
  assert.ok(r.explicacoesDosBots.length > 0);
  assert.ok(r.programas.every((p) => Number.isInteger(p.entregasRealizadas)));
  assert.equal(typeof r.confiancaCivica, 'number');
});
