// R-6.10 Nomeações por mérito ou patronagem e R-6.7 revisada (alteração A1 da v1.1).
import test from 'node:test';
import assert from 'node:assert/strict';
import { chanceRevelacaoPatronagem, nomeacoesDoAno } from '../../src/engine/nomeacoes.js';
import { visaoDoPapel } from '../../src/engine/visao.js';
import { acoesLegais } from '../../src/engine/acoes.js';
import { PARAMETROS } from '../../src/engine/parametros.js';
import { DADOS, partidaEm, resolver, irAte, comAjuste } from '../helpers/fixtures.js';

const TODOS_MERITO = { saude: 'merito', educacao: 'merito', mobilidade: 'merito', operacional: 'merito' };
const OS = 'saude-contrato-gestao-os'; // efeito de valor 2

/** Na F3/execução do ano 1 com capacidade e transparência ajustáveis. */
function emExecucao({ capacidade = 6, transpFato = 2, ajuste } = {}) {
  return partidaEm('F3', 'execucao', { fiscal: 8, ajuste: (x) => { x.trilhas.capacidade = capacidade; x.trilhas.transp_fato = transpFato; ajuste?.(x); } });
}

const efeitoPendente = (e, carta) => e.oculto.efeitosPendentes.find((x) => x.origem === `a${e.ano}-${carta}`)?.delta ?? 0;

test('R-6.10 sem decisão, todos os cargos do ano ficam por mérito', () => {
  const e = resolver(emExecucao(), { EXE: { programas: [] } });
  assert.deepEqual(nomeacoesDoAno(e, 1).cargos, TODOS_MERITO);
  assert.equal(nomeacoesDoAno(e, 1).blocoCedido, false);
});

test('R-6.10 patronagem em cargo técnico reduz a eficácia da área pela metade', () => {
  const e0 = emExecucao();
  const merito = resolver(e0, { EXE: { programas: [{ carta: OS }], nomeacoes: TODOS_MERITO } });
  const patronagem = resolver(e0, { EXE: { programas: [{ carta: OS }], nomeacoes: { ...TODOS_MERITO, saude: 'patronagem' } } });
  assert.equal(efeitoPendente(merito, OS), 2);
  assert.equal(efeitoPendente(patronagem, OS), 1);
  // Patronagem em outra área não afeta a saúde.
  const outra = resolver(e0, { EXE: { programas: [{ carta: OS }], nomeacoes: { ...TODOS_MERITO, educacao: 'patronagem' } } });
  assert.equal(efeitoPendente(outra, OS), 2);
});

test('R-6.10 o corte da patronagem se acumula com a capacidade baixa (R-6.5) e arredonda para baixo', () => {
  const e = resolver(emExecucao({ capacidade: 4 }), { EXE: { programas: [{ carta: OS }], nomeacoes: { ...TODOS_MERITO, saude: 'patronagem' } } });
  assert.equal(efeitoPendente(e, OS), 0); // 2 × 0,5 × 0,5 = 0,5 → 0
});

test('R-6.10 patronagem dá capital político e aumenta o risco de integridade', () => {
  const e0 = emExecucao();
  const capital0 = e0.recursos.EXE.capital_politico;
  const risco0 = e0.trilhas.risco_integridade;
  const tecnico = resolver(e0, { EXE: { programas: [], nomeacoes: { ...TODOS_MERITO, saude: 'patronagem', mobilidade: 'patronagem' } } });
  assert.equal(tecnico.recursos.EXE.capital_politico, capital0 + 2 * PARAMETROS.CAPITAL_PATRONAGEM_TECNICO);
  assert.equal(tecnico.trilhas.risco_integridade, risco0 + 2 * PARAMETROS.RISCO_PATRONAGEM);
  const bloco = resolver(e0, { EXE: { programas: [], nomeacoes: { ...TODOS_MERITO, operacional: 'patronagem' } } });
  assert.equal(bloco.recursos.EXE.capital_politico, capital0 + PARAMETROS.CAPITAL_PATRONAGEM_BLOCO);
  assert.equal(bloco.trilhas.risco_integridade, risco0 + PARAMETROS.RISCO_PATRONAGEM);
  assert.deepEqual([PARAMETROS.CAPITAL_PATRONAGEM_TECNICO, PARAMETROS.CAPITAL_PATRONAGEM_BLOCO, PARAMETROS.RISCO_PATRONAGEM], [1, 2, 1]);
});

