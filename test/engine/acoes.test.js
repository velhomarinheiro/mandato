import { test } from 'node:test';
import assert from 'node:assert/strict';
import { acoesLegais, papeisDaEtapa } from '../../src/engine/acoes.js';
import { visaoDoPapel } from '../../src/engine/visao.js';
import { DADOS, PAPEIS_COM_PAR, partidaEm, comAjuste } from '../helpers/fixtures.js';

const menu = (estado, papel) => acoesLegais(visaoDoPapel(estado, papel), DADOS);

test('R-11.1 só os papéis da etapa recebem menu de ações', () => {
  const e = partidaEm('F2', 'proposta');
  assert.deepEqual(papeisDaEtapa(visaoDoPapel(e, 'EXE'), DADOS).sort(), ['EXE', 'SOC']);
  assert.ok(menu(e, 'EXE'));
  assert.ok(menu(e, 'SOC'));
  assert.equal(menu(e, 'LEG'), null);
  assert.equal(menu(e, 'CTL'), null);
});

test('R-11.1 menu da proposta: orçamento total e envelopes do Executivo', () => {
  const e = partidaEm('F2', 'proposta');
  const m = menu(e, 'EXE');
  assert.equal(m.etapa, 'proposta');
  assert.equal(m.total, 9); // FISCAL_TESTE = 4 → orçamento do ano 9
  assert.ok(m.envelopes.includes('reserva') && m.envelopes.includes('saude'));
});

test('R-11.1 menu da execução lista só cartas que cabem no saldo e nas vagas', () => {
  const e = partidaEm('F3', 'execucao', { papeis: PAPEIS_COM_PAR });
  const m = menu(e, 'EXE');
  assert.ok(m.cartas.length > 0);
  for (const c of m.cartas) {
    assert.ok(c.vagas <= m.limiteVagas);
    assert.ok(c.fontes.some((f) => m.saldo[f] >= c.custo), c.id);
  }
  // Sem saldo nenhum, nenhuma carta é legal.
  const pobre = comAjuste(e, (x) => { for (const k of Object.keys(x.anoCorrente.orcamento.saldo)) x.anoCorrente.orcamento.saldo[k] = 0; });
  assert.deepEqual(menu(pobre, 'EXE').cartas, []);
  assert.ok(menu(e, 'PAR').precoBaixo.every((id) => DADOS.cartas.find((c) => c.id === id).tipo === 'contrato'));
  assert.ok(menu(e, 'SOC').adesoes.every((id) => DADOS.cartas.find((c) => c.id === id).exige_soc));
});

test('R-11.1 menu de ações de controle respeita fichas e ações por fase', () => {
  const e = partidaEm('F4', 'acoes');
  const m = menu(e, 'CTL');
  assert.ok(m.maximo <= e.recursos.CTL.fichas_auditoria);
  assert.ok(m.alvos.some((a) => a.tipo === 'contas'));
  assert.equal(m.limiarPressao, 3);
});

test('R-11.1 sem decisão a tomar, o menu é nulo para todos os papéis', () => {
  const e = partidaEm('F1', 'conjuntura');
  for (const p of ['EXE', 'LEG', 'CTL', 'SOC']) assert.equal(menu(e, p), null);
});
