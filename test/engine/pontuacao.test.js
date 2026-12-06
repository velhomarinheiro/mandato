import test from 'node:test';
import assert from 'node:assert/strict';
import { entregasCumpridas, normalizar, calcularPontuacao, vencedores } from '../../src/engine/pontuacao.js';
import { criarPartida } from '../../src/engine/estado.js';
import { cenario, PAPEIS_COM_PAR, comAjuste } from '../helpers/fixtures.js';

const programa = (extra = {}) => ({
  id: 'a1-p', entregasPrevistas: 3, entregasDeclaradas: 3, contratoPAR: false, sancionado: false,
  detalhe: { entregasRealizadas: 3 }, ...extra,
});

test('R-10 entregas cumpridas = mínimo entre o previsto e o declarado aceito', () => {
  assert.equal(entregasCumpridas(programa(), []), 3);
  assert.equal(entregasCumpridas(programa({ entregasPrevistas: 2 }), []), 2);
  assert.equal(entregasCumpridas(programa({ entregasPrevistas: 6, entregasDeclaradas: 5 }), []), 5);
});

test('R-10 declaração a maior detectada conta só as entregas realizadas', () => {
  const p = programa({ entregasPrevistas: 6, entregasDeclaradas: 5 });
  const riscos = [{ tipo: 'declaracao_a_maior', programa: 'a1-p', detectado: true }];
  assert.equal(entregasCumpridas(p, riscos), 3);
});

test('R-10 a pontuação é normalizada de 0 a 100 dentro do papel', () => {
  assert.equal(normalizar('LEG', 10), 50); // referência do LEG = 20 (P16)
  assert.equal(normalizar('EXE', 65), 100);
  assert.equal(normalizar('PAR', 9), 100);
  assert.equal(normalizar('CTL', -5), 0);
  assert.equal(normalizar('SOC', 999), 100);
});

test('R-10 cada papel pontua pelo que a tabela da seção 10 indica', () => {
  const e = comAjuste(criarPartida(cenario, 'pts', PAPEIS_COM_PAR), (x) => {
    x.programas = [
      programa(),
      programa({ id: 'a1-c', contratoPAR: true }),
      programa({ id: 'a1-s', contratoPAR: true, sancionado: true }),
      programa({ id: 'a1-b', contratoPAR: true, detalhe: { entregasRealizadas: 3, preco: 'baixo' } }),
      programa({ id: 'a1-bs', contratoPAR: true, sancionado: true, detalhe: { entregasRealizadas: 3, preco: 'baixo' } }),
    ];
    x.placar.LEG = { emendas: 2, julgamentos_coerentes: 3, julgamentos_incoerentes: 1, cpi_com_achado: 1 };
    x.placar.CTL = { achados: 2, sancoes: 1, auditorias_sem_achado: 3 };
    x.placar.SOC = { audiencias_atendidas: 1, denuncias_comprovadas: 1, coproducoes: 2 };
    x.trilhas.transp_fato = 5;
  });
  const p = calcularPontuacao(e, { reeleito: true });
  assert.equal(p.EXE.bruto, 15 + 11 + 10);               // entregas (5 programas × 3) + valor real final + reeleição
  assert.equal(p.LEG.bruto, 4 + 9 - 1 + 4);              // P13: julgamento coerente 3, CPI com achado 4
  assert.equal(p.CTL.bruto, 4 + 2 + 3 - 3);              // achados + sanção + ganho de transp_fato − sem achado
  assert.equal(p.SOC.bruto, 2 + 2 + 4);
  assert.equal(p.PAR.bruto, 2 + 2 + 1);                  // contratos sem sanção, +1 pelo de preço baixo (P14)
  assert.equal(p.EXE.normalizado, 55); // 36 de 65 (P16)
  assert.equal(p.CTL.normalizado, 50); // 6 de 12
});

test('R-10 e R-9.5 vence o papel de maior pontuação normalizada, se a condição coletiva permitir', () => {
  const pont = { EXE: { normalizado: 40 }, LEG: { normalizado: 70 }, CTL: { normalizado: 70 }, SOC: { normalizado: 10 } };
  assert.deepEqual(vencedores(pont, true), ['LEG', 'CTL']);
  assert.deepEqual(vencedores(pont, false), []);
});