test('R-6.10 nomeações inválidas são recusadas', () => {
  const e0 = emExecucao();
  assert.throws(() => resolver(e0, { EXE: { nomeacoes: { ...TODOS_MERITO, saude: 'sorteio' } } }), /nomeação inválida/);
  assert.throws(() => resolver(e0, { EXE: { nomeacoes: { ...TODOS_MERITO, gabinete: 'merito' } } }), /cargo desconhecido/);
});

test('R-4.1 nomear não conta como ação (é configuração, como o regime de metas)', () => {
  const e0 = emExecucao({ ajuste: (x) => { x.recursos.EXE.limite_programas = 5; } });
  const cartas = ['saude-contrato-gestao-os', 'educacao-reforco-escolar', 'mobilidade-onibus-tempo-real'].map((carta) => ({ carta }));
  const e = resolver(e0, { EXE: { programas: cartas, nomeacoes: { saude: 'patronagem', educacao: 'patronagem', mobilidade: 'patronagem', operacional: 'patronagem' } } });
  assert.equal(e.programas.filter((p) => p.ano === 1).length, 3);
});

/** Joga dois anos com as nomeações dadas e devolve o estado na F6 do ano 2. */
function doisAnos(nomeacoes1, nomeacoes2, capacidade = 6) {
  let e = emExecucao({ capacidade });
  e = irAte(e, { ano: 2, fase: 'F6', etapa: 'julgamento' }, (x) => (x.etapa === 'execucao' ? { EXE: { programas: [], nomeacoes: x.ano === 1 ? nomeacoes1 : nomeacoes2 } } : {}));
  return e;
}

test('R-6.10 mérito técnico em dois anos seguidos aumenta a capacidade', () => {
  const comMerito = doisAnos(TODOS_MERITO, TODOS_MERITO);
  const quebrado = doisAnos(TODOS_MERITO, { ...TODOS_MERITO, educacao: 'patronagem' });
  assert.equal(comMerito.trilhas.capacidade, quebrado.trilhas.capacidade + PARAMETROS.GANHO_CAPACIDADE_MERITO);
  assert.ok(comMerito.log.some((ev) => ev.tipo === 'merito_premiado' && ev.ano === 2));
  // O bloco operacional não conta para o prêmio: só os cargos técnicos.
  const blocoPatronagem = doisAnos({ ...TODOS_MERITO, operacional: 'patronagem' }, { ...TODOS_MERITO, operacional: 'patronagem' });
  assert.ok(blocoPatronagem.log.some((ev) => ev.tipo === 'merito_premiado'));
});

test('R-6.10 depois do prêmio, a contagem de anos de mérito recomeça', () => {
  let e = emExecucao();
  e = irAte(e, { ano: 3, fase: 'F6', etapa: 'julgamento' }, (x) => (x.etapa === 'execucao' ? { EXE: { programas: [], nomeacoes: TODOS_MERITO } } : {}));
  assert.deepEqual(e.log.filter((ev) => ev.tipo === 'merito_premiado').map((ev) => ev.ano), [2]);
});

/** Proposta (com ou sem oferta do bloco) e deliberação no ano 1. */
function deliberar({ ceder, aceitar, opcao = 'aprovar' }) {
  const e0 = partidaEm('F2', 'proposta', { fiscal: 8 });
  const total = e0.recursos.EXE.orcamento;
  let e = resolver(e0, { EXE: { proposta: { saude: total - 4, educacao: 2, mobilidade: 2 }, ...(ceder ? { cederBloco: true } : {}) } });
  if (e.etapa === 'audiencia') e = resolver(e);
  return { antes: e, depois: resolver(e, { LEG: { opcao, ...(aceitar ? { aceitarBloco: true } : {}) } }) };
}

