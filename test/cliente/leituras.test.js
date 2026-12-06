// Leituras de referência no cliente: lógica pura de public/js/leituras.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { obrasDe, obrasDaCarta, regrasDaCarta, codigosDeRegra, previaCurta, indiceDeLeituras, obrasPorTensao, TENSOES_LEITURA } from '../../public/js/leituras.js';
import { TENSOES } from '../../public/js/conteudo.js';
import { criarServico } from '../../src/server/servico.js';
import { criarRepositorioMemoria } from '../../src/server/repositorio/memoria.js';
import { DADOS, REFERENCIAS } from '../helpers/fixtures.js';

const catalogo = criarServico({ repositorio: criarRepositorioMemoria(), dados: DADOS, referencias: REFERENCIAS }).catalogo();

test('obrasDe junta as obras das regras e as diretas, sem repetir, com a origem de cada uma', () => {
  const itens = obrasDe({ regras: ['R-3.4', 'R-2.6'], obras: ['bevan-hood-2006'], origem: 'esta carta' }, catalogo);
  assert.deepEqual(itens.map((i) => i.obra.id), ['bevan-hood-2006', 'hamblin-2008']);
  assert.deepEqual(itens[0].origens, ['esta carta', 'R-3.4', 'R-2.6']);
  assert.equal(previaCurta(itens), 'Bevan e Hood (2006); Hamblin (2008)');
  assert.deepEqual(obrasDe({ regras: ['R-3.4'] }, { referencias: { obras: [], regras: {} } }), []);
  assert.deepEqual(obrasDe({ regras: ['R-6.1'] }, catalogo), [], 'regra sem linha Base não tem leituras');
});

test('toda carta tem leituras: as próprias e as da R-6.11 (e da R-6.8, na coprodução)', () => {
  for (const carta of catalogo.cartas) {
    const itens = obrasDaCarta(carta, catalogo);
    assert.ok(itens.some((i) => i.origens.includes('R-6.11')), carta.id);
    if (carta.tipo === 'coproducao') assert.ok(regrasDaCarta(carta).includes('R-6.8'));
    for (const id of carta.referencias) assert.ok(itens.some((i) => i.obra.id === id && i.origens.includes('esta carta')), `${carta.id}: ${id}`);
  }
});

test('cada tensão da apresentação tem leituras pelas regras que cita', () => {
  for (const t of TENSOES) {
    const regras = codigosDeRegra(t.regras);
    assert.ok(regras.length >= 3, t.titulo);
    assert.ok(obrasDe({ regras }, catalogo).length > 0, t.titulo);
  }
});

test('índice da página Leituras: regras, cartas e crises que citam cada obra; quatro grupos cobrem todas as obras', () => {
  const indice = indiceDeLeituras(catalogo);
  assert.deepEqual(indice['bevan-hood-2006'].regras, ['R-2.6', 'R-3.4']);
  assert.ok(indice['bevan-hood-2006'].cartas.includes('Bônus por desempenho das escolas'));
  assert.ok(indice['bevan-hood-2006'].crises.length >= 1);
  assert.deepEqual(indice['rothstein-2012'].regras, ['R-3.1', 'R-6.6', 'R-6.7', 'R-6.10']);
  const grupos = obrasPorTensao(catalogo);
  assert.deepEqual(grupos.map((g) => g.id), TENSOES_LEITURA.map((t) => t.id));
  assert.equal(grupos.reduce((s, g) => s + g.obras.length, 0), catalogo.referencias.obras.length);
});
