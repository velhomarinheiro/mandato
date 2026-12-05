import test from 'node:test';
import assert from 'node:assert/strict';
import { cortarProporcional, validarProposta, propostaPadrao } from '../../src/engine/orcamento.js';
import { criseDeMaiorPeso } from '../../src/engine/crises.js';
import { criarPartida } from '../../src/engine/estado.js';
import { visaoDoPapel } from '../../src/engine/visao.js';
import { DADOS, cenario, PAPEIS_BASICOS, partidaEm, resolver } from '../helpers/fixtures.js';

const PROPOSTA = { saude: 3, educacao: 2, mobilidade: 2, transparencia: 1, medicao: 0, reserva: 1 };

// ---------- R-5.1 ----------

test('R-5.1 a F1 publica o Boletim com um alerta de crise do catálogo, visível a todos', () => {
  const e = resolver(criarPartida(cenario, 'bol', PAPEIS_BASICOS));
  const ids = DADOS.crises.map((c) => c.id);
  assert.ok(ids.includes(e.anoCorrente.boletim.alerta));
  const ev = e.log.find((x) => x.tipo === 'boletim_publicado');
  assert.deepEqual(ev.visivel, ['todos']);
  assert.ok(!JSON.stringify(visaoDoPapel(e, 'EXE')).includes('apontaMaiorPeso'));
});

test('R-5.1 o alerta aponta a crise de maior peso em cerca de 70% das vezes', () => {
  let acertos = 0;
  const n = 1500;
  for (let i = 0; i < n; i++) {
    const inicial = criarPartida(cenario, `bol-${i}`, PAPEIS_BASICOS);
    const e = resolver(inicial);
    if (e.oculto.alertaCorreto) acertos++;
    if (e.oculto.alertaCorreto) assert.equal(e.anoCorrente.boletim.alerta, criseDeMaiorPeso(inicial, DADOS));
  }
  assert.ok(Math.abs(acertos / n - 0.7) < 0.04, `${acertos / n}`);
});

// ---------- R-5.2 ----------

test('R-5.2 a proposta precisa somar exatamente o orçamento do ano', () => {
  assert.throws(() => validarProposta({ saude: 9, educacao: 1 }, 9), /deve somar 9/);
  assert.throws(() => validarProposta({ saude: 9, festa: 0 }, 9), /envelope desconhecido/);
  assert.throws(() => validarProposta({ saude: 10, educacao: -1 }, 9), /inteiro não negativo/);
  assert.deepEqual(validarProposta({ saude: 9 }, 9), { saude: 9, educacao: 0, mobilidade: 0, transparencia: 0, medicao: 0, reserva: 0 });
});

test('R-5.2 sem decisão, o orçamento é dividido igualmente entre as áreas', () => {
  assert.deepEqual(propostaPadrao(10, cenario.areas), { saude: 4, educacao: 3, mobilidade: 3, transparencia: 0, medicao: 0, reserva: 0 });
});

test('R-5.2 a proposta fica selada para CTL, SOC e PAR até a decisão do LEG', () => {
  const e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA } });
  assert.equal(e.etapa, 'deliberacao');
  assert.deepEqual(visaoDoPapel(e, 'LEG').anoCorrente.orcamento.proposta, PROPOSTA);
  assert.deepEqual(visaoDoPapel(e, 'EXE').anoCorrente.orcamento.proposta, PROPOSTA);
  assert.equal(visaoDoPapel(e, 'SOC').anoCorrente.orcamento.proposta, null);
  assert.equal(visaoDoPapel(e, 'CTL').anoCorrente.orcamento.proposta, null);
  assert.ok(!visaoDoPapel(e, 'SOC').log.some((x) => x.tipo === 'proposta_orcamento'));
  const depois = resolver(e, { LEG: { opcao: 'aprovar' } });
  assert.deepEqual(visaoDoPapel(depois, 'SOC').anoCorrente.orcamento.proposta, PROPOSTA);
});

test('R-5.2 investir 1 em medição reduz a margem de erro do ano para 1', () => {
  const comMedicao = { ...PROPOSTA, reserva: 0, medicao: 1 };
  let e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: comMedicao } });
  e = resolver(e);
  assert.equal(e.anoCorrente.margem, 1);
  let sem = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA } });
  sem = resolver(sem);
  assert.equal(sem.anoCorrente.margem, 2);
});

// ---------- R-5.3 ----------

test('R-5.3 aprovar mantém a proposta; a reserva vai para a reserva fiscal do EXE', () => {
  let e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA } });
  e = resolver(e, { LEG: { opcao: 'aprovar' } });
  assert.deepEqual(e.anoCorrente.orcamento.aprovado, PROPOSTA);
  assert.equal(e.recursos.EXE.reserva, 1);
  assert.equal(e.anoCorrente.orcamento.saldo.saude, 3);
  assert.equal(e.fase, 'F3');
});