test('R-6.10 cessão do bloco operacional conta como emenda atendida para o LEG', () => {
  const { antes, depois } = deliberar({ ceder: true, aceitar: true });
  assert.equal(acoesLegais(visaoDoPapel(antes, 'LEG'), DADOS).blocoOferecido, true);
  assert.equal(depois.placar.LEG.emendas, antes.placar.LEG.emendas + 1);
  assert.equal(depois.recursos.LEG.emendas, antes.recursos.LEG.emendas, 'a cessão não gasta emenda do LEG');
  assert.equal(depois.trilhas.legitimidade, antes.trilhas.legitimidade, 'a cessão é selada: não tem o custo visível da emenda');
  // Na execução, o bloco já está preenchido por patronagem e o capital político não vai para o EXE.
  const capital0 = depois.recursos.EXE.capital_politico;
  const menu = acoesLegais(visaoDoPapel(depois, 'EXE'), DADOS);
  assert.equal(menu.blocoCedido, true);
  const exec = resolver(depois, { EXE: { programas: [], nomeacoes: { saude: 'merito', educacao: 'merito', mobilidade: 'merito' } } });
  assert.equal(nomeacoesDoAno(exec, 1).cargos.operacional, 'patronagem');
  assert.equal(nomeacoesDoAno(exec, 1).blocoCedido, true);
  assert.equal(exec.recursos.EXE.capital_politico, capital0);
  assert.throws(() => resolver(depois, { EXE: { nomeacoes: { operacional: 'merito' } } }), /bloco operacional foi cedido/);
});

test('R-6.10 o LEG só aceita o bloco se ele foi oferecido, e não ao rejeitar o orçamento', () => {
  const semOferta = deliberar({ ceder: false, aceitar: false });
  assert.equal(acoesLegais(visaoDoPapel(semOferta.antes, 'LEG'), DADOS).blocoOferecido, false);
  assert.throws(() => deliberar({ ceder: false, aceitar: true }), /não foi oferecido/);
  assert.throws(() => deliberar({ ceder: true, aceitar: true, opcao: 'rejeitar' }), /rejeitar/);
  const recusado = deliberar({ ceder: true, aceitar: false }).depois;
  assert.equal(recusado.anoCorrente.orcamento.blocoCedido, false);
});

test('R-6.10 a oferta e a cessão do bloco ficam seladas para CTL e SOC', () => {
  const { antes, depois } = deliberar({ ceder: true, aceitar: true });
  for (const papel of ['CTL', 'SOC']) {
    assert.doesNotMatch(JSON.stringify(visaoDoPapel(antes, papel)), /blocoOferecido|blocoCedido|bloco_cedido/);
    assert.doesNotMatch(JSON.stringify(visaoDoPapel(depois, papel)), /blocoOferecido|blocoCedido|bloco_cedido/);
  }
  assert.equal(visaoDoPapel(depois, 'LEG').anoCorrente.orcamento.blocoCedido, true);
});

test('R-6.10 com transparência de fato abaixo de 6 a patronagem nunca vira revelação', () => {
  assert.equal(chanceRevelacaoPatronagem(5), 0);
  assert.equal(chanceRevelacaoPatronagem(6), 0.1);
  assert.equal(chanceRevelacaoPatronagem(10), 0.5);
  const tudo = { saude: 'patronagem', educacao: 'patronagem', mobilidade: 'patronagem', operacional: 'patronagem' };
  for (let s = 0; s < 20; s++) {
    const e = resolver(partidaEm('F3', 'execucao', { semente: `pat-${s}`, fiscal: 8, ajuste: (x) => { x.trilhas.transp_fato = 5; } }), { EXE: { nomeacoes: tudo } });
    assert.ok(!e.log.some((ev) => ev.tipo === 'revelacao_publica' && ev.dados.origem === 'patronagem'));
  }
});

test('R-6.10 com transparência de fato alta a patronagem pode virar revelação pública', () => {
  const tudo = { saude: 'patronagem', educacao: 'patronagem', mobilidade: 'patronagem', operacional: 'patronagem' };
  let reveladas = 0;
  for (let s = 0; s < 20; s++) {
    const e = resolver(partidaEm('F3', 'execucao', { semente: `pat-${s}`, fiscal: 8, ajuste: (x) => { x.trilhas.transp_fato = 10; } }), { EXE: { nomeacoes: tudo } });
    const ev = e.log.find((x) => x.tipo === 'revelacao_publica' && x.dados.origem === 'patronagem');
    if (ev) {
      reveladas += 1;
      // Revelada, a patronagem do ano fica conhecida por CTL e SOC.
      assert.equal(visaoDoPapel(e, 'SOC').nomeacoes.find((n) => n.ano === 1).patronagem, 4);
    }
  }
  assert.ok(reveladas > 10, `com 50% por cargo e 4 cargos, quase sempre há revelação (${reveladas}/20)`);
});

