import { test } from 'node:test';
import assert from 'node:assert/strict';
import { desvioDoRelogio, restante, formatarTempo, falarTempo, situacaoDoPrazo, situacaoDaConexao } from '../../public/js/tempo.js';

test('cronômetro (cliente): corrige o relógio do navegador pelo do servidor', () => {
  const desvio = desvioDoRelogio(10_000, 7_000); // navegador 3 s atrasado
  assert.equal(restante({ ate: 70_000 }, desvio, 7_000), 60_000);
  assert.equal(restante({ ate: 70_000 }, desvio, 200_000), 0);
  assert.equal(restante(null, desvio, 0), null);
  assert.equal(desvioDoRelogio(undefined, 5), 0);
});

test('cronômetro (cliente): formata e fala o tempo, e avisa no último minuto', () => {
  assert.equal(formatarTempo(245_000), '4:05');
  assert.equal(formatarTempo(400), '0:01');
  assert.equal(falarTempo(245_000), '4 minutos e 5 segundos');
  assert.equal(falarTempo(60_000), '1 minuto');
  assert.equal(falarTempo(1_000), '1 segundo');
  assert.equal(situacaoDoPrazo(null), 'sem_prazo');
  assert.equal(situacaoDoPrazo(61_000), 'normal');
  assert.equal(situacaoDoPrazo(60_000), 'urgente');
  assert.equal(situacaoDoPrazo(0), 'esgotado');
});

test('presença (cliente): bot, vago, conectado ou desconectado', () => {
  assert.equal(situacaoDaConexao({ controle: 'bot' }, 'LEG', []), 'bot');
  assert.equal(situacaoDaConexao({ controle: 'humano', ocupado: false }, 'EXE', ['EXE']), 'vago');
  assert.equal(situacaoDaConexao({ controle: 'humano', ocupado: true }, 'EXE', ['EXE']), 'conectado');
  assert.equal(situacaoDaConexao({ controle: 'humano', ocupado: true }, 'SOC', ['EXE']), 'desconectado');
});