test('R-5.3 cada emenda desvia 1 do orçamento do EXE e pontua para o LEG', () => {
  let e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA } });
  e = resolver(e, { LEG: { opcao: 'emendas', cortes: { saude: 1, educacao: 1 } } });
  assert.equal(e.anoCorrente.orcamento.aprovado.saude, 2);
  assert.equal(e.anoCorrente.orcamento.aprovado.educacao, 1);
  assert.equal(e.recursos.LEG.emendas, 1);
  assert.equal(e.placar.LEG.emendas, 2);
});

test('R-5.3 cada emenda tira 1 de legitimidade (custo político visível do fisiologismo)', () => {
  let e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA } });
  const antes = e.trilhas.legitimidade;
  e = resolver(e, { LEG: { opcao: 'emendas', cortes: { saude: 1, educacao: 1 } } });
  assert.equal(e.trilhas.legitimidade, antes - 2);
  const sem = resolver(resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA } }), { LEG: { opcao: 'aprovar' } });
  assert.equal(sem.trilhas.legitimidade, antes);
});

test('R-5.3 emendas além do disponível ou maiores que o envelope são recusadas', () => {
  const e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA } });
  assert.throws(() => resolver(e, { LEG: { opcao: 'emendas', cortes: { saude: 3, educacao: 1 } } }), /emendas suficiente/);
  assert.throws(() => resolver(e, { LEG: { opcao: 'emendas', cortes: { medicao: 1 } } }), /maior que o envelope/);
  assert.throws(() => resolver(e, { LEG: { opcao: 'emendas', cortes: {} } }), /ao menos 1 emenda/);
});

test('R-5.3 rejeitar deixa o EXE com 70% do orçamento proposto, arredondado para baixo', () => {
  let e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA } });
  e = resolver(e, { LEG: { opcao: 'rejeitar' } });
  const aprovado = e.anoCorrente.orcamento.aprovado;
  assert.equal(Object.values(aprovado).reduce((s, v) => s + v, 0), 6);
  for (const env of Object.keys(PROPOSTA)) assert.ok(aprovado[env] <= PROPOSTA[env]);
});

test('R-5.3 o corte proporcional distribui o arredondamento pelos maiores restos', () => {
  assert.deepEqual(
    cortarProporcional({ saude: 4, educacao: 3, mobilidade: 3, transparencia: 0, medicao: 0, reserva: 0 }, 0.7),
    { saude: 3, educacao: 2, mobilidade: 2, transparencia: 0, medicao: 0, reserva: 0 },
  );
  assert.deepEqual(
    cortarProporcional({ saude: 5, educacao: 5, mobilidade: 0, transparencia: 0, medicao: 0, reserva: 0 }, 0.7),
    { saude: 4, educacao: 3, mobilidade: 0, transparencia: 0, medicao: 0, reserva: 0 },
  );
});

// ---------- R-5.4 ----------

test('R-5.4 a audiência pública custa 2 de mobilização e abre a etapa de resposta do EXE', () => {
  const e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA }, SOC: { audiencia: 'mobilidade' } });
  assert.equal(e.recursos.SOC.mobilizacao, 2);
  assert.equal(e.etapa, 'audiencia');
  assert.deepEqual(e.anoCorrente.audiencia, { area: 'mobilidade', atendida: null });
});

test('R-5.4 remanejar ao menos 1 para a área pedida dá +1 de legitimidade e pontua para a SOC', () => {
  let e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA }, SOC: { audiencia: 'mobilidade' } });
  e = resolver(e, { EXE: { remanejar: { de: 'saude', quantidade: 1 } } });
  assert.equal(e.trilhas.legitimidade, 6);
  assert.equal(e.anoCorrente.orcamento.proposta.mobilidade, 3);
  assert.equal(e.anoCorrente.orcamento.proposta.saude, 2);
  assert.equal(e.placar.SOC.audiencias_atendidas, 1);
  assert.equal(e.oculto.confianca_civica, 5);
});

test('R-5.4 ignorar a audiência reduz a confiança cívica e conta como audiência ignorada', () => {
  let e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA }, SOC: { audiencia: 'educacao' } });
  e = resolver(e);
  assert.equal(e.oculto.confianca_civica, 4);
  assert.equal(e.mandato.audienciasIgnoradas, 1);
  assert.equal(e.trilhas.legitimidade, 5);
});

test('R-5.4 remanejamento inválido é recusado', () => {
  const e = resolver(partidaEm('F2', 'proposta'), { EXE: { proposta: PROPOSTA }, SOC: { audiencia: 'educacao' } });
  assert.throws(() => resolver(e, { EXE: { remanejar: { de: 'educacao', quantidade: 1 } } }), /origem inválida/);
  assert.throws(() => resolver(e, { EXE: { remanejar: { de: 'medicao', quantidade: 1 } } }), /não tem 1/);
  assert.throws(() => resolver(e, { EXE: { remanejar: { de: 'saude', quantidade: 0 } } }), /ao menos 1/);
});

test('R-5.4 papel que não decide na etapa é recusado', () => {
  const e = partidaEm('F2', 'proposta');
  assert.throws(() => resolver(e, { CTL: {} }), /CTL não decide/);
});