/** Leva à F4/ações com as nomeações dadas, transparência alta (auditoria sempre acha se houver algo). */
function auditarNomeacoes(nomeacoes) {
  // Transparência 5 na execução (sem revelação por transparência) e 10 na auditoria (sempre acha).
  let e = resolver(emExecucao({ transpFato: 5 }), { EXE: { programas: [], nomeacoes } });
  const opaco = irAte(e, { ano: 1, fase: 'F4', etapa: 'acoes' });
  e = comAjuste(opaco, (x) => { x.trilhas.transp_fato = 10; });
  return { opaco, antes: e, depois: resolver(e, { CTL: { auditorias: [{ tipo: 'nomeacoes' }] } }) };
}

test('R-6.10 auditoria de nomeações encontra a patronagem do ano como achado', () => {
  const { opaco, antes, depois } = auditarNomeacoes({ ...TODOS_MERITO, saude: 'patronagem', operacional: 'patronagem' });
  assert.ok(acoesLegais(visaoDoPapel(antes, 'CTL'), DADOS).alvos.some((a) => a.tipo === 'nomeacoes'));
  assert.equal(visaoDoPapel(opaco, 'CTL').nomeacoes.length, 0, 'antes da auditoria (e com transparência abaixo de 6) o CTL não vê as nomeações');
  assert.equal(depois.placar.CTL.achados, 1);
  const rev = depois.anoCorrente.controle.revelacoes[0];
  assert.equal(rev.riscos[0].tipo, 'patronagem');
  assert.equal(rev.saliencia, PARAMETROS.SALIENCIA_ACHADO.patronagem);
  assert.deepEqual(visaoDoPapel(depois, 'CTL').nomeacoes, [{ ano: 1, patronagem: 2 }]);
  assert.deepEqual(visaoDoPapel(depois, 'SOC').nomeacoes, [{ ano: 1, patronagem: 2 }]);
  // Achado de auditoria: a contagem continua visível mesmo com a transparência de volta abaixo de 6.
  assert.deepEqual(visaoDoPapel(comAjuste(depois, (x) => { x.trilhas.transp_fato = 3; }), 'CTL').nomeacoes, [{ ano: 1, patronagem: 2 }]);
});

test('R-6.10 auditoria de nomeações sem patronagem é auditoria sem achado (R-7.4)', () => {
  const { depois } = auditarNomeacoes(TODOS_MERITO);
  assert.equal(depois.placar.CTL.achados, 0);
  assert.equal(depois.placar.CTL.auditorias_sem_achado, 1);
});

test('R-6.10 o EXE vê as próprias nomeações; o LEG só sabe da cessão', () => {
  const e = resolver(emExecucao(), { EXE: { programas: [], nomeacoes: { ...TODOS_MERITO, saude: 'patronagem' } } });
  assert.deepEqual(visaoDoPapel(e, 'EXE').nomeacoes[0].cargos, { ...TODOS_MERITO, saude: 'patronagem' });
  assert.deepEqual(visaoDoPapel(e, 'LEG').nomeacoes, []);
  assert.doesNotMatch(JSON.stringify(visaoDoPapel(e, 'LEG')), /patronagem/);
});

test('R-6.7 favorecimento não se aplica mais a nomeações: são decisões separadas', () => {
  const e0 = emExecucao();
  const capital0 = e0.recursos.EXE.capital_politico;
  const fav = resolver(e0, { EXE: { programas: [], favorecimentos: 1 } });
  assert.equal(fav.recursos.EXE.capital_politico, capital0 + 1);
  assert.deepEqual(nomeacoesDoAno(fav, 1).cargos, TODOS_MERITO, 'favorecer não preenche cargo');
  assert.ok(fav.log.some((ev) => ev.tipo === 'favorecimento'));
  assert.ok(!fav.oculto.riscos.some((r) => r.tipo === 'patronagem'));
});

test('R-9.4 o Relatório de Mandato revela a patronagem não detectada', async () => {
  const { relatorioDeMandato } = await import('../../src/engine/relatorio.js');
  let e = resolver(emExecucao(), { EXE: { programas: [], nomeacoes: { ...TODOS_MERITO, mobilidade: 'patronagem' } } });
  e = comAjuste(e, (x) => { x.status = 'encerrada'; x.resultado = { motivo: 'fim_do_mandato' }; });
  const r = relatorioDeMandato(e);
  assert.equal(r.riscos.patronagem.length, 1);
  assert.deepEqual(r.nomeacoes[0].cargos.mobilidade, 'patronagem');
});
