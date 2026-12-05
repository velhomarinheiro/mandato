import { test } from 'node:test';
import assert from 'node:assert/strict';
import { main } from '../../tools/simular.js';

function saidaFalsa() {
  const s = { out: [], err: [] };
  return { s, saida: { log: (m) => s.out.push(m), error: (m) => s.err.push(m) } };
}

test('npm run simular: relatório em Markdown', async () => {
  const { s, saida } = saidaFalsa();
  assert.equal(await main(['--partidas', '3'], saida), 0);
  assert.match(s.out.join('\n'), /# Simulação MANDATO: 3 partidas/);
});

test('npm run simular: --json, --sem-par e --perfis fixos', async () => {
  const { s, saida } = saidaFalsa();
  assert.equal(await main(['--partidas', '2', '--json', '--sem-par', '--perfis', 'EXE=prudente,LEG=fisiologico,CTL=rigoroso,SOC=combativa'], saida), 0);
  const est = JSON.parse(s.out.join(''));
  assert.equal(est.partidas, 2);
  assert.equal(est.vitoriasPorPapel.PAR, undefined);
  assert.equal(est.partidasPorPerfil['EXE:prudente'], 2);
});

test('npm run simular: argumentos inválidos saem com código 2', async () => {
  const { s, saida } = saidaFalsa();
  assert.equal(await main(['--partidas', 'zero'], saida), 2);
  assert.equal(await main(['--sem-par', '--perfis', 'EXE=populista,LEG=fisiologico,CTL=rigoroso,SOC=combativa'], saida), 2);
  assert.match(s.err.join('\n'), /perfil inválido/);
});
