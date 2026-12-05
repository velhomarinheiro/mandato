// Critério de pronto do Marco 1: uma partida completa roda com decisões fixas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPartida } from '../../src/engine/estado.js';
import { avancarFase } from '../../src/engine/fases.js';
import { cenario, PAPEIS_COM_PAR } from '../helpers/fixtures.js';

function jogarPartida(semente) {
  let estado = criarPartida(cenario, semente, PAPEIS_COM_PAR);
  let passos = 0;
  while (estado.status === 'em_andamento') {
    estado = avancarFase(estado, cenario).estado;
    passos++;
    if (passos > 100) throw new Error('partida não terminou');
  }
  return { estado, passos };
}

test('R-2.1 uma partida completa percorre 4 anos de 6 fases e termina com eleição', () => {
  const { estado, passos } = jogarPartida('marco-1');
  assert.equal(passos, 24);
  assert.equal(estado.status, 'encerrada');
  assert.equal(estado.resultado.motivo, 'fim_do_mandato');
  assert.equal(typeof estado.resultado.reeleito, 'boolean');
  const anosDasFases = estado.log.filter((x) => x.tipo === 'fase_resolvida').map((x) => x.ano);
  assert.deepEqual(anosDasFases, [1, 2, 3, 4].flatMap((a) => Array(6).fill(a)));
});

test('R-2.2 mesma semente e mesmas decisões reproduzem a mesma partida', () => {
  assert.deepEqual(jogarPartida('repetir').estado, jogarPartida('repetir').estado);
});

test('R-2.2 o estado final é serializável em JSON sem perdas', () => {
  const { estado } = jogarPartida('json');
  assert.deepEqual(JSON.parse(JSON.stringify(estado)), estado);
});
