import { test } from 'node:test';
import assert from 'node:assert/strict';
import { somaProposta, problemaDaProposta, resumoDaMao, motivoIndisponivel, fonteSugerida } from '../../public/js/regrasCliente.js';

const MENU = {
  saldo: { saude: 3, educacao: 2, mobilidade: 2, transparencia: 1, medicao: 1, reserva: 0 },
  limiteVagas: 2,
  limiteAcoes: 3,
  pressaoControle: false,
  custoPublicacaoAcessivel: 1,
  cartas: [
    { id: 'os', area: 'saude', custo: 3, vagas: 1, fontes: ['saude'] },
    { id: 'reforco', area: 'educacao', custo: 2, vagas: 1, fontes: ['educacao'] },
    { id: 'plano', area: null, custo: 1, vagas: 1, fontes: ['saude', 'educacao', 'mobilidade'] },
  ],
};

test('R-5.2 (cliente) a proposta precisa somar o orçamento do ano', () => {
  assert.equal(somaProposta({ saude: 3, educacao: 2 }), 5);
  assert.equal(problemaDaProposta({ saude: 3, educacao: 2 }, 5), null);
  assert.match(problemaDaProposta({ saude: 3 }, 5), /faltam distribuir 2/);
  assert.match(problemaDaProposta({ saude: 7 }, 5), /passou 2/);
  assert.match(problemaDaProposta({ saude: -1, educacao: 6 }, 5), /inteiros/);
});

test('R-6.1 (cliente) a mão soma custos, vagas e ações e aponta o que estoura', () => {
  const ok = resumoDaMao(MENU, [{ carta: 'os', publicacao: 'basica' }, { carta: 'reforco', publicacao: 'acessivel' }]);
  assert.deepEqual(ok.problemas, []);
  assert.equal(ok.saldo.saude, 0);
  assert.equal(ok.saldo.transparencia, 0);
  assert.equal(ok.vagas, 2);
  assert.equal(ok.acoes, 2);
  const ruim = resumoDaMao(MENU, [{ carta: 'os', emergencial: true }, { carta: 'reforco' }, { carta: 'plano', fonte: 'saude' }], 1);
  assert.ok(ruim.problemas.some((p) => /vagas/.test(p)));
  assert.ok(ruim.problemas.some((p) => /ações/.test(p)));
  assert.ok(ruim.problemas.some((p) => /orçamento insuficiente em saude/.test(p)));
});

test('R-6.1 (cliente) carta fora do menu explica por que está indisponível', () => {
  assert.equal(motivoIndisponivel({ id: 'os' }, MENU), null);
  assert.match(motivoIndisponivel({ id: 'corredor', area: 'mobilidade', custo_orcamento: 4, custo_capacidade: 2 }, MENU), /custa 4/);
  assert.match(motivoIndisponivel({ id: 'grande', area: 'saude', custo_orcamento: 1, custo_capacidade: 3 }, MENU), /3 vagas/);
});

test('carta transversal sugere pagar com o envelope de mais saldo', () => {
  assert.equal(fonteSugerida(MENU.cartas[2], MENU.saldo), 'saude');
  assert.equal(fonteSugerida(MENU.cartas[2], { saude: 0, educacao: 2, mobilidade: 1 }), 'educacao');
});
