import test from 'node:test';
import assert from 'node:assert/strict';
import { criarPartida } from '../../src/engine/estado.js';
import { avancarFase } from '../../src/engine/fases.js';
import { visaoDoPapel } from '../../src/engine/visao.js';
import { cenario, DADOS, PAPEIS_BASICOS, PAPEIS_COM_PAR, comAjuste, congelar } from '../helpers/fixtures.js';

const estado = () => criarPartida(cenario, 'neblina', PAPEIS_COM_PAR);
const PAPEIS = ['EXE', 'LEG', 'CTL', 'SOC', 'PAR'];

test('R-3.6 nenhum papel vê o valor real, os perfis, os passivos ocultos nem a confiança cívica', () => {
  for (const papel of PAPEIS) {
    const v = visaoDoPapel(estado(), papel);
    const texto = JSON.stringify(v);
    assert.equal(v.trilhas.valor, undefined, papel);
    assert.equal(v.oculto, undefined, papel);
    assert.ok(!texto.includes('confianca_civica'), papel);
    assert.ok(!texto.includes('perfis_sorteados'), papel);
    assert.ok(!/santo|honesto|gamer_reativo|maniaco_racional/.test(texto), papel);
    assert.equal(v.semente, undefined, papel);
    assert.equal(v.rng, undefined, papel);
  }
});

test('R-3.1 risco de integridade é visível só para CTL', () => {
  for (const papel of PAPEIS) {
    const v = visaoDoPapel(estado(), papel);
    if (papel === 'CTL') assert.equal(v.trilhas.risco_integridade, 3);
    else assert.equal(v.trilhas.risco_integridade, undefined, papel);
  }
});

test('R-3.1 todos veem as trilhas visíveis e os indicadores observados', () => {
  const e = estado();
  for (const papel of PAPEIS) {
    const v = visaoDoPapel(e, papel);
    for (const t of ['legitimidade', 'capacidade', 'fiscal', 'transp_direito', 'transp_fato']) {
      assert.equal(v.trilhas[t], e.trilhas[t], `${papel} ${t}`);
    }
    assert.deepEqual(v.indicadores, e.indicadores);
  }
});

test('R-3.6 cada papel vê só os próprios recursos', () => {
  const e = estado();
  for (const papel of PAPEIS) {
    const v = visaoDoPapel(e, papel);
    assert.deepEqual(Object.keys(v.recursos), [papel]);
    assert.deepEqual(v.recursos[papel], e.recursos[papel]);
  }
});

test('R-3.6 o log filtrado mostra só eventos públicos ou do próprio papel', () => {
  const e = comAjuste(estado(), (x) => {
    x.log.push({ seq: x.log.length, ano: 1, fase: 'F4', tipo: 'teste_ctl', visivel: ['CTL'], dados: {} });
  });
  assert.ok(visaoDoPapel(e, 'CTL').log.some((x) => x.tipo === 'teste_ctl'));
  assert.ok(!visaoDoPapel(e, 'SOC').log.some((x) => x.tipo === 'teste_ctl'));
  for (const papel of PAPEIS) {
    for (const ev of visaoDoPapel(e, papel).log) {
      assert.ok(ev.visivel.includes('todos') || ev.visivel.includes(papel));
    }
  }
});

test('R-3.6 passivos revelados passam a ser públicos', () => {
  const e = comAjuste(estado(), (x) => { x.oculto.passivos[0].revelado = true; });
  const v = visaoDoPapel(e, 'SOC');
  assert.deepEqual(v.passivosRevelados, [{ id: 'passivo-1', valor: e.oculto.passivos[0].valor }]);
  assert.deepEqual(visaoDoPapel(estado(), 'SOC').passivosRevelados, []);
});

test('R-3.6 todos veem ano, fase, status e quais papéis estão em jogo', () => {
  const e = avancarFase(estado(), DADOS).estado;
  const v = visaoDoPapel(e, 'LEG');
  assert.equal(v.papel, 'LEG');
  assert.equal(v.ano, 1);
  assert.equal(v.fase, 'F2');
  assert.equal(v.status, 'em_andamento');
  assert.deepEqual(v.papeis, PAPEIS_COM_PAR);
});

test('R-3.6 o árbitro (ARB) vê o estado completo', () => {
  const e = estado();
  assert.deepEqual(visaoDoPapel(e, 'ARB'), { papel: 'ARB', ...e });
});

test('R-3.6 papel desconhecido ou fora do jogo é recusado', () => {
  assert.throws(() => visaoDoPapel(estado(), 'XYZ'), /papel desconhecido/);
  assert.throws(() => visaoDoPapel(criarPartida(cenario, 's', PAPEIS_BASICOS), 'PAR'), /não está em jogo/);
});

test('R-3.6 a visão é uma cópia: alterá-la não altera o estado', () => {
  const e = congelar(estado());
  const v = visaoDoPapel(e, 'EXE');
  v.trilhas.legitimidade = 0;
  v.log.push({});
  assert.equal(e.trilhas.legitimidade, 5);
  const arb = visaoDoPapel(e, 'ARB');
  arb.oculto.confianca_civica = 0;
  assert.equal(e.oculto.confianca_civica, 5);
});
